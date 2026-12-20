# Calibrated Diabetes Risk Screener

A full-stack, calibrated, and explainable clinical machine learning application for Type-2 diabetes risk screening, 4-stage risk stratification, and interactive threshold control on 100,000 synthetic records.

[![PHP CI](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/backend-ci.yml/badge.svg?branch=feature%2Freconcile-capstone)](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/backend-ci.yml)
[![Angular CI](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/frontend-ci.yml/badge.svg?branch=feature%2Freconcile-capstone)](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/frontend-ci.yml)
[![ML CI](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/ml-ci.yml/badge.svg?branch=feature%2Freconcile-capstone)](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/ml-ci.yml)
[![Integration E2E](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/integration-e2e.yml/badge.svg?branch=feature%2Freconcile-capstone)](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/workflows/integration-e2e.yml)

---

## Branches and pull requests

Use `main` for the submission and `develop` for integration. Start each change on a `feature/*` branch from the latest `develop`. Open a draft pull request targeting `develop` and include the tests run and any remaining checks.

After integration, open a release pull request from `develop` to `main`. Release pull requests: [PR #1](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/1) (feature to develop) and [PR #2](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/2) (develop to main), both merged. See [the checklist](TODO.md). Verify the release commit and submission files on GitHub's default branch after merging.

## 1. Project Title & Base Paper Foundation

### Title
**From Binary Screening to Risk-Staged, Uncertainty-Aware Diabetes Prediction: A Calibrated Ensemble & Explainable Pipeline**

### Base Reference Paper
* **Adefuwa, O. H., Akinrolabu, O. D., & Ayeni, A. O. (2026).** *"An Inclusive Diabetes Detection System using Machine Learning and Explainable Artificial Intelligence."* *Communications on Applied Electronics (CAE)*, Vol. 8, No. 2, pp. 9–21.

### Clinical Problem & Gaps Addressed
Using the 100,000-record Kaggle *Diabetes Health Indicators Dataset* (`diagnosed_diabetes` binary target and `diabetes_stage` clinical stage), this project replicates the baseline cohort using **28 raw demographic, socioeconomic, lifestyle, clinical, and glycaemic biomarkers** while strictly excluding synthetic leakage (`diabetes_risk_score` and cross-target leakage).

Extending Adefuwa et al. (2026), our critical review ([docs/literature_review_and_novelty.md](docs/literature_review_and_novelty.md)) identified and resolved five concrete gaps:
1. **No probability calibration:** Added **Isotonic & Platt calibration (`CalibratedClassifierCV`)**, **Brier Score**, **10-bin Expected Calibration Error (ECE)**, and reliability curves.
2. **Unvalidated model comparisons:** Evaluated **Logistic Regression, XGBoost, Random Forest, and a 5-fold Stacking Ensemble (`LR + XGBoost + RF`)** with **full 10-pair McNemar's tests** (Edwards' continuity correction).
3. **Threshold tuning discussed but unimplemented:** Added a **sensitivity table (`0.3 / 0.4 / 0.5 / 0.6`)** and a **live Decision Threshold slider (`0.25–0.75`)** in the Angular UI and `POST /predict`.
4. **Binary collapse & circular LIME validation:** Scaled to **4-class risk staging** (`No Diabetes`, `Pre-Diabetes`, `Type 2`, `Other/Rare`) and integrated **SHAP `TreeExplainer`** attributions with an explicit circularity caveat.
5. **Flawed 6-of-38 Pima validation:** Replaced zero-padded external testing with a **full 28-feature unseen demographic holdout test** (`ethnicity == 'Asian'` excluded from training).

---

## 2. Research Experiments & Benchmark Evaluation (`notebooks/DevOps_updated.ipynb`)

All benchmark experiments are reproducible end-to-end in [`notebooks/DevOps_updated.ipynb`](notebooks/DevOps_updated.ipynb) on the 80,000 / 20,000 stratified split:

### A. Binary Model Comparison & Calibration (20,000 Held-Out Test Patients)

