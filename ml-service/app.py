"""
Flask REST API for Calibrated Diabetes Risk Screener.

Endpoints:
- GET /health: Health check reporting status, feature count (28), task, calibration metrics, and capabilities
- POST /predict: Accepts JSON payload with 28 features (plus optional `threshold` in (0, 1)),
                 validates schema, and returns thresholded risk prediction, calibrated probabilities,
                 multiclass risk stage assessment, per-patient SHAP feature drivers, and clinical disclaimer.
"""

import os
import joblib
import numpy as np
import pandas as pd
import shap
from flask import Flask, request, jsonify

app = Flask(__name__)

# Load model bundle at startup
bundle_path = os.path.join(os.path.dirname(__file__), "models", "model_bundle.joblib")
if not os.path.exists(bundle_path):
    bundle_path = os.path.join("ml-service", "models", "model_bundle.joblib")

print(f"[*] Initializing Flask API; loading model bundle from: {bundle_path}")
bundle = joblib.load(bundle_path)

pipeline = bundle["pipeline"]
features = bundle["features"]
task = bundle.get("task", "classification")
model_version = bundle.get("model_version", "2.0-calibrated")
calibration_method = bundle.get("calibration_method", "isotonic")
metrics = bundle.get("metrics", {})
multiclass_pipeline = bundle.get("multiclass_pipeline")
stage_classes = bundle.get("stage_classes", [])

# Initialize SHAP TreeExplainer on the underlying RandomForest base estimator
tree_estimator = bundle.get("tree_estimator")
preprocessor = pipeline.named_steps.get("preprocessor")
shap_explainer = shap.TreeExplainer(tree_estimator) if tree_estimator is not None else None

# Build exact mapping from transformed columns back to the 28 raw feature names
transformed_to_raw = []
if preprocessor is not None:
    num_feats = bundle.get("numerical_features") or list(preprocessor.transformers_[0][2])
    cat_feats = bundle.get("categorical_features") or list(preprocessor.transformers_[1][2])
    transformed_to_raw.extend(num_feats)
    cat_encoder = preprocessor.named_transformers_["cat"]
    for feat_name, categories in zip(cat_feats, cat_encoder.categories_):
        transformed_to_raw.extend([feat_name] * len(categories))

print(
    f"[+] Model bundle loaded ({len(features)} features, version='{model_version}', "
    f"calibration='{calibration_method}', shap={'enabled' if shap_explainer else 'disabled'}, "
    f"multiclass={'enabled' if multiclass_pipeline else 'disabled'})"
)


def compute_shap_drivers(input_df: pd.DataFrame, raw_data: dict, top_k: int = 8) -> list:
    """Compute per-patient SHAP attributions aggregated back to raw 28 biomarker names."""
    if shap_explainer is None or preprocessor is None or not transformed_to_raw:
        return []

    x_proc = preprocessor.transform(input_df)
    if hasattr(x_proc, "toarray"):
        x_proc = x_proc.toarray()

    shap_vals = shap_explainer.shap_values(x_proc)
    if isinstance(shap_vals, list):
        row_shap = np.asarray(shap_vals[1])[0]
    elif isinstance(shap_vals, np.ndarray) and shap_vals.ndim == 3:
        row_shap = shap_vals[0, :, 1]
    else:
        row_shap = np.asarray(shap_vals)[0]

    grouped = {}
    for raw_name, val in zip(transformed_to_raw, row_shap):
        grouped[raw_name] = grouped.get(raw_name, 0.0) + float(val)

    ranked = sorted(grouped.items(), key=lambda item: abs(item[1]), reverse=True)[:top_k]
    return [
        {
            "feature": feat,
            "value": raw_data.get(feat),
            "shap_value": round(val, 4),
            "direction": "increases_risk" if val >= 0 else "decreases_risk",
        }
        for feat, val in ranked
    ]


