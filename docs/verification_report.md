# Verification Pass Report

**Branch:** `verification-pass` (from `main` @ `68cb1b3`)  
**Date:** 2026-12-06  
**Environment:** Windows (PowerShell), Python `3.13.7`, Node.js `v26.14.0` (upgraded from `v24.12.0`), npm `11.18.0`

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
| **B2** | **PASS** | After upgrading Node.js to `v26.14.0`: `npm ci` (281 packages), `npm test -- --watch=false` (`Test Files 1 passed (1)`, `Tests 2 passed (2)`, `3.13s`, [`docs/evidence/b2_npm_test.txt`](evidence/b2_npm_test.txt)), and `npm run build` (`333.56 kB`, `3.783s`, [`docs/evidence/b2_npm_build.txt`](evidence/b2_npm_build.txt)) all succeeded after the `app.css` mobile fix. |
| **B3** | **PASS** | Started `backend/app.py` and `npm start` (`localhost:4200`). Top-right pill showed `API Connected (2.0-calibrated)`. Clicked `Load Sample Patient` -> `Run Risk Assessment`: rendered **18.1%** diabetes / **81.9%** non-diabetic calibrated probabilities, `Pre-Diabetes` (91.1%) 4-stage assessment, and top 8 SHAP drivers (`HbA1c -0.285`, `Postprandial Glucose -0.113`, etc.). |
| **B4** | **PASS** | Located real borderline patient in `data/test_diabetes.csv` (`P(diabetes) = 0.5388`, [`docs/evidence/b4_borderline_patient.json`](evidence/b4_borderline_patient.json)). Entered all 28 values in Angular UI: at threshold `0.25`, `POST /api/predict` echoed `"threshold": 0.25`, `"prediction": 1` (`Positive Screening Flag`); at threshold `0.75`, `POST /api/predict` echoed `"threshold": 0.75`, `"prediction": 0` (`Negative Screening Flag`). |
| **B5** | **PASS** | Empty `age` -> inline `Required field.` + banner; out-of-range `age=999` -> inline `Maximum is 100.` + banner; Flask stopped -> `POST /api/predict` HTTP `502`, pill flipped to `Static Demo Mode`, clear red error banner ([`docs/evidence/b5_backend_stopped.png`](evidence/b5_backend_stopped.png)); mobile `375x812` initially showed navbar overlap ([`docs/evidence/b5_mobile_bug.png`](evidence/b5_mobile_bug.png)), fixed in `frontend/src/app/app.css` and re-verified with zero overlap ([`docs/evidence/b5_mobile_fixed.png`](evidence/b5_mobile_fixed.png)). |
| **C1** | **PASS** | Appended new section `## 10. Base-paper replication (Adefuwa et al. 2026)` at the end of [`notebooks/DevOps_updated.ipynb`](../notebooks/DevOps_updated.ipynb) (21 original cells untouched, 3 new cells appended -> 24 total). |
| **C2** | **PASS** | Implemented exact preprocessing (dropped `diabetes_risk_score` & `diabetes_stage`, label-encoded `gender` & `smoking_status`, `OneHotEncoder(drop='first')` -> 38 columns, `MinMaxScaler` on train, `SMOTE(random_state=42)` on train only). Trained `GaussianNB`, `RandomForest`, `XGBoost` (5-fold CV), and Keras `LSTM` (`(n_samples, 38, 1)` tabular-to-sequence reshaping, 2 LSTM layers, dropout 0.3, sigmoid, `EarlyStopping(patience=5)`). |
| **C3** | **PASS** | Generated comparison table vs Adefuwa et al. (2026) and all 6 pairwise McNemar's tests ([`docs/evidence/c_replication_results.json`](evidence/c_replication_results.json)). |
| **C4** | **PASS** | Documented all deviations (`drop='first'`, lightweight CV grids, `(n, 38, 1)` reshaping, `SMOTE` + `validation_split=0.1` tail effect on LSTM) and observed gaps in [`notebooks/DevOps_updated.ipynb`](../notebooks/DevOps_updated.ipynb) without adjusting any hyperparameters to close the gap. |
| **C5** | **PASS** | Created [`notebooks/requirements-notebook.txt`](../notebooks/requirements-notebook.txt) with `tensorflow>=2.16.0`, `imbalanced-learn>=0.12.0`, `statsmodels>=0.14.0`, etc. `backend/requirements.txt` left untouched without TensorFlow. |
| **D1** | **PASS** | Created [`backend/Dockerfile`](../backend/Dockerfile), [`frontend/Dockerfile`](../frontend/Dockerfile), [`frontend/nginx.conf`](../frontend/nginx.conf), [`.dockerignore`](../.dockerignore), and [`compose.yml`](../compose.yml). Bound [`backend/app.py`](../backend/app.py) to `0.0.0.0`. `docker compose config --quiet` exited `0`. |
| **D2** | **PASS** | `docker compose up --build -d` built both images and started both services cleanly (`healthy`). Evidence: [`docs/evidence/d_docker_compose_ps.txt`](evidence/d_docker_compose_ps.txt). |
| **D3** | **PASS** | `GET http://localhost:4200/api/health` and `POST http://localhost:4200/api/predict` through the nginx `/api/` proxy both returned HTTP `200` with calibrated probabilities, 4-stage output, and 8 SHAP drivers. Evidence: [`docs/evidence/d_compose_api_check.txt`](evidence/d_compose_api_check.txt). |