| Model | Accuracy | Precision | Recall | F1-Score | ROC-AUC | Brier Score | ECE (10-Bin) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Random Forest (`300` trees, `depth=15`)** | **91.98%** | **99.99%** | 86.65% | **92.84%** | **94.26%** | 0.0678 | 0.0243 |
| **RF + Isotonic Calibration (5-fold CV)** | 91.97% | 99.97% | 86.65% | **92.84%** | 94.23% | **0.0663** | **0.0021** |
| **Stacking Ensemble (`LR + XGB + RF`)** | 91.83% | 99.58% | 86.74% | 92.72% | 94.21% | 0.0674 | 0.0166 |
| **XGBoost** | 91.75% | 99.38% | 86.79% | 92.66% | 94.02% | 0.0687 | 0.0231 |
| **Logistic Regression** | 86.09% | 87.57% | **89.53%** | 88.54% | 93.37% | 0.1013 | 0.1048 |

* **Deployed Production Bundle (`ml-service/export_bundle.py`):** Uses a single prefit `RandomForestClassifier(n_estimators=250, max_depth=15)` + held-out `CalibratedClassifierCV(..., method='isotonic')` (`15.40 MB`), achieving **91.98% Accuracy**, **92.84% F1**, **0.9420 ROC-AUC**, **0.0664 Brier** (vs. `0.0682` uncalibrated), and **0.0066 ECE** (vs. `0.0273` uncalibrated — a **4.1× reduction in calibration error**).

### B. Pairwise McNemar's Statistical Significance Summary (Selected Key Pairs)

| Pairwise Comparison | Model A Only | Model B Only | $\chi^2$ | $p$-value | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Logistic Regression vs. Random Forest | 379 | 1,558 | 716.41 | $8.08 \times 10^{-158}$ | **RF significantly better** |
| Logistic Regression vs. Stacking Ensemble | 388 | 1,535 | 682.95 | $1.52 \times 10^{-150}$ | **Stacking significantly better** |
| XGBoost vs. Random Forest | 18 | 65 | 25.49 | $4.44 \times 10^{-7}$ | **RF significantly better** |
| Random Forest vs. Stacking Ensemble | 43 | 11 | 17.80 | $2.46 \times 10^{-5}$ | **RF significantly better** |
| XGBoost vs. Stacking Ensemble | 36 | 51 | 2.25 | $0.1334$ | No significant difference |
| Random Forest vs. RF + Isotonic Calib | 2 | 0 | 0.50 | $0.4795$ | **Equal accuracy, 11.5× lower ECE** |

### C. Threshold Optimization (Random Forest)

| Threshold | Accuracy | Precision | Recall | F1-Score | False Negatives | False Positives |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **0.30** | 90.61% | 96.23% | **87.78%** | 91.81% | **1,466** | 413 |
| **0.40** | 91.85% | 99.65% | 86.72% | 92.74% | 1,593 | 37 |
| **0.50** | 91.98% | 99.99% | 86.65% | 92.84% | 1,602 | 1 |
| **0.60** | 91.99% | 100.00% | 86.65% | 92.85% | 1,602 | 0 |

### D. Multiclass Risk Staging (`diabetes_stage`) & Out-of-Subgroup Validation
* **4-Class Risk Staging (`No Diabetes`, `Pre-Diabetes`, `Type 2`, `Other/Rare`):**
  * **Balanced Random Forest:** **91.55% Accuracy**, **68.55% Macro F1** (`No Diabetes`: 0.91, `Pre-Diabetes`: 0.90, `Type 2`: 0.93).
  * **Balanced XGBoost (`export_bundle.py`):** **91.49% Accuracy**, **68.54% Macro F1** (`No Diabetes`: 0.91, `Pre-Diabetes`: 0.91, `Type 2`: 0.93).
  * Rare classes (`Gestational`: 220 train rows; `Type 1`: 103 train rows) are merged into `Other/Rare` and explicitly documented as a dataset limitation due to missing pregnancy/autoantibody biomarkers.
* **Subgroup Holdout Validation (`ethnicity == 'Asian'`):**
  * Random Forest trained excluding all **9,539** Asian records and tested solely on **2,326** unseen Asian test records achieved **91.75% Accuracy**, **100.00% Precision**, **86.43% Recall**, **92.72% F1**, **93.75% ROC-AUC**, and **0.0704 Brier**.

---

## 3. Architecture & API Capabilities

```text
Browser -> Nginx + Angular (web, :8081) -> /api/* -> PHP + Apache (api) -> private Flask (ml: /health, /predict)
                                                        |
                                                        +-> SQLite on volume screener-data (users, screenings)
```

