from pathlib import Path


def test_structure():
    root = Path(__file__).resolve().parents[2]
    for path in (
        "ml-service/app.py", "ml-service/models/model_bundle.joblib",
        "dataset/diabetes_dataset.csv", "frontend/package.json",
        "paper/main.tex", "README.md",
    ):
        assert (root / path).is_file(), path