def compute_stage_assessment(input_df: pd.DataFrame) -> dict | None:
    """Predict 4-class diabetes risk stage probabilities (No Diabetes / Pre-Diabetes / Type 2 / Other/Rare)."""
    if multiclass_pipeline is None or not stage_classes:
        return None

    stage_probs = multiclass_pipeline.predict_proba(input_df)[0]
    stage_idx = int(np.argmax(stage_probs))
    return {
        "predicted_stage": stage_classes[stage_idx],
        "probabilities": {
            cls_name: round(float(prob), 4)
            for cls_name, prob in zip(stage_classes, stage_probs)
        },
    }


@app.after_request
def add_cors_headers(response):
    """Enable Cross-Origin Resource Sharing (CORS) for web clients."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


@app.route("/", methods=["GET"])
def root():
    return jsonify({
        "service": "Calibrated Diabetes Risk Screener API",
        "health_endpoint": "/health",
        "predict_endpoint": "/predict",
        "model_version": model_version,
    }), 200


@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint returning status, feature count, calibration, and capability flags."""
    return jsonify({
        "status": "ok",
        "feature_count": len(features),
        "task": task,
        "model_version": model_version,
        "calibration_method": calibration_method,
        "brier_score": metrics.get("brier_score"),
        "ece": metrics.get("ece"),
        "supports_threshold": True,
        "supports_shap": shap_explainer is not None,
        "supports_multiclass": multiclass_pipeline is not None,
    }), 200


@app.route("/predict", methods=["OPTIONS"])
def predict_options():
    """Handle CORS preflight requests."""
    return "", 204


@app.route("/predict", methods=["POST"])
def predict():
    """Predict calibrated diabetes risk, multiclass stage, and SHAP drivers from 28 input features."""
    if not request.is_json:
        return jsonify({"error": "Request body must be valid JSON"}), 400

    data = request.get_json(silent=True)
    if data is None or not isinstance(data, dict):
        return jsonify({"error": "JSON payload must be a key-value object containing the 28 required features"}), 400

    feature_data = dict(data)
    raw_threshold = feature_data.pop("threshold", 0.5)
    if isinstance(raw_threshold, bool) or not isinstance(raw_threshold, (int, float)):
        return jsonify({"error": "Invalid 'threshold': must be a number strictly between 0 and 1"}), 400
    threshold = float(raw_threshold)
    if not (0.0 < threshold < 1.0):
        return jsonify({"error": "Invalid 'threshold': must be strictly between 0 and 1"}), 400

    missing_features = [f for f in features if f not in feature_data]
    extra_features = [k for k in feature_data.keys() if k not in features]

    if missing_features or extra_features:
        details = {}
        if missing_features:
            details["missing_features"] = missing_features
        if extra_features:
            details["extra_features"] = extra_features
        return jsonify({
            "error": "Payload validation failed",
            "details": details,
        }), 400

    try:
        input_df = pd.DataFrame([feature_data])[features]

        probabilities = [float(p) for p in pipeline.predict_proba(input_df)[0]]
        prediction = int(probabilities[1] >= threshold)

        response_payload = {
            "prediction": prediction,
            "probabilities": probabilities,
            "threshold": threshold,
            "task": task,
            "calibration": {
                "method": calibration_method,
                "brier_score": metrics.get("brier_score"),
                "ece": metrics.get("ece"),
            },
            "shap_contributions": compute_shap_drivers(input_df, feature_data, top_k=8),
            "stage_assessment": compute_stage_assessment(input_df),
            "disclaimer": (
                "This tool provides an estimated calibrated diabetes risk for academic and "
                "informational purposes only and does not constitute medical advice, diagnosis, "
                "or treatment. Please consult a qualified healthcare professional."
            ),
        }
        return jsonify(response_payload), 200

    except Exception as e:
        return jsonify({"error": f"Inference execution failed: {str(e)}"}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"[*] Starting Flask server on http://0.0.0.0:{port} ...")
    app.run(host="0.0.0.0", port=port, debug=False)
