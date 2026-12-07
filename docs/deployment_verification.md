# Reproducibility and Deployment Verification

## 1. Software Architecture and Technologies

The application is a decoupled full-stack machine-learning system. The Angular 22 interface submits JSON to `/api/predict`, and Angular/Nginx routes this request to the Flask REST API. Flask validates the 28 saved feature names, loads `backend/models/model_bundle.joblib`, performs isotonic-calibrated binary inference, calculates raw-feature SHAP attributions with `TreeExplainer`, and runs the saved multiclass staging pipeline. The single-repository deployment boundary is the HTTP API; no dataset or model training occurs in containers.

## 2. Container Configuration

- `backend/Dockerfile`: Python 3.12 slim image, pinned backend requirements, Flask on port 5000, health check.
- `frontend/Dockerfile`: Node 24 build stage and Nginx 1.27 runtime stage, static Angular output on port 80.
- `frontend/nginx.conf`: serves the SPA and proxies `/api/` to the `backend:5000` Compose service.
- `compose.yml`: two services, backend health dependency, frontend published on host port 8081.
- `.dockerignore`: excludes Git metadata, virtual environments, `node_modules`, build output, caches, CSV data, logs, and local artifacts.

## 3. Local Verification Evidence

Before containerization, the Flask API was started locally and `GET /health` returned `status: ok`, 28 features, isotonic calibration, Brier score 0.0664, ECE 0.0066, and all capability flags enabled. A 28-feature `POST /predict` request returned a valid binary result, two probabilities, eight SHAP contributions, and the 4-class stage assessment. The Angular interface built successfully, was served at `127.0.0.1:4200`, and its `/api/health` proxy returned the Flask health payload.

Backend verification passed 6 pytest checks. Angular production compilation passed and wrote `frontend/dist/frontend`.

## 4. Docker Compose Verification Evidence

Docker Compose built both images successfully. Final status:

- `diabetes-risk-screener-backend-1`: Healthy; exposes port 5000 only to the Compose network.
- `diabetes-risk-screener-frontend-1`: Healthy; publishes `127.0.0.1:8081` to container port 80.
- `http://127.0.0.1:8081/`: HTTP 200.
- `http://127.0.0.1:8081/api/health`: returned the Flask health JSON through Nginx.

Port 8080 was initially occupied on the team computer, so Compose was changed to host port 8081.

## 5. Repository and CI

One root Git repository contains source, model bundle, tests, Dockerfiles, Compose configuration, build exclusions, documentation, and workflows:

- Repository: `https://github.com/hayat-ishfaq/diabetes-risk-screener`
- CI workflow: `.github/workflows/ci.yml`

The workflow runs on push and pull request to `main`. It checks out the repository, runs pinned backend pytest tests, installs frontend dependencies with `npm ci`, runs Angular tests and production build, validates `docker compose config`, and builds both Dockerfiles with Buildx.

## 6. Interpretation Limits

A successful GitHub Actions run proves that the checked-out source passes the configured tests/syntax checks and that the configured Dockerfiles/Compose configuration build in CI. It does not, by itself, prove model accuracy, clinical validity, production readiness, public deployment, or continuous deployment. Accuracy and calibration claims remain grounded in the existing notebook and held-out evaluation, not by the container build. The application is an academic screening prototype and is not a diagnosis or treatment system.