**Request walkthrough (run an assessment):**
1. The browser posts the 28 biomarkers and a threshold to `/api/predict` with the session cookie and an `X-Requested-With: Screener` header.
2. Nginx forwards `/api/` to the PHP service. PHP checks the session, validates every field and the threshold, and asks Flask for `/health` and `/predict`.
3. PHP rejects an incomplete or inconsistent model response. Otherwise it saves the inputs, threshold, model version and result for the signed-in user and returns the saved `id` with the prediction.
4. The UI shows the result and the saved ID. `/api/screenings` and `/api/screenings/{id}` list and read only that user's records.

* **`GET /health`**: Reports model version (`2.0-calibrated`), calibration method (`isotonic`), Brier/ECE scores, and capability flags (`supports_threshold`, `supports_shap`, `supports_multiclass`).
* **`POST /predict`**: Validates all 28 biomarkers + optional `threshold` (`0 < threshold < 1`, default `0.5`), returning calibrated binary probabilities, thresholded prediction, calibration metrics, top 8 raw-feature **SHAP** attributions, 4-class **stage assessment**, and clinical disclaimer.
* **PHP API** (`backend-php/README.md`): `POST /register`, `/login`, `/logout`, `GET /session`, `POST /predict`, `GET /screenings`, `GET /screenings/{id}`.

---

## 4. Literature Review & Key Citations

Our methodological extensions are grounded in peer-reviewed ML and clinical literature (full synthesis in [`docs/literature_review_and_novelty.md`](docs/literature_review_and_novelty.md)):
* **Base Study:** Adefuwa, Akinrolabu, & Ayeni (2026), *CAE* 8(2), pp. 9–21.
* **Clinical Staging & Epidemiology:** IDF *Diabetes Atlas* 10th ed. (2021); American Diabetes Association *Standards of Care in Diabetes* (*Diabetes Care*, 2024).
* **Stacking & Ensemble ML for Diabetes:** Wolpert (1992), *Neural Networks*; Hasan et al. (2020), *IEEE Access*; Abnoosian et al. (2023), *BMC Bioinformatics*; Mahajan et al. (2023), *Healthcare*.
* **Probability Calibration & Uncertainty:** Platt (1999); Zadrozny & Elkan (2002), *KDD*; Niculescu-Mizil & Caruana (2005), *ICML*; Guo et al. (2017), *ICML*; Brier (1950); Naeini et al. (2015), *AAAI*.
* **Statistical Classifier Comparison & XAI:** McNemar (1947), *Psychometrika*; Dietterich (1998), *Neural Computation*; Ribeiro et al. (2016) [LIME]; Lundberg & Lee (2017), *NeurIPS* [SHAP].

---

## 5. Local Execution & Verification Commands

The following setup targets PowerShell 7 on `main`. See the [PHP server instructions](backend-php/README.md) to test the API separately.

### Prerequisites & Setup
* **Python:** `3.12+` (verified on `3.13.7` for backend API and `pytest`)
* **Node.js:** `^22.22.3 || ^24.15.0 || >=26.0.0` (required by `@angular/cli@22.2.3`; earlier 24.x releases such as `24.12.0` are rejected by Angular CLI)
* **Dataset** — [Source, data dictionary and reproducible splits](dataset/README.md). Flask uses the saved bundle in ml-service/models/.
* **PHP 8.4 and Composer 2** — [API setup and endpoints](backend-php/README.md). PHP handles sessions, private SQLite history and Flask inference. Angular signs in through PHP and saves each assessment to the signed-in user's history. Use synthetic records and throwaway credentials only.

```bash
git clone https://github.com/hayat-ishfaq/diabetes-risk-screener.git
cd diabetes-risk-screener
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r ml-service/requirements.txt
python dataset/prepare.py
cd frontend && npm ci && cd ..
cd backend-php && composer install && composer analyse && composer test && cd ..
```

### Run Locally (Backend + Frontend + Tests)
```bash
# Terminal 1: Start Flask REST API (http://127.0.0.1:5000)
.\.venv\Scripts\python.exe ml-service/app.py

# Terminal 2: Start Angular UI with /api proxy (http://localhost:4200)
cd frontend && npm start

# Terminal 3: Verification Suite
.\.venv\Scripts\python.exe -m pytest -v ml-service/tests
.\.venv\Scripts\python.exe ml-service/test_pipeline.py
cd frontend && npm run lint && npm run typecheck && npm test -- --watch=false && npm run build
```

### Run with Docker Compose
```bash
cp .env.example .env          # documented ports, cookie and service settings
docker compose config --quiet
docker compose up --build -d  # ml (Flask, private) -> api (PHP + SQLite volume) -> web (Nginx + Angular)
docker compose ps

# Only the web entry point is published. /api is routed to PHP, which calls Flask internally.
curl http://localhost:8081/api/health
```

