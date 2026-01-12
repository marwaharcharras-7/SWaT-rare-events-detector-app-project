# =============================================================================
# Serveur Flask pour la Détection d'Événements Rares - SWaT Dataset
# =============================================================================
# 
# INSTRUCTIONS D'INSTALLATION ET D'EXÉCUTION:
# 
# 1. Installer les dépendances:
#    pip install flask flask-cors kagglehub numpy pandas tensorflow scikit-learn
#
# 2. Lancer le serveur:
#    python app.py
#
# 3. Le serveur sera accessible sur http://localhost:5000
#
# =============================================================================

from flask import Flask, jsonify
from flask_cors import CORS
import kagglehub
import numpy as np
import pandas as pd
import os
import tensorflow as tf
from tensorflow.keras import layers, models
from sklearn.model_selection import train_test_split
from sklearn.metrics import confusion_matrix, classification_report, roc_auc_score
from sklearn.preprocessing import MinMaxScaler
import re
from collections import Counter

app = Flask(__name__)
CORS(app)  # Permettre les requêtes cross-origin depuis l'interface React

# Variables globales pour stocker le modèle et les données
autoencoder = None
scaler = None
threshold = None
Xm_scaled = None
Xm_columns = None

def clean_columns(df):
    df = df.copy()
    df.columns = df.columns.str.strip()
    return df

def split_features_label(df, time_col="Timestamp", label_col="Normal/Attack"):
    X = df.drop(columns=[time_col, label_col], errors="ignore")
    y = df[label_col].astype(str).str.strip().str.lower()
    return X, y

def to_numeric(df):
    return df.apply(pd.to_numeric, errors="coerce")

def fill_missing(df):
    return df.ffill().bfill()

def make_binary_label(y):
    y_bin = y.map({"normal": 0, "attack": 1, "0": 0, "1": 1})
    return y_bin

def align_xy(X, y):
    mask = ~y.isna()
    return X.loc[mask], y.loc[mask].astype(int)

def classifier_evenement_unique_priorite(X, indices, Xm_columns):
    seuils = [
        {"pattern": r"^P\d", "seuil": 0.2, "type": "Pompe arrêtée", "direction": "below"},
        {"pattern": r"^MV", "seuil": 0.2, "type": "Valve bloquée", "direction": "below"},
        {"pattern": r"^(PIT|DPIT)", "seuil": 0.8, "type": "Pression anormale", "direction": "above"},
        {"pattern": r"^FIT", "seuil": 0.8, "type": "Flux anormal", "direction": "above"},
        {"pattern": r"^LIT", "seuil_low": 0.1, "seuil_high": 0.7, "type": "Niveau extrême", "direction": "outside"},
        {"pattern": r"^AIT", "seuil": 0.7, "type": "Anomalie analyte", "direction": "above"},
        {"pattern": r"^UV", "seuil": 0.5, "type": "Problème unité UV", "direction": "above"}
    ]
    events = []
    for idx in indices:
        sample = X[idx]
        max_ecart = -1
        event_type = "Inconnu"
        for col_idx, val in enumerate(sample):
            col = Xm_columns[col_idx]
            for s in seuils:
                if re.match(s["pattern"], col):
                    ecart = None
                    if s["direction"] == "below":
                        if val < s["seuil"]:
                            ecart = abs(val - s["seuil"])
                    elif s["direction"] == "above":
                        if val > s["seuil"]:
                            ecart = abs(val - s["seuil"])
                    elif s["direction"] == "outside":
                        if val < s["seuil_low"]:
                            ecart = abs(val - s["seuil_low"])
                        elif val > s["seuil_high"]:
                            ecart = abs(val - s["seuil_high"])
                    if ecart is not None and ecart > max_ecart:
                        max_ecart = ecart
                        event_type = s["type"]
        events.append(event_type)
    return events

