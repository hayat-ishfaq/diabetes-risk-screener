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
| **B4** | **BLOCKED** | Blocked by **B2** (Node.js `v24.12.0`) AND missing `data/test_diabetes.csv` (`data/` folder does not exist in workspace). |
| **B5** | **BLOCKED** | Blocked by **B2** (Node.js `v24.12.0`). |
| **C1** | **BLOCKED** | Blocked on missing `data/train_diabetes.csv` and `data/test_diabetes.csv` (`data/` folder does not exist in workspace). |
| **C2** | **BLOCKED** | Blocked on missing `data/train_diabetes.csv` and `data/test_diabetes.csv`. |
| **C3** | **BLOCKED** | Blocked on missing `data/train_diabetes.csv` and `data/test_diabetes.csv`. |
| **C4** | **BLOCKED** | Blocked on missing `data/train_diabetes.csv` and `data/test_diabetes.csv`. |
| **C5** | **PASS** | Created [`notebooks/requirements-notebook.txt`](../notebooks/requirements-notebook.txt) with `tensorflow>=2.16.0`, `imbalanced-learn>=0.12.0`, `statsmodels>=0.14.0`, etc. `backend/requirements.txt` left untouched without TensorFlow. |

---

## Bugs / Issues Found

1. **Node.js Version Mismatch (`v24.12.0` vs Angular CLI `22.2.3`):**
   - `frontend/package.json` uses `@angular/cli@^22.2.3`, which enforces `node: '^22.22.3 || ^24.15.0 || >=26.0.0'`.
   - On this machine, `C:\Program Files\nodejs\node.exe` is `v24.12.0`, causing `ng test`, `ng build`, and `ng serve` to exit immediately with code `1`.
2. **Missing Local `data/` Directory:**
   - `data/train_diabetes.csv` and `data/test_diabetes.csv` are not present in `c:\Users\M.Hayat\Downloads\diabetes-risk-scanner\diabetes-risk-screener\data\`, blocking B4 (finding a 0.35–0.65 probability patient) and C1–C4 (base-paper replication).

---

## Manual Steps Required From User

1. **Upgrade Node.js** to `>=24.15.0` (e.g., Node 24 LTS latest or Node 22.22.3+) so `ng test`, `ng build`, and `ng serve` can run for **B2–B5**.
2. **Place `train_diabetes.csv` and `test_diabetes.csv`** inside `c:\Users\M.Hayat\Downloads\diabetes-risk-scanner\diabetes-risk-screener\data\` so **B4** and **C1–C4** can execute against the real dataset.
