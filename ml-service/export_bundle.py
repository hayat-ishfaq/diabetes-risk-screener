"""
Export Model Bundle for Calibrated Diabetes Risk Screener.

Fits leakage-safe scikit-learn pipelines on dataset/train_diabetes.csv:
1. Binary Calibrated Pipeline:
   - ColumnTransformer: StandardScaler (22 numerical) + OneHotEncoder (6 categorical)
   - Base Estimator: RandomForestClassifier(n_estimators=250, max_depth=15, random_state=42)
   - Post-hoc Calibration: Isotonic regression via CalibratedClassifierCV(FrozenEstimator(rf))
     fitted on a held-out 20% stratified calibration split of train_diabetes.csv
2. Multiclass Risk Staging Pipeline (4 classes: No Diabetes / Pre-Diabetes / Type 2 / Other/Rare):
   - ColumnTransformer + XGBClassifier (balanced sample weights) on diabetes_stage

Saves the bundle to ml-service/models/model_bundle.joblib (kept <100 MB for GitHub compatibility).
"""

import os
import joblib
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder, LabelEncoder
from sklearn.ensemble import RandomForestClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.frozen import FrozenEstimator
from sklearn.model_selection import train_test_split
from sklearn.utils.class_weight import compute_sample_weight
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    roc_auc_score,
    brier_score_loss,
)
from xgboost import XGBClassifier


STAGE_MERGE_MAP = {
    "No Diabetes": "No Diabetes",
    "Pre-Diabetes": "Pre-Diabetes",
    "Type 2": "Type 2",
    "Gestational": "Other/Rare",
    "Type 1": "Other/Rare",
}


def expected_calibration_error(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> float:
    """Compute 10-bin Expected Calibration Error (ECE)."""
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    bin_ids = np.digitize(y_prob, bins[1:-1], right=True)
    ece = 0.0
    n = len(y_true)
    for b in range(n_bins):
        mask = bin_ids == b
        if np.any(mask):
            ece += (np.sum(mask) / n) * abs(float(np.mean(y_true[mask])) - float(np.mean(y_prob[mask])))
    return float(ece)


def build_preprocessor(numerical_features, categorical_features) -> ColumnTransformer:
    """Build leakage-safe ColumnTransformer for the 28 raw clinical biomarkers."""
    return ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), numerical_features),
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical_features),
        ],
        remainder="drop",
    )


