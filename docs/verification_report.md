# Verification Pass Report

**Branch:** `verification-pass` (from `main` @ `68cb1b3`)  
**Date:** 2026-12-06  
**Environment:** Windows (PowerShell), Python `3.13.7`, Node.js `v24.12.0`, npm `11.18.0`

---

## Summary Table

| Check | Status | Notes / Evidence |
| :--- | :---: | :--- |
| **A1** | **PASS** | `https://hayat-ishfaq.github.io/diabetes-risk-screener/` returned HTTP `200`, rendered full Angular UI (`Calibrated Diabetes Risk Screener \| Clinical ML Decision Support`). Screenshot: [`docs/evidence/a1_a4_github_pages.png`](evidence/a1_a4_github_pages.png) |
| **A2** | **PASS** | `gh` CLI not installed; verified via browser on GitHub Actions. Latest runs on `main` (`68cb1b3`): `Full-stack CI` #9 (**Success**, 37s) and `Deploy static frontend to Pages` #9 (**Success**, 35s). Screenshot: [`docs/evidence/a2_github_actions.png`](evidence/a2_github_actions.png) |
| **A3** | **PASS** | Site is not a 404 (N/A; Pages already configured and live with HTTP `200`). |
| **A4** | **PASS** | Replaced [`docs/screenshot_github_pages_site.png`](screenshot_github_pages_site.png). Assets load with HTTP `200` under `/diabetes-risk-screener/` (`main-TQI4IGTY.js`, `styles-MPZGRDQY.css`). `page.reload()` succeeds cleanly with 0 console errors. Top-right pill shows `Static Demo Mode` when `/api/health` returns 404; clicking `Run Risk Assessment` shows red alert: `Clinical inference API is unreachable (received HTTP 405)...`. |
| **A5** | **PASS** | Updated [`README.md`](../README.md) Prerequisites & Setup to document the `@angular/cli@22.2.3` Node.js requirement (`^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0`) and note that `data/train_diabetes.csv` & `data/test_diabetes.csv` are gitignored. |
| **B1** | **PASS** | Created `.venv`, installed `backend/requirements.txt`, ran `python -m pytest -v backend/tests` -> `6 passed in 21.42s` ([`docs/evidence/b1_pytest.txt`](evidence/b1_pytest.txt)). Also ran `backend/test_pipeline.py` -> `PASS: local inference` ([`docs/evidence/b1_test_pipeline.txt`](evidence/b1_test_pipeline.txt)). |
| **B2** | **FAIL** | `npm ci` succeeded (281 packages), but `npm test -- --watch=false` ([`docs/evidence/b2_npm_test.txt`](evidence/b2_npm_test.txt)) and `npm run build` ([`docs/evidence/b2_npm_build.txt`](evidence/b2_npm_build.txt)) failed because installed Node.js is `v24.12.0` while Angular CLI 22.2.3 requires `^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0`. |
| **B3** | **BLOCKED** | Blocked by **B2**: `npm start` (`ng serve`) requires Node.js `>=24.15.0` (or `^22.22.3` / `>=26.0.0`), whereas `v24.12.0` is installed. |
| **B4** | **BLOCKED** | Found real borderline test patient in `data/test_diabetes.csv` (`P(diabetes) = 0.5388`, saved to [`docs/evidence/b4_borderline_patient.json`](evidence/b4_borderline_patient.json)); browser threshold-flip test blocked by **B2** (Node.js `v24.12.0`). |
| **B5** | **BLOCKED** | Blocked by **B2** (Node.js `v24.12.0`). |
| **C1** | **PASS** | Appended new section `## 10. Base-paper replication (Adefuwa et al. 2026)` at the end of [`notebooks/DevOps_updated.ipynb`](../notebooks/DevOps_updated.ipynb) (21 original cells untouched, 3 new cells appended -> 24 total). |
| **C2** | **PASS** | Implemented exact preprocessing (dropped `diabetes_risk_score` & `diabetes_stage`, label-encoded `gender` & `smoking_status`, `OneHotEncoder(drop='first')` -> 38 columns, `MinMaxScaler` on train, `SMOTE(random_state=42)` on train only). Trained `GaussianNB`, `RandomForest`, `XGBoost` (5-fold CV), and Keras `LSTM` (`(n_samples, 38, 1)` tabular-to-sequence reshaping, 2 LSTM layers, dropout 0.3, sigmoid, `EarlyStopping(patience=5)`). |
| **C3** | **PASS** | Generated comparison table vs Adefuwa et al. (2026) and all 6 pairwise McNemar's tests ([`docs/evidence/c_replication_results.json`](evidence/c_replication_results.json)). |
| **C4** | **PASS** | Documented all deviations (`drop='first'`, lightweight CV grids, `(n, 38, 1)` reshaping, `SMOTE` + `validation_split=0.1` tail effect on LSTM) and observed gaps in [`notebooks/DevOps_updated.ipynb`](../notebooks/DevOps_updated.ipynb) without adjusting any hyperparameters to close the gap. |
| **C5** | **PASS** | Created [`notebooks/requirements-notebook.txt`](../notebooks/requirements-notebook.txt) with `tensorflow>=2.16.0`, `imbalanced-learn>=0.12.0`, `statsmodels>=0.14.0`, etc. `backend/requirements.txt` left untouched without TensorFlow. |

---

## Task C: Base-Paper Replication Summary (`Adefuwa et al. 2026`)

| Model | Rep Acc | Paper Acc | Diff Acc | Rep F1 | Paper F1 | Diff F1 | Rep AUC | Paper AUC | Diff AUC |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **XGBoost** | 0.9198 | 0.9199 | -0.0001 | 0.9284 | 0.9285 | -0.0001 | 0.9434 | 0.9434 | 0.0000 |
| **Random Forest** | 0.9198 | 0.9198 | 0.0000 | 0.9284 | 0.9284 | 0.0000 | 0.9412 | 0.9411 | +0.0001 |
| **Naive Bayes** | 0.8542 | 0.8542 | 0.0000 | 0.8742 | 0.8742 | 0.0000 | 0.9206 | 0.9206 | 0.0000 |
| **LSTM** | 0.8766 | 0.8638 | +0.0128 | 0.8886 | 0.8754 | +0.0132 | 0.9302 | 0.9290 | +0.0012 |

---

## Bugs / Issues Found

1. **Node.js Version Mismatch (`v24.12.0` vs Angular CLI `22.2.3`):**
   - `frontend/package.json` uses `@angular/cli@^22.2.3`, which enforces `node: '^22.22.3 || ^24.15.0 || >=26.0.0'`.
   - On this machine, `C:\Program Files\nodejs\node.exe` is `v24.12.0`, causing `ng test`, `ng build`, and `ng serve` to exit immediately with code `1`.

---

## Manual Steps Required From User

1. **Upgrade Node.js** to `>=24.15.0` (e.g., Node 24 LTS latest or Node 22.22.3+) so `ng test`, `ng build`, and `ng serve` can run for **B2–B5**.