Local development without Docker: run Flask (`ml-service/app.py`, port 5000), PHP (`cd backend-php && php -S 127.0.0.1:8000 -t public public/index.php`) and `cd frontend && npm start`. The Angular dev proxy sends `/api` to PHP on port 8000, so the browser stays same-origin and no CORS configuration is needed.

---

## 6. Screenshot Evidence (`docs/`)

1. **Local UI Prediction Result:** [`docs/screenshot_local_ui_prediction.png`](docs/screenshot_local_ui_prediction.png)
2. [Independent CI verification and artifacts](docs/module1.md) · [PHP screenshot](docs/evidence/ci-50626518978.png) · [Angular screenshot](docs/evidence/ci-50626285368.png)
3. **Live GitHub Pages Deployment:** [`docs/screenshot_github_pages_site.png`](docs/screenshot_github_pages_site.png)
4. **Green checks for the three required workflows** (on `main`, commit `91128fd`):
   - `backend-ci.yml` (PHP): ![backend-ci green](docs/evidence/ci-backend-main-green.png)
   - `frontend-ci.yml` (Angular): ![frontend-ci green](docs/evidence/ci-frontend-main-green.png)
   - `integration-e2e.yml` (full-stack gate): ![integration-e2e green](docs/evidence/ci-integration-e2e-green.png)
   - Earlier isolated runs: [PHP](docs/evidence/ci-50626518978.png), [Angular](docs/evidence/ci-50626285368.png)
5. **Full-stack E2E run (all steps green, with the API output):** [Integration E2E run](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681104955) · [local API log](docs/evidence/e_php_flask_api_check.txt) · [EC2 API log](docs/evidence/aws_external_api_check.txt)
6. **Live application on EC2:** ![Live UI on EC2](docs/evidence/aws_live_ui_saved_screening.png)
7. **Fresh-clone and secret scan:** [results](docs/evidence/f_fresh_clone_and_secret_scan.txt)

---

## 7. Clinical Disclaimer

> **IMPORTANT MEDICAL NOTICE:**  
> This software is an experimental academic machine learning prototype and does not provide medical diagnoses, clinical evaluations, or treatment advice. Consult a qualified healthcare professional for medical guidance.

---

## 8. Docker Compose Deployment & Reproducibility

This section is the deployment implementation of the reproducibility and deployment requirement.

```text
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

- Angular UI: `http://127.0.0.1:8081/`
- Nginx `/api` proxy: `http://127.0.0.1:8081/api/health`
- Compose services: `ml` (Flask), `api` (PHP + SQLite on the `screener-data` volume) and `web` (Nginx-served Angular), on the `screener` bridge network

Flask and PHP are on the private Compose network and are not published to the host. `web` publishes `WEB_PORT` (default 8081). Health checks gate startup in the order ml, api, web, and images are tagged `${IMAGE_VERSION}` (default v1.0.0).

Deployment artifacts:

- `ml-service/Dockerfile`
- `backend-php/Dockerfile`
- `.env.example`
- `frontend/Dockerfile`
- `frontend/nginx.conf`
- `compose.yaml`
- `.dockerignore`
- `.github/workflows/ci.yml`
- `docs/deployment_verification.md`

### Manuscript

Compiled paper: [paper/Journal_Manuscript.pdf](paper/Journal_Manuscript.pdf). LaTeX source: [paper/main.tex](paper/main.tex), bibliography [paper/references.bib](paper/references.bib), figures in `paper/figures/`. Rebuild in `paper/`: `pdflatex main`, `bibtex main`, `pdflatex main` twice.

**Target journal and citation details:** *IEEE Access* (IEEE Access template, `ieeeaccess.cls`). M. H. Ishfaq, "From Binary Screening to Risk-Staged Diabetes Prediction: Calibration and Subgroup Evaluation," manuscript prepared for *IEEE Access*, 2026. It has not been submitted or published, so it has no volume, pages or DOI yet. Baseline paper: O. H. Adefuwa, O. D. Akinrolabu and A. O. Ayeni, *Communications on Applied Electronics*, vol. 8, no. 2, pp. 9-21, 2026.

### CI/CD workflows

