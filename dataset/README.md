# Diabetes Health Indicators Dataset

Source [mohankrishnathalla, Kaggle version 1](https://www.kaggle.com/datasets/mohankrishnathalla/diabetes-health-indicators-dataset/versions/1), dated 21 September 2025. [Kaggle metadata](https://www.kaggle.com/api/v1/datasets/view/mohankrishnathalla/diabetes-health-indicators-dataset) lists CC0. The 100,000 records are synthetic. The semester file has 31 columns and zero missing values. Its parsed rows, labels and order match the Kaggle CSV exactly. Numeric formatting differs, for example 2 versus 2.0.

Upstream uncompressed SHA-256 is `72ced87cdffdbc2dd594aa214a11c3561498200980def2958e2610413eb29bef`. [prepare.py](prepare.py) pins the three semester checksums, including CRLF line endings. It retains the full source, generates the two ignored splits and rejects any checksum mismatch.

## Reproduce the model

Run from the project root using a Python 3.12 or 3.13 virtual environment.

```sh
python -m pip install -r ml-service/requirements.txt
python dataset/prepare.py
python -m pytest ml-service/tests
python ml-service/test_pipeline.py
```

To retrain separately, set `MODEL_OUTPUT_DIR=artifacts/retrained` in your environment before running `python ml-service/export_bundle.py`. Without that variable the exporter replaces the runtime bundle. For the separate research experiments install [notebook dependencies](../notebooks/requirements-notebook.txt) in a separate environment and execute [the notebook](../notebooks/DevOps_updated.ipynb) in order.

The 80,000/20,000 split is stratified on diagnosed_diabetes with seed 42. Fit the binary preprocessor on 64,000 training rows, standardize 22 numeric fields, one-hot encode six categories, and train a 250-tree Random Forest with depth 15. Calibrate on the remaining 16,000 via isotonic regression. The weighted XGBoost stage model uses the 80,000 training rows and combines Type 1 and Gestational into Other/Rare. Neither model uses the final three fields as predictors.

The local retraining run reproduced 91.98% binary accuracy, 92.84% F1, ROC-AUC 0.9420, Brier 0.0664, ECE 0.0066, stage accuracy 91.49% and stage macro F1 68.54%. The notebook also contains alternative estimators and calibration protocols. Compare the exported model with the deployment results in [the manuscript](../paper/main.tex).

## Data dictionary

The first 28 fields are inputs. Units follow the screener schema. Values describe this synthetic source.

| Field | Meaning and coding |
| --- | --- |
| age | Age in years |
| gender | Female, Male, Other |
| ethnicity | Asian, Black, Hispanic, White, Other |
| education_level | No formal, Highschool, Graduate, Postgraduate |
| income_level | Low, Lower-Middle, Middle, Upper-Middle, High |
| employment_status | Employed, Unemployed, Student, Retired |
| smoking_status | Never, Current, Former |
| alcohol_consumption_per_week | Alcohol units per week |
| physical_activity_minutes_per_week | Activity minutes per week |
| diet_score | Diet score from 0 to 10 |
| sleep_hours_per_day | Daily sleep hours |
| screen_time_hours_per_day | Daily screen hours |
| family_history_diabetes | Family diabetes history, 0 absent or 1 present |
| hypertension_history | Hypertension history, 0 absent or 1 present |
| cardiovascular_history | Cardiovascular history, 0 absent or 1 present |
| bmi | Body mass index in kg/m² |
| waist_to_hip_ratio | Waist circumference divided by hip circumference |
| systolic_bp | Systolic pressure in mmHg |
| diastolic_bp | Diastolic pressure in mmHg |
| heart_rate | Beats per minute |
| cholesterol_total | Total cholesterol in mg/dL |
| hdl_cholesterol | HDL in mg/dL |
| ldl_cholesterol | LDL in mg/dL |
| triglycerides | Triglycerides in mg/dL |
| glucose_fasting | Fasting glucose in mg/dL |
| glucose_postprandial | Post-meal glucose in mg/dL |
| insulin_level | Insulin in µU/mL |
| hba1c | Glycated hemoglobin in percent |
| diabetes_risk_score | Derived score excluded to avoid leakage |
| diabetes_stage | Stage target with No Diabetes, Pre-Diabetes, Type 1, Type 2 and Gestational labels |
| diagnosed_diabetes | Binary target, 0 negative or 1 positive |
