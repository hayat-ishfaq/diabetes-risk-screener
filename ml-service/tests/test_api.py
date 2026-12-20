"""
Automated API tests for the Flask backend.

Test Suite:
1. GET '/health' returns 200 OK, feature count = 28, and calibration/capability flags.
2. POST '/predict' with 'ml-service/test_payload.json' returns 200 OK with calibrated probabilities,
   SHAP feature contributions, and multiclass stage assessment.
3. POST '/predict' supports custom decision threshold and rejects invalid thresholds with 400.
4. POST '/predict' missing a required key returns 400 Bad Request.
5. POST '/predict' with invalid non-JSON data returns 400 Bad Request.
"""

import os
import json
from pathlib import Path
import pytest
from app import app


EVIDENCE = Path(__file__).resolve().parents[2] / "docs" / "evidence"


def test_saved_prediction(client):
    sample = json.loads((EVIDENCE / "baseline/prediction.json").read_text())
    expected = sample["expected"]
    response = client.post("/predict", json=sample["input"])
    assert response.status_code == 200
    actual = response.get_json()
    for key in ("prediction", "threshold", "calibration", "task"):
        assert actual[key] == expected[key]
    assert actual["probabilities"] == pytest.approx(expected["probabilities"], abs=1e-6)
    stage = actual["stage_assessment"]
    reference = expected["stage_assessment"]
    assert stage["predicted_stage"] == reference["predicted_stage"]
    assert stage["probabilities"] == pytest.approx(reference["probabilities"], abs=1e-4)
    for driver, saved in zip(actual["shap_contributions"], expected["shap_contributions"], strict=True):
        assert driver["feature"] == saved["feature"]
        assert driver["direction"] == saved["direction"]
        assert driver["shap_value"] == pytest.approx(saved["shap_value"], abs=1e-4)


def test_saved_threshold_decisions(client):
    payload = json.loads((EVIDENCE / "b4_borderline_patient.json").read_text())["payload"]
    for saved in json.loads((EVIDENCE / "baseline/thresholds.json").read_text()):
        response = client.post("/predict", json={**payload, "threshold": saved["threshold"]})
        assert response.status_code == 200
        actual = response.get_json()
        assert actual["threshold"] == saved["threshold"]
        assert actual["prediction"] == saved["prediction"]
        assert actual["probabilities"] == pytest.approx(saved["probabilities"], abs=1e-6)


@pytest.fixture
def client():
    """Create Flask test client in testing mode."""
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client


@pytest.fixture
def valid_payload():
    """Load valid test payload from ml-service/test_payload.json."""
    payload_path = os.path.join("ml-service", "test_payload.json")
    if not os.path.exists(payload_path):
        payload_path = os.path.join(os.path.dirname(__file__), "..", "test_payload.json")
    with open(payload_path, "r", encoding="utf-8") as f:
        return json.load(f)


def test_health_endpoint(client):
    """Test 1: GET '/health' returns 200 OK, feature count = 28, and capabilities."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.get_json()
    assert data is not None
    assert data.get("status") == "ok"
    assert data.get("feature_count") == 28
    assert data.get("task") == "classification"
    assert data.get("calibration_method") == "isotonic"
    assert data.get("supports_threshold") is True
    assert data.get("supports_shap") is True
    assert data.get("supports_multiclass") is True


def test_predict_success(client, valid_payload):
    """Test 2: POST '/predict' returns calibrated risk, SHAP drivers, and multiclass staging."""
    response = client.post("/predict", json=valid_payload)
    assert response.status_code == 200
    data = response.get_json()
    assert data is not None
    assert "prediction" in data
    assert "probabilities" in data
    assert data["prediction"] in [0, 1]
    assert len(data["probabilities"]) == 2
    assert isinstance(data["probabilities"][0], float)
    assert isinstance(data["probabilities"][1], float)
    assert data.get("threshold") == 0.5
    assert data.get("calibration", {}).get("method") == "isotonic"

    shap_list = data.get("shap_contributions")
    assert isinstance(shap_list, list) and len(shap_list) == 8
    assert {"feature", "shap_value", "direction"}.issubset(shap_list[0].keys())

    stage = data.get("stage_assessment")
    assert stage is not None
    assert "predicted_stage" in stage
    assert len(stage.get("probabilities", {})) == 4


def test_predict_custom_threshold(client, valid_payload):
    """Test 3: Custom threshold overrides default 0.5 cutoff; invalid threshold returns 400."""
    low_thresh_payload = dict(valid_payload)
    low_thresh_payload["threshold"] = 0.10
    resp_low = client.post("/predict", json=low_thresh_payload)
    assert resp_low.status_code == 200
    data_low = resp_low.get_json()
    assert data_low["threshold"] == 0.10
    assert data_low["prediction"] == int(data_low["probabilities"][1] >= 0.10)

    bad_thresh_payload = dict(valid_payload)
    bad_thresh_payload["threshold"] = 1.5
    resp_bad = client.post("/predict", json=bad_thresh_payload)
    assert resp_bad.status_code == 400


def test_predict_missing_key(client, valid_payload):
    """Test 4: POST '/predict' missing a required key returns 400 Bad Request."""
    bad_payload = valid_payload.copy()
    bad_payload.pop("age", None)
    response = client.post("/predict", json=bad_payload)
    assert response.status_code == 400
    data = response.get_json()
    assert data is not None
    assert "error" in data


def test_predict_invalid_non_json(client):
    """Test 5: POST '/predict' with invalid non-JSON data returns 400 Bad Request."""
    response = client.post(
        "/predict",
        data="plain text instead of json",
        content_type="text/plain",
    )
    assert response.status_code == 400
    data = response.get_json()
    assert data is not None
    assert "error" in data
