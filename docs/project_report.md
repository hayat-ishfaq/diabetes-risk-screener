# DevOps capstone report: Calibrated Diabetes Risk Screener

Repository: https://github.com/hayat-ishfaq/diabetes-risk-screener · Release branch: `main` · Integration branch: `develop`.
Live URL: http://54.252.44.38/ (HTTP, synthetic data only; the instance may be stopped after evaluation). Manuscript: [paper/Journal_Manuscript.pdf](../paper/Journal_Manuscript.pdf), source [paper/main.tex](../paper/main.tex).

Status key: **Done** is verified; **Written** exists but has not been run; **Open** is not started or needs an external system.

## Module 1: Git, dataset and CI (done)
- Branches: `main`, `develop`, `feature/*`; feature to develop: [PR #1](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/1) (merged); release develop to main: [PR #2](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/2) (merged, `main` at `91128fd`); final docs and manuscript: [PR #3](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/3) (merged).
- Dataset and splits are versioned and reproducible: [dataset/README.md](../dataset/README.md). Details: [docs/module1.md](module1.md).
- Independent pipelines for PHP, Angular and the model, each with path filters and failure isolation: [docs/module1.md](module1.md).
- Tests: PHPStan and 5 PHPUnit tests, 12 Angular tests, 8 Python tests (all passing locally on 21 December 2026).

## Module 2: Docker (done)
- Three services in [compose.yaml](../compose.yaml): `ml` (Flask), `api` (PHP and Apache with a SQLite volume) and `web` (Nginx and Angular). It has a named bridge network, health checks, startup order, restart policies and `IMAGE_VERSION` tags.
- Per-service Dockerfiles and ignore files; configuration documented in [.env.example](../.env.example).
- All three images build and the stack starts in GitHub Actions ([Compose validation](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214219)). On the EC2 host the stack was built from `main`; [`docker compose ps`](evidence/aws_compose_ps.txt) shows three healthy services, [image tags](evidence/aws_image_tags.txt) are v1.0.0, and [records survive a restart](evidence/aws_restart_persistence.txt). Not done: a local Docker Desktop run on the development PC.

## Module 3: Integration (passing in CI; gate proof open)
- Angular authenticates through PHP sessions, saves each assessment and shows history and detail views.
- Verified locally against live PHP and Flask: [22 API checks](evidence/e_php_flask_api_check.txt) and two Playwright browser tests, with a [screenshot](evidence/e_ui_saved_screening_detail.png).
- [Integration E2E](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214296) is green on GitHub for the full Compose stack. Pages deployment depends on it.
- Gate proof: a deliberately failing assertion was first missed because `| tee` hid the exit code ([passed in error](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680680030)). With `pipefail` it [fails at the API checks and skips the browser tests](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681119723), and the fixed branch is [green](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681104955). Pages listens only for successful E2E runs on `main`.
- On `main` at `91128fd` all workflows are green and Pages [deployed after E2E succeeded](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50687539162) (the success path of the gate). **Open:** the skipped Pages run itself was not observed (the failure was on a feature branch).

## Module 4: AWS (done, with caveats)
- Instance, security group and measurements: [docs/aws_instance.md](aws_instance.md). Amazon Linux 2023 t3.medium (2 vCPU, 4 GiB, 20 GiB gp3) in ap-southeast-2, live at http://54.252.44.38/.
- Compose status and image tags: [compose ps](evidence/aws_compose_ps.txt), [images](evidence/aws_image_tags.txt). All three services healthy.
- External checks: [22/22 API checks](evidence/aws_external_api_check.txt), 2/2 browser tests ([screenshot](evidence/aws_live_ui_saved_screening.png)), [restart persistence](evidence/aws_restart_persistence.txt).
- Measured: cold build and start 104.7 s, prediction latency median 0.392 s (30 trials, measured on the host; [raw CSV](evidence/aws_measurements.csv)).
- Release: after the merge to `main` the host was moved to `main` at `91128fd` ([status](evidence/aws_main_release_status.txt)); the same 22 API checks [pass again](evidence/aws_main_release_api_check.txt). The measurements above were taken on the earlier feature-branch build.
- A [browser capture with the address bar](evidence/aws_live_browser_address_bar.png) shows the live site with the API connected (landing page only). Caveat: HTTP only.

## Module 5: Ansible and paper (Ansible done; paper open)
- [Run 1](evidence/aws_ansible_run1.txt) and [run 2](evidence/aws_ansible_run2.txt) on the EC2 host: failed=0 and unreachable=0 for all three containers, and changed=0 on run 2. htop 3.4.1 (Flask, PHP) and 3.3.0 (Nginx Alpine) verified. Run 1 was not from a pristine state, because an earlier aborted attempt had already installed some packages.
- The paper has the architecture, DevOps and reproducibility section with the AWS and Ansible results. The manuscript compiles to a 6-page PDF. **Open:** the journal, author and bibliography check by the author.

## Limitations
The data are synthetic. This is an academic prototype, not a diagnostic tool.
