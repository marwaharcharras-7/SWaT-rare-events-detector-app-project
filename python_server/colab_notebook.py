# =============================================================================
# CODE GOOGLE COLAB - Détection d'Événements Rares - SWaT Dataset
# =============================================================================
# 
# INSTRUCTIONS:
# 1. Copiez ce code dans un notebook Google Colab
# 2. Exécutez toutes les cellules
# 3. À la fin, copiez le JSON affiché
# 4. Collez-le dans l'interface web
#
# =============================================================================

# %%
# Installation des dépendances
!pip install kagglehub -q

# %%
# Import des librairies
import kagglehub
import numpy as np
import pandas as pd
import os
import tensorflow as tf
from tensorflow.keras import layers, models
from sklearn.metrics import confusion_matrix, classification_report, roc_auc_score, roc_curve
from sklearn.metrics import precision_score, recall_score, accuracy_score
import matplotlib.pyplot as plt
from sklearn.preprocessing import MinMaxScaler
import re
from collections import Counter
import json

# %%
# Téléchargement du dataset SWaT
print("Téléchargement du dataset SWaT...")
path = kagglehub.dataset_download("vishala28/swat-dataset-secure-water-treatment-system")
print("Path to dataset files:", path)

# %%
# Lecture des fichiers CSV
normal_path = os.path.join(path, "normal.csv")
attack_path = os.path.join(path, "attack.csv")

df_normal = pd.read_csv(normal_path)
df_attack = pd.read_csv(attack_path)

print("Shapes:")
print("normal :", df_normal.shape)
print("attack :", df_attack.shape)

# %%
# Fonctions de prétraitement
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

# %%
# Nettoyage des données
df_normal = clean_columns(df_normal)
df_attack = clean_columns(df_attack)

Xn, yn = split_features_label(df_normal)
Xa, ya = split_features_label(df_attack)

Xn = to_numeric(Xn)
Xa = to_numeric(Xa)

# Suppression des colonnes avec trop de NaN
missing_rate = Xn.isna().mean()
cols_to_drop = missing_rate[missing_rate >= 0.3].index.tolist()
print("Colonnes supprimées :", len(cols_to_drop))

Xn = Xn.drop(columns=cols_to_drop)
Xa = Xa.drop(columns=cols_to_drop, errors="ignore")

Xm_columns = list(Xn.columns)

# Remplissage des valeurs manquantes
Xn = fill_missing(Xn)
Xa = fill_missing(Xa)

# Labels binaires
yn_bin = make_binary_label(yn)
ya_bin = make_binary_label(ya)

# Alignement
Xn, yn_bin = align_xy(Xn, yn_bin)
Xa, ya_bin = align_xy(Xa, ya_bin)

print("Final shapes:")
print("normal :", Xn.shape)
print("attack :", Xa.shape)

# %%
# Normalisation
scaler = MinMaxScaler()
Xn_scaled = scaler.fit_transform(Xn)
Xa_scaled = scaler.transform(Xa)
print("Scaling OK")

# %%
# Préparation des datasets
Xn_scaled1 = Xn_scaled.astype(np.float32)
n = len(Xn_scaled1)
cut = int(n * 0.8)
X_train = Xn_scaled1[:cut]
X_val = Xn_scaled1[cut:]
print("Train:", X_train.shape, "Validation:", X_val.shape)

# %%
# Construction de l'Autoencoder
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
autoencoder.summary()

# %%
# Entraînement
print("Entraînement du modèle...")
history = autoencoder.fit(
    X_train, X_train,
    validation_data=(X_val, X_val),
    epochs=50,
    batch_size=256,
    verbose=1
)

# %%
# Calcul des erreurs de reconstruction
datasets = {
    'Normal': Xn_scaled,
    'Attack': Xa_scaled
}
recon_errors = {}

for name, X in datasets.items():
    X = X.astype(np.float32)
    X_pred = autoencoder.predict(X, batch_size=256, verbose=0)
    error = np.mean((X - X_pred)**2, axis=1)
    recon_errors[name] = error
    print(f"{name} -> min: {error.min():.6f}, mean: {error.mean():.6f}, max: {error.max():.6f}")