@app.route('/run-detection', methods=['POST'])
def run_detection():
    global autoencoder, scaler, threshold, Xm_scaled, Xm_columns
    
    try:
        print("Téléchargement du dataset SWaT...")
        path = kagglehub.dataset_download("vishala28/swat-dataset-secure-water-treatment-system")
        
        # Lecture des fichiers
        normal_path = os.path.join(path, "normal.csv")
        attack_path = os.path.join(path, "attack.csv")
        
        df_normal = pd.read_csv(normal_path)
        df_attack = pd.read_csv(attack_path)
        
        # Nettoyage
        df_normal = clean_columns(df_normal)
        df_attack = clean_columns(df_attack)
        
        # Séparation features/labels
        Xn, yn = split_features_label(df_normal)
        Xa, ya = split_features_label(df_attack)
        
        # Conversion numérique
        Xn = to_numeric(Xn)
        Xa = to_numeric(Xa)
        
        # Suppression colonnes avec trop de NaN
        missing_rate = Xn.isna().mean()
        cols_to_drop = missing_rate[missing_rate >= 0.3].index.tolist()
        Xn = Xn.drop(columns=cols_to_drop)
        Xa = Xa.drop(columns=cols_to_drop, errors="ignore")
        
        Xm_columns = list(Xn.columns)
        
        # Remplissage valeurs manquantes
        Xn = fill_missing(Xn)
        Xa = fill_missing(Xa)
        
        # Labels binaires
        yn_bin = make_binary_label(yn)
        ya_bin = make_binary_label(ya)
        
        # Alignement
        Xn, yn_bin = align_xy(Xn, yn_bin)
        Xa, ya_bin = align_xy(Xa, ya_bin)
        
        # Normalisation
        scaler = MinMaxScaler()
        Xn_scaled = scaler.fit_transform(Xn)
        Xa_scaled = scaler.transform(Xa)
        
        # Préparation entraînement
        Xn_scaled1 = Xn_scaled.astype(np.float32)
        n = len(Xn_scaled1)
        cut = int(n * 0.8)
        X_train = Xn_scaled1[:cut]
        X_val = Xn_scaled1[cut:]
        
        # Construction autoencoder
        input_dim = X_train.shape[1]
        autoencoder = models.Sequential([
            layers.Input(shape=(input_dim,)),
            layers.Dense(128, activation='relu'),
            layers.Dense(64, activation='relu'),
            layers.Dense(32, activation='relu'),
            layers.Dense(16, activation='relu'),
            layers.Dense(32, activation='relu'),
            layers.Dense(64, activation='relu'),
            layers.Dense(128, activation='relu'),
            layers.Dense(input_dim, activation='sigmoid')
        ])
        autoencoder.compile(optimizer='adam', loss='mse')
        
        print("Entraînement du modèle...")
        autoencoder.fit(X_train, X_train, validation_data=(X_val, X_val), epochs=50, batch_size=256, verbose=1)
        
        # Calcul erreurs de reconstruction
        recon_errors = {}
        for name, X in {'Normal': Xn_scaled, 'Attack': Xa_scaled}.items():
            X = X.astype(np.float32)
            X_pred = autoencoder.predict(X, batch_size=256, verbose=0)
            error = np.mean((X - X_pred)**2, axis=1)
            recon_errors[name] = error
        
        # Seuil
        threshold = float(np.percentile(recon_errors['Normal'], 99))
        
        # Prédictions
        y_pred = {}
        for name, error in recon_errors.items():
            y_pred[name] = (error > threshold).astype(int)
        
        # Métriques
        y_true_merged = np.concatenate([np.zeros(len(Xn_scaled)), np.ones(len(Xa_scaled))])
        y_pred_merged = np.concatenate([y_pred['Normal'], y_pred['Attack']])
        
        cm = confusion_matrix(y_true_merged, y_pred_merged)
        roc_auc = float(roc_auc_score(y_true_merged, y_pred_merged))
        
        # Classification report
        from sklearn.metrics import precision_score, recall_score, accuracy_score
        accuracy = float(accuracy_score(y_true_merged, y_pred_merged))
        precision_normal = float(precision_score(y_true_merged, y_pred_merged, pos_label=0))
        recall_normal = float(recall_score(y_true_merged, y_pred_merged, pos_label=0))
        precision_attack = float(precision_score(y_true_merged, y_pred_merged, pos_label=1))
        recall_attack = float(recall_score(y_true_merged, y_pred_merged, pos_label=1))
        
        # Merged pour classification événements
        Xm_scaled = np.vstack([Xn_scaled, Xa_scaled]).astype(np.float32)
        merged_errors = np.concatenate([recon_errors['Normal'], recon_errors['Attack']])
        evenement_rare = (merged_errors > threshold).astype(int)
        indices_anomalies = np.where(evenement_rare == 1)[0]
        
        # Classification des événements
        events_uniques = classifier_evenement_unique_priorite(Xm_scaled, indices_anomalies, Xm_columns)
        counts = dict(Counter(events_uniques))
        
        # Préparer la réponse
        result = {
            "accuracy": accuracy,
            "precision_normal": precision_normal,
            "recall_normal": recall_normal,
            "precision_attack": precision_attack,
            "recall_attack": recall_attack,
            "roc_auc": roc_auc,
            "total_anomalies": int(len(indices_anomalies)),
            "threshold": threshold,
            "events_by_type": counts,
            "reconstruction_errors": merged_errors[:1000].tolist(),
            "anomalies_indices": indices_anomalies[:100].tolist(),
            "confusion_matrix": cm.tolist()
        }
        
        return jsonify(result)
        
    except Exception as e:
        print(f"Erreur: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok"})

if __name__ == '__main__':
    print("=" * 60)
    print("Serveur de Détection d'Événements Rares - SWaT Dataset")
    print("=" * 60)
    print("Endpoint disponible: POST /run-detection")
    print("Serveur accessible sur: http://localhost:5000")
    print("=" * 60)
    app.run(host='0.0.0.0', port=5000, debug=True)