def export_bundle():
    train_path = os.path.join("dataset", "train_diabetes.csv")
    test_path = os.path.join("dataset", "test_diabetes.csv")
    models_dir = os.environ.get("MODEL_OUTPUT_DIR", os.path.join("ml-service", "models"))
    bundle_path = os.path.join(models_dir, "model_bundle.joblib")
    sample_inputs_path = os.path.join("dataset", "sample_inputs.csv")

    os.makedirs(models_dir, exist_ok=True)

    print(f"[*] Loading training data from: {train_path}")
    train_df = pd.read_csv(train_path)

    target_col = "diagnosed_diabetes"
    leakage_cols = ["diabetes_risk_score", "diabetes_stage"]
    raw_features = [col for col in train_df.columns if col not in [target_col] + leakage_cols]

    categorical_features = [
        "gender",
        "ethnicity",
        "education_level",
        "income_level",
        "employment_status",
        "smoking_status",
    ]
    numerical_features = [col for col in raw_features if col not in categorical_features]
    print(f"[*] Features ({len(raw_features)}): {len(numerical_features)} numerical, {len(categorical_features)} categorical")

    X_train_full = train_df[raw_features]
    y_train_full = train_df[target_col]

    # Stratified 80/20 split within training data for leak-free isotonic calibration
    X_fit, X_cal, y_fit, y_cal = train_test_split(
        X_train_full, y_train_full, test_size=0.20, stratify=y_train_full, random_state=42
    )

    preprocessor = build_preprocessor(numerical_features, categorical_features)
    X_fit_proc = preprocessor.fit_transform(X_fit)
    X_cal_proc = preprocessor.transform(X_cal)

    rf_base = RandomForestClassifier(
        n_estimators=250,
        max_depth=15,
        random_state=42,
        n_jobs=-1,
    )
    print(f"[*] Fitting RandomForestClassifier on {len(X_fit)} records...")
    rf_base.fit(X_fit_proc, y_fit)

    print(f"[*] Calibrating probabilities (Isotonic) on {len(X_cal)} held-out calibration records...")
    calibrated_clf = CalibratedClassifierCV(FrozenEstimator(rf_base), method="isotonic")
    calibrated_clf.fit(X_cal_proc, y_cal)

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("classifier", calibrated_clf),
    ])

    # Multiclass Risk Staging pipeline (4 classes from diabetes_stage)
    print("[*] Fitting 4-class Multiclass Risk Staging pipeline (XGBoost, balanced sample weights)...")
    y_train_stage = train_df["diabetes_stage"].map(STAGE_MERGE_MAP)
    stage_encoder = LabelEncoder()
    y_train_stage_enc = stage_encoder.fit_transform(y_train_stage)
    sample_weights = compute_sample_weight("balanced", y_train_stage_enc)

    mc_preprocessor = build_preprocessor(numerical_features, categorical_features)
    mc_xgb = XGBClassifier(
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=-1,
    )
    multiclass_pipeline = Pipeline([
        ("preprocessor", mc_preprocessor),
        ("classifier", mc_xgb),
    ])
    multiclass_pipeline.fit(X_train_full, y_train_stage_enc, classifier__sample_weight=sample_weights)

    metrics = {}
    if os.path.exists(test_path):
        print(f"[*] Evaluating calibrated binary & multiclass models on: {test_path}")
        test_df = pd.read_csv(test_path)
        X_test = test_df[raw_features]
        y_test = test_df[target_col].to_numpy()

        y_pred = pipeline.predict(X_test)
        y_proba = pipeline.predict_proba(X_test)[:, 1]
        y_proba_uncal = rf_base.predict_proba(preprocessor.transform(X_test))[:, 1]

        acc = float(accuracy_score(y_test, y_pred))
        f1 = float(f1_score(y_test, y_pred))
        auc = float(roc_auc_score(y_test, y_proba))
        brier_cal = float(brier_score_loss(y_test, y_proba))
        brier_uncal = float(brier_score_loss(y_test, y_proba_uncal))
        ece_cal = expected_calibration_error(y_test, y_proba, n_bins=10)
        ece_uncal = expected_calibration_error(y_test, y_proba_uncal, n_bins=10)

        # Multiclass test evaluation
        y_test_stage = test_df["diabetes_stage"].map(STAGE_MERGE_MAP)
        y_pred_stage = stage_encoder.inverse_transform(multiclass_pipeline.predict(X_test))
        mc_acc = float(accuracy_score(y_test_stage, y_pred_stage))
        mc_macro_f1 = float(f1_score(y_test_stage, y_pred_stage, average="macro", zero_division=0))

        metrics = {
            "accuracy": round(acc, 4),
            "f1_score": round(f1, 4),
            "roc_auc": round(auc, 4),
            "brier_score": round(brier_cal, 4),
            "brier_score_uncalibrated": round(brier_uncal, 4),
            "ece": round(ece_cal, 4),
            "ece_uncalibrated": round(ece_uncal, 4),
            "multiclass_accuracy": round(mc_acc, 4),
            "multiclass_macro_f1": round(mc_macro_f1, 4),
        }
        print(
            f"[+] Binary Calibrated -> Acc: {acc*100:.2f}%, F1: {f1*100:.2f}%, "
            f"AUC: {auc:.4f}, Brier: {brier_cal:.4f} (uncal: {brier_uncal:.4f}), "
            f"ECE: {ece_cal:.4f} (uncal: {ece_uncal:.4f})"
        )
        print(f"[+] Multiclass Stage  -> Acc: {mc_acc*100:.2f}%, Macro F1: {mc_macro_f1*100:.2f}%")

        if not os.path.exists(sample_inputs_path):
            sample = test_df.iloc[[0]].drop(columns=leakage_cols)
            sample.to_csv(sample_inputs_path, index=False)

    bundle = {
        "pipeline": pipeline,
        "tree_estimator": rf_base,
        "features": raw_features,
        "numerical_features": numerical_features,
        "categorical_features": categorical_features,
        "task": "classification",
        "model_version": "2.0-calibrated",
        "calibration_method": "isotonic",
        "multiclass_pipeline": multiclass_pipeline,
        "stage_classes": stage_encoder.classes_.tolist(),
        "metrics": metrics,
    }

    print(f"[*] Saving serialized bundle to: {bundle_path}")
    joblib.dump(bundle, bundle_path, compress=3)
    size_bytes = os.path.getsize(bundle_path)
    print(f"[+] Bundle saved successfully ({size_bytes:,} bytes / {size_bytes / (1024*1024):.2f} MB).")
    return bundle


if __name__ == "__main__":
    export_bundle()
