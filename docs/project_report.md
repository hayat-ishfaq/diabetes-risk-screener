# DevOps capstone report: Calibrated Diabetes Risk Screener

Repository: https://github.com/hayat-ishfaq/diabetes-risk-screener · Release branch: `main` · Integration branch: `develop`.
Live URL: *to be added after the EC2 deployment.* Manuscript: [paper/main.tex](../paper/main.tex) (compiled PDF to be added).

Status key: **Done** is verified; **Written** exists but has not been run; **Open** is not started or needs an external system.

## Module 1: Git, dataset and CI (done)
- Branches: `main`, `develop`, `feature/*`; [draft PR #1](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/1). The release PR link is to be added.
- Dataset and splits are versioned and reproducible: [dataset/README.md](../dataset/README.md). Details: [docs/module1.md](module1.md).
- Independent pipelines for PHP, Angular and the model, each with path filters and failure isolation: [docs/module1.md](module1.md).
- Tests: PHPStan and 5 PHPUnit tests, 12 Angular tests, 8 Python tests (all passing locally on 21 December 2026).

## Module 2: Docker (built and passing in CI)
- Three services in [compose.yaml](../compose.yaml): `ml` (Flask), `api` (PHP and Apache with a SQLite volume) and `web` (Nginx and Angular). It has a named bridge network, health checks, startup order, restart policies and `IMAGE_VERSION` tags.
- Per-service Dockerfiles and ignore files; configuration documented in [.env.example](../.env.example).
- All three images build and the stack starts in GitHub Actions ([Compose validation](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214219)). **Open:** saved `docker compose ps` and image-tag output and a container-restart persistence check, because Docker is not installed on the development machine.

## Module 3: Integration (passing in CI; gate proof open)
- Angular authenticates through PHP sessions, saves each assessment and shows history and detail views.
- Verified locally against live PHP and Flask: [22 API checks](evidence/e_php_flask_api_check.txt) and two Playwright browser tests, with a [screenshot](evidence/e_ui_saved_screening_detail.png).
- [Integration E2E](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214296) is green on GitHub for the full Compose stack. Pages deployment depends on it.
- Gate proof: a deliberately failing assertion was first missed because `| tee` hid the exit code ([passed in error](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680680030)). With `pipefail` it [fails at the API checks and skips the browser tests](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681119723), and the fixed branch is [green](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681104955). Pages listens only for successful E2E runs on `main`.
- **Open:** the skipped Pages run itself was not observed (the failure was on a feature branch), and the run's evidence artifact is not yet saved in the repo.

## Module 4: AWS (open)
EC2 specification, security group, Docker deployment, external-network test and latency measurements need an AWS account. Nothing here has been measured, and no figures are claimed.

## Module 5: Ansible and paper (partly written)
- [ansible/install_monitoring.yml](../ansible/install_monitoring.yml) and [inventory.ini](../ansible/inventory.ini) are drafted and have not been run.
- The paper has a dedicated architecture, DevOps and reproducibility section reporting only verified results. **Open:** AWS and Ansible results, the Overleaf compile and the final PDF.

## Limitations
The data are synthetic. This is an academic prototype, not a diagnostic tool.
