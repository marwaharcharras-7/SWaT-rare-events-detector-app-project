import gradio as gr
import numpy as np
import pandas as pd
import json
import kagglehub
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import accuracy_score, precision_score, recall_score, roc_auc_score, confusion_matrix
import tensorflow as tf
from tensorflow.keras import layers, models

def clean_columns(df):
    df.columns = df.columns.str.strip()
    return df

def split_features_label(df, time_col="Timestamp", label_col="Normal/Attack"):
    X = df.drop(columns=[time_col, label_col], errors='ignore')
    y = df[label_col] if label_col in df.columns else None
    return X, y

def to_numeric(df):
    return df.apply(pd.to_numeric, errors='coerce')

def fill_missing(df):
    return df.ffill().bfill()

def make_binary_label(y):
    mapping = {"normal": 0, "attack": 1}
    return y.str.strip().str.lower().map(mapping)

def align_xy(X, y):
    mask = y.notna()
    return X.loc[mask], y.loc[mask]

def classifier_evenement_unique_priorite(X, indices, Xm_columns):
    """Classifie chaque anomalie détectée selon le type d'événement."""
    events = []
    for idx in indices:
        if idx >= len(X):
            continue
        row = X.iloc[idx]
        event_type = "Anomalie Inconnue"
        
        # Règles de classification basées sur les capteurs
        try:
            if 'FIT101' in Xm_columns and row.get('FIT101', 0) < 0.1:
                event_type = "Débit Faible - Entrée"
            elif 'LIT101' in Xm_columns and row.get('LIT101', 0) > 0.9:
                event_type = "Niveau Élevé - Tank 1"
            elif 'LIT101' in Xm_columns and row.get('LIT101', 0) < 0.1:
                event_type = "Niveau Bas - Tank 1"
            elif 'AIT201' in Xm_columns and row.get('AIT201', 0) > 0.8:
                event_type = "Conductivité Élevée"
            elif 'AIT202' in Xm_columns and row.get('AIT202', 0) > 0.8:
                event_type = "pH Anormal"
            elif 'FIT201' in Xm_columns and row.get('FIT201', 0) < 0.1:
                event_type = "Débit Faible - Sortie"
            elif 'LIT301' in Xm_columns and row.get('LIT301', 0) > 0.9:
                event_type = "Niveau Élevé - Tank 3"
            elif 'LIT401' in Xm_columns and row.get('LIT401', 0) < 0.1:
                event_type = "Niveau Bas - Tank 4"
            elif 'P101' in Xm_columns and row.get('P101', 0) == 0:
                event_type = "Pompe P101 Arrêtée"
            elif 'P102' in Xm_columns and row.get('P102', 0) == 0:
                event_type = "Pompe P102 Arrêtée"
            elif 'MV101' in Xm_columns and row.get('MV101', 0) == 0:
                event_type = "Vanne MV101 Fermée"
            elif 'P201' in Xm_columns and row.get('P201', 0) == 0:
                event_type = "Pompe Dosage Arrêtée"
            elif 'P301' in Xm_columns and row.get('P301', 0) == 0:
                event_type = "Pompe P301 Arrêtée"
            elif 'P401' in Xm_columns and row.get('P401', 0) == 0:
                event_type = "Pompe P401 Arrêtée"
            elif 'P501' in Xm_columns and row.get('P501', 0) == 0:
                event_type = "Pompe P501 Arrêtée"
            elif 'P601' in Xm_columns and row.get('P601', 0) == 0:
                event_type = "Pompe P601 Arrêtée"
            elif 'UV401' in Xm_columns and row.get('UV401', 0) == 0:
                event_type = "UV401 Inactif"
            else:
                event_type = "Anomalie Comportementale"
        except:
            event_type = "Anomalie Inconnue"
        
        events.append(event_type)
    
    return events

def run_detection():
    """Exécute la détection d'anomalies sur le dataset SWaT."""
    
    # Télécharger le dataset
    path = kagglehub.dataset_download("vishala28/swat-dataset-secure-water-treatment-system")
    
    # Charger les données
    normal_df = pd.read_csv(f"{path}/SWaT_Dataset_Normal_v1.csv", low_memory=False)
    attack_df = pd.read_csv(f"{path}/SWaT_Dataset_Attack_v0.csv", sep=";", low_memory=False)
    
    # Prétraitement
    normal_df = clean_columns(normal_df)
    attack_df = clean_columns(attack_df)
    
    Xn, _ = split_features_label(normal_df)
    Xm, ym = split_features_label(attack_df)
    
    Xn = fill_missing(to_numeric(Xn))
    Xm = fill_missing(to_numeric(Xm))
    ym = make_binary_label(ym)
    Xm, ym = align_xy(Xm, ym)
    
    # Normalisation
    scaler = MinMaxScaler()
    Xn_scaled = scaler.fit_transform(Xn)
    Xm_scaled = scaler.transform(Xm)
    
    # Construction de l'autoencoder
    input_dim = Xn_scaled.shape[1]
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
    
    # Entraînement
    autoencoder.fit(Xn_scaled, Xn_scaled, epochs=30, batch_size=256, validation_split=0.1, verbose=0)
    
    # Calcul des erreurs de reconstruction
    Xn_pred = autoencoder.predict(Xn_scaled, verbose=0)
    mse_normal = np.mean(np.power(Xn_scaled - Xn_pred, 2), axis=1)
    threshold = np.percentile(mse_normal, 95)
    
    Xm_pred = autoencoder.predict(Xm_scaled, verbose=0)
    mse_attack = np.mean(np.power(Xm_scaled - Xm_pred, 2), axis=1)
    
    # Prédictions
    y_pred = (mse_attack > threshold).astype(int)
    y_true = ym.values
    
    # Métriques
    accuracy = accuracy_score(y_true, y_pred)
    precision_normal = precision_score(y_true, y_pred, pos_label=0, zero_division=0)
    recall_normal = recall_score(y_true, y_pred, pos_label=0, zero_division=0)
    precision_attack = precision_score(y_true, y_pred, pos_label=1, zero_division=0)
    recall_attack = recall_score(y_true, y_pred, pos_label=1, zero_division=0)
    roc_auc = roc_auc_score(y_true, mse_attack)
    
    # Matrice de confusion
    cm = confusion_matrix(y_true, y_pred)
    
    # Indices des anomalies détectées
    anomalies_indices = np.where(y_pred == 1)[0].tolist()
    
    # Classification des événements
    events = classifier_evenement_unique_priorite(Xm, anomalies_indices[:1000], Xm.columns.tolist())
    events_by_type = {}
    for e in events:
        events_by_type[e] = events_by_type.get(e, 0) + 1
    
    # Résultats
    results = {
        "accuracy": float(accuracy),
        "precision_normal": float(precision_normal),
        "recall_normal": float(recall_normal),
        "precision_attack": float(precision_attack),
        "recall_attack": float(recall_attack),
        "roc_auc": float(roc_auc),
        "total_anomalies": int(len(anomalies_indices)),
        "threshold": float(threshold),
        "events_by_type": events_by_type,
        "reconstruction_errors": mse_attack[:1000].tolist(),
        "anomalies_indices": anomalies_indices[:500],
        "confusion_matrix": cm.tolist()
    }
    
    return json.dumps(results)

# Interface Gradio
demo = gr.Interface(
    fn=run_detection,
    inputs=[],
    outputs=gr.Textbox(label="Résultats JSON"),
    title="SWaT Anomaly Detection",
    description="Détection d'événements rares dans le dataset SWaT avec un Autoencoder",
    allow_flagging="never"
)

if __name__ == "__main__":
    demo.launch()