# %%
# Définition du seuil
threshold = np.percentile(recon_errors['Normal'], 99)
print("Threshold (99e percentile):", threshold)

# %%
# Détection des anomalies
y_pred = {}
for name, error in recon_errors.items():
    y_pred[name] = (error > threshold).astype(int)
    print(f"{name} - anomalies détectées: {y_pred[name].sum()}")

# %%
# Évaluation des performances
y_true_merged = np.concatenate([np.zeros(len(Xn_scaled)), np.ones(len(Xa_scaled))])
y_pred_merged = np.concatenate([y_pred['Normal'], y_pred['Attack']])

cm = confusion_matrix(y_true_merged, y_pred_merged)
print("Matrice de confusion:\n", cm)

accuracy = accuracy_score(y_true_merged, y_pred_merged)
precision_normal = precision_score(y_true_merged, y_pred_merged, pos_label=0)
recall_normal = recall_score(y_true_merged, y_pred_merged, pos_label=0)
precision_attack = precision_score(y_true_merged, y_pred_merged, pos_label=1)
recall_attack = recall_score(y_true_merged, y_pred_merged, pos_label=1)
roc_auc = roc_auc_score(y_true_merged, y_pred_merged)

print(f"\nAccuracy: {accuracy:.4f}")
print(f"ROC-AUC: {roc_auc:.4f}")

# %%
# Classification des événements rares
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

# Merged dataset
Xm_scaled = np.vstack([Xn_scaled, Xa_scaled]).astype(np.float32)
merged_errors = np.concatenate([recon_errors['Normal'], recon_errors['Attack']])
evenement_rare = (merged_errors > threshold).astype(int)
indices_anomalies = np.where(evenement_rare == 1)[0]

events_uniques = classifier_evenement_unique_priorite(Xm_scaled, indices_anomalies, Xm_columns)
counts = dict(Counter(events_uniques))

print("\nÉvénements par type:")
for k, v in counts.items():
    print(f"  {k}: {v}")

# %%
# =============================================================================
# GÉNÉRATION DU JSON POUR L'INTERFACE WEB
# =============================================================================
# COPIEZ CE JSON ET COLLEZ-LE DANS L'INTERFACE WEB
# =============================================================================

result = {
    "accuracy": float(accuracy),
    "precision_normal": float(precision_normal),
    "recall_normal": float(recall_normal),
    "precision_attack": float(precision_attack),
    "recall_attack": float(recall_attack),
    "roc_auc": float(roc_auc),
    "total_anomalies": int(len(indices_anomalies)),
    "threshold": float(threshold),
    "events_by_type": counts,
    "reconstruction_errors": merged_errors[:1000].tolist(),
    "anomalies_indices": indices_anomalies[:100].tolist(),
    "confusion_matrix": cm.tolist()
}

print("\n" + "="*80)
print("COPIEZ LE JSON CI-DESSOUS ET COLLEZ-LE DANS L'INTERFACE WEB:")
print("="*80)
print(json.dumps(result, indent=2))
print("="*80)

# %%
# Visualisations (optionnel)
plt.figure(figsize=(12, 4))
plt.plot(merged_errors[:5000])
plt.axhline(threshold, color='r', linestyle='--', label='Seuil')
plt.title("Erreur de reconstruction sur dataset merged")
plt.xlabel("Index")
plt.ylabel("MSE")
plt.legend()
plt.show()

# Histogramme
plt.figure(figsize=(10, 5))
plt.hist(recon_errors['Normal'], bins=50, alpha=0.5, label='Normal')
plt.hist(recon_errors['Attack'], bins=50, alpha=0.5, label='Attack')
plt.axvline(threshold, color='r', linestyle='--', label='Threshold')
plt.xlabel('Erreur de reconstruction (MSE)')
plt.ylabel("Nombre d'échantillons")
plt.title('Distribution des erreurs de reconstruction')
plt.legend()
plt.show()

# Bar chart des événements
plt.figure(figsize=(10, 6))
plt.barh(list(counts.keys()), list(counts.values()))
plt.xlabel("Nombre d'événements rares détectés")
plt.ylabel("Type d'événement")
plt.title("Événements rares détectés par type")
plt.tight_layout()
plt.show()