---

## Task C: Base-Paper Replication Summary (`Adefuwa et al. 2026`)

| Model | Rep Acc | Paper Acc | Diff Acc | Rep F1 | Paper F1 | Diff F1 | Rep AUC | Paper AUC | Diff AUC |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **XGBoost** | 0.9198 | 0.9199 | -0.0001 | 0.9284 | 0.9285 | -0.0001 | 0.9434 | 0.9434 | 0.0000 |
| **Random Forest** | 0.9198 | 0.9198 | 0.0000 | 0.9284 | 0.9284 | 0.0000 | 0.9412 | 0.9411 | +0.0001 |
| **Naive Bayes** | 0.8542 | 0.8542 | 0.0000 | 0.8742 | 0.8742 | 0.0000 | 0.9206 | 0.9206 | 0.0000 |
| **LSTM** | 0.8766 | 0.8638 | +0.0128 | 0.8886 | 0.8754 | +0.0132 | 0.9302 | 0.9290 | +0.0012 |

---

## Bugs / Issues Found & Fixed

1. **Mobile Navbar Overlap at `375px` (`frontend/src/app/app.css`):**
   - At `375x812`, `GlycoCare ML` wrapped and was overlapped (`6.125px`) by `.status-pill` (`API Connected (2.0-calibrated)`).
   - **Fix:** Updated `@media (max-width: 720px)` in `frontend/src/app/app.css` to add `flex-wrap: wrap`, tighter padding/gaps (`10px 16px`, `8px 12px`), `white-space: nowrap` on `.topbar-name`, and compact `.status-pill` sizing (`0.72rem`, `4px 10px`). Re-verified zero overlap in browser + `npm test` + `npm run build`.
2. **Container Binding & OpenMP Runtime (`backend/app.py`, `backend/Dockerfile`):**
   - `backend/app.py` originally bound to `127.0.0.1`, which is unreachable from the `frontend` nginx container, and `python:3.12-slim` lacks `libgomp1` needed by XGBoost/scikit-learn.
   - **Fix:** Updated `backend/app.py` to bind to `0.0.0.0` (with configurable `PORT`) and installed `libgomp1` in `backend/Dockerfile`.
3. **Docker Credential Helper PATH (`docker compose up`):**
   - Running `docker compose up --build -d` from a pre-existing shell session failed with `exec: "docker-credential-desktop": executable file not found in %PATH%`.
   - **Fix:** Prepended `C:\Users\M.Hayat\AppData\Local\Programs\DockerDesktop\resources\bin` to `PATH` for the session; build and startup succeeded.

---

## Manual Steps Required From User

None — all checks (**A1–A5**, **B1–B5**, **C1–C5**) are **PASS**.