| Workflow | Triggers on changes to | Runs |
| --- | --- | --- |
| [PHP CI](.github/workflows/backend-ci.yml) | `backend-php/**` | `composer install`, `php -l`, PHPStan, PHPUnit |
| [Angular CI](.github/workflows/frontend-ci.yml) | `frontend/**` | `npm ci`, lint, typecheck, unit tests, production build |
| [Research model CI](.github/workflows/ml-ci.yml) | `ml-service/**`, `dataset/**`, `notebooks/**`, baseline evidence | dataset split reproduction, pytest, pipeline check |
| [Compose validation](.github/workflows/ci.yml) | Dockerfiles, `compose.yaml`, `.env.example` | `docker compose config`, image builds |
| [Integration E2E](.github/workflows/integration-e2e.yml) | any service, `compose.yaml`, `e2e/**` | full Compose stack, API checks, Playwright, ML-down failure case |
| [Pages](.github/workflows/pages.yml) | after Integration E2E succeeds on `main` | static site deployment (no PHP API; sign-in needs the Compose stack) |

Run the stack checks yourself: `python e2e/api_check.py http://127.0.0.1:8081`, then `cd e2e && npm install && npx playwright install chromium && npx playwright test`. Local verification output: [API checks](docs/evidence/e_php_flask_api_check.txt) and a [browser screenshot](docs/evidence/e_ui_saved_screening_detail.png). Green runs for commit bcebb61: [PHP](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214223), [Angular](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214225), [model](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214488), [Compose](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214219) and [Integration E2E](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214296).

### AWS deployment and Ansible

Live demo (HTTP, synthetic data only, may be stopped after evaluation): http://54.252.44.38/ on an Amazon Linux 2023 `t3.medium` in ap-southeast-2. Full specification, security group, measurements and caveats: [docs/aws_instance.md](docs/aws_instance.md); step-by-step: [docs/aws_deployment.md](docs/aws_deployment.md).

| Evidence | Link |
| --- | --- |
| Instance and inbound rules | [launch form](docs/evidence/aws_1_launch_ami_name.png), [network and SSH rule](docs/evidence/aws_3_network_ssh_rule.png), [inbound rules](docs/evidence/aws_4_inbound_rules_storage.png), [instance running](docs/evidence/aws_7_instance_running.png) |
| Compose status and image tags | [compose ps](docs/evidence/aws_compose_ps.txt), [images](docs/evidence/aws_image_tags.txt) |
| Live browser (address bar visible) | [screenshot](docs/evidence/aws_live_browser_address_bar.png): http://54.252.44.38/ with the API connected |
| External checks | [API checks](docs/evidence/aws_external_api_check.txt), [live UI](docs/evidence/aws_live_ui_saved_screening.png), [restart persistence](docs/evidence/aws_restart_persistence.txt) |
| Measurements | [raw CSV](docs/evidence/aws_measurements.csv): build and start 104.7 s, prediction latency median 0.392 s over 30 trials |
| Ansible | `ansible-playbook -i ansible/inventory.ini ansible/install_monitoring.yml`: [run 1](docs/evidence/aws_ansible_run1.txt), [run 2 (changed=0)](docs/evidence/aws_ansible_run2.txt). Re-run it after any container is recreated. |

### Repository layout

```text
.github/workflows/  backend-ci, frontend-ci, ml-ci, ci (Compose), integration-e2e, pages
ansible/            inventory.ini, install_monitoring.yml (container monitoring)
backend-php/        PHP API: src/, public/index.php, tests/, Dockerfile
dataset/            diabetes_dataset.csv, prepare.py (deterministic split), data dictionary
docs/               module reports, verification report, evidence/ (logs, screenshots)
e2e/                api_check.py and Playwright browser tests
frontend/           Angular app, nginx.conf, Dockerfile
ml-service/         Flask API, model bundle, export_bundle.py, pytest suites, Dockerfile
notebooks/          DevOps_updated.ipynb (research experiments)
paper/              IEEE Access manuscript source and template assets
compose.yaml  .env.example  TODO.md
```

### Troubleshooting

* **Port 8081 in use:** set `WEB_PORT` in `.env`.
* **`/api/health` returns 502:** the ML service is still loading the model. Check `docker compose ps` and `docker compose logs ml`.
* **Sign-in works over HTTP but not HTTPS:** set `COOKIE_SECURE=1` only when the site is served over HTTPS.
* **Database reset:** `docker compose down -v` deletes the `screener-data` volume and all users.

**Evidence scope:** a successful image build proves that the configured source produces buildable container images in the environment. It does not alone prove model accuracy, clinical validity, production readiness, public deployment, or continuous deployment.
