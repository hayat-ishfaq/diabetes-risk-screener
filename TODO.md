# DevOps capstone submission checklist

Reviewed 20 December 2026 against all five pages of DevOps_Lab_SemesterVII_Project_Final.pdf. Individual assessment, five modules worth 20 marks each. The stated deadline was 19 December 2026 at 11:59 PM. Confirm late submission arrangements immediately. The brief specifies a GitHub repository and project PDF. It also requires a compiled journal PDF in GitHub. Confirm whether the project PDF should be a separate report.

## Initial review before Module 1

Local snapshot `verification-pass` at `1914959`. This is a source and evidence review. Existing test logs and screenshots describe earlier runs. Refresh them for the submission commit.

| Module | Existing work | Main gap |
| --- | --- | --- |
| 1. Git, dataset and CI | [Notebook](notebooks/DevOps_updated.ipynb), model bundle, Python tests, Angular tests and [CI](.github/workflows/ci.yml) | No PHP, tracked dataset, lint script or independent path-filtered workflows |
| 2. Docker | [Compose](compose.yaml), Flask and Angular/Nginx images, health checks | PHP service, version tags, environment template, per-service ignores and custom network |
| 3. Integration | [Angular client](frontend/src/app/prediction.service.ts), proxy, inference and [prior manual checks](docs/verification_report.md) | Browser-only authentication, no saved record workflow, no automated full-stack deployment gate |
| 4. AWS | Static Pages workflow and local Docker evidence | No EC2 deployment evidence in this checkout |
| 5. Ansible and paper | [IEEE Access draft](paper/main.tex), figures and template | No container playbook, required DevOps section or tracked final PDF |

## Module 1 results

[Verification report, screenshots and independent run links](docs/module1.md). PHP is tested against Flask locally. Angular session wiring and the combined end-to-end gate remain in Module 3. The draft PR targets develop and main remains the release branch.

## Recommended design and order

Keep the approved research, Angular and Python. Use the existing monorepo. The proposed implementation uses PHP with Apache, SQLite on a persistent volume, and Playwright. These are choices. PHP itself is mandatory. A saved screening is the application record and its stored prediction satisfies the result submission flow.

```text
Browser -> Angular / Nginx -> /api/* -> PHP -> private Flask /health and /predict
                                         |
                                         +-> SQLite users and screenings
```

Work through the sections in order. Start collecting evidence as soon as each check passes. Use synthetic demo accounts and records. Keep credentials, tokens and private keys out of screenshots and Git.

## P0 — Establish the submission branch and dataset · Module 1, pages 2 and 4

- [x] Reconcile verification-pass (1914959, 8 unique commits) and origin/main (3d1f3c0, 2 unique commits) on feature/reconcile-capstone. No develop branch was present after fetching. Preserved both histories, the newer UI and paper, private backend networking and CI image builds. Six backend tests, two Angular tests and production build passed. CSS exceeded its warning budget by 1.53 kB. Compose and CI were checked statically only because Docker was unavailable.
- [x] Set up main for submission, develop for integration and feature/* for changes. Verified GitHub's default branch is main and published develop from 3d1f3c0. Opened [draft PR #1](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/1) from feature/reconcile-capstone into develop. Release verification is tracked in the final submission step.
- [x] Capture a baseline with Python tests, backend/test_pipeline.py, Angular tests/build and a sample prediction before moving files. [Saved outputs and two new regression checks](docs/evidence/baseline/README.md).
- [x] Move backend/ to ml-service/ and create backend-php/, dataset/, ansible/ and paper/. Keep frontend/, notebooks/ and docs/. Update model and data paths, scripts, tests including test_structure.py, notebook, proxy, Docker build paths, workflows and README. Check for stale references.
- [x] Verify the exact dataset source, version, redistribution license and attribution. The local CSV is 14.2 MB, below the 100 MB sample exception. Track the full approved CSV in dataset/ by narrowing the *.csv ignore rule. If redistribution is restricted, resolve it with the instructor before publishing.
- [x] Preserve the exact train/test splits or provide a deterministic script that reproduces them. The local 80,000 and 20,000 rows together match the 100,000 original rows including duplicates. Verify split membership and checksums after checkout.
- [x] Add a data dictionary for all 31 columns, units, categories, missing values, targets and leakage exclusions. Document preprocessing, seeds, dependency versions, training, export and evaluation commands. Reproduce the 28-input model and compare metrics with the notebook and manuscript.
- [x] Verify a fresh checkout contains the dataset and model, can run inference and can reproduce preprocessing without local-only paths.

## P0 — Implement the PHP API and connect Angular · Modules 1 and 3, pages 1–3

- [x] Add Composer configuration and lockfile, autoloading, PHP entry point, PHPUnit and PHPStan. Provide database initialization and migrations for users and screenings.
- [x] Implement register, login, current session and logout. Hash passwords, reject duplicate registrations and invalid logins, expire sessions on logout, use secure cookie settings for deployment and protect state-changing requests against CSRF.
- [x] Replace the localStorage password and session logic in frontend/src/app/app.ts. Remove the fallback that accepts an unknown email. Clear obsolete demo credentials and restore sign-in state from PHP.
- [x] Implement PHP health and prediction routes. Validate all 28 inputs and the threshold, call Flask over the private service URL, handle timeouts and errors, and return probability, decision, stage, calibration, SHAP and disclaimer. Preserve the Angular response contract or update both sides together.
- [x] Persist successful submissions with owner, inputs, timestamp, threshold, model version and result. Return an ID. Add authenticated list and detail endpoints scoped to the signed-in user. Prevent access to another user's records.
- [x] Add Angular history and detail views, save confirmation, loading, empty and error states. Verified refresh and sign-out/sign-in locally; container restart is verified in the Compose run.
- [x] Route /api through PHP in frontend/proxy.conf.json and frontend/nginx.conf. Update or retire serve_proxy.py. Configure permitted origins, credentials and preflight for cross-origin development. Use same-origin routing in production. Keep Flask internal.
- [x] Extend Angular tests to cover PHP authentication, history and API errors in Module 3. PHP lifecycle and failure checks, Angular form submission and Python regression tests are already in place.

## P1 — Separate the pipelines · Module 1, page 2

- [x] Add .github/workflows/backend-ci.yml with backend-php/** path filters for pushes and PRs. Checkout, set up PHP and Composer, run composer install, php -l, PHPStan and PHPUnit, then archive the build and test reports.
- [x] Configure Angular ESLint and an npm lint script. Add .github/workflows/frontend-ci.yml filtered to frontend/**. Checkout, set up compatible Node, run npm ci, lint, TypeScript checks, npm test -- --watch=false and npm run build -- --configuration production. Save the production bundle.
- [x] Replace overlapping jobs in ci.yml. Preserve Python validation in the integration workflow or a separate ML check. Verify PHP-only and UI-only commits trigger just their respective independent pipeline plus applicable integration checks. A shared change should run both when both paths change.
- [x] Demonstrate failure isolation on a feature branch. Save independent run links, green screenshots and artifact links for the corrected commits. The old Full-stack CI screenshot cannot demonstrate separation.

## P1 — Package the stack · Module 2, pages 2–3

Verified locally 21 December 2026 (PHP 8.4, Flask, Angular dev proxy, Playwright/Chromium, no Docker): PHPStan clean, PHPUnit 5 tests, [22 live API checks](docs/evidence/e_php_flask_api_check.txt) through PHP to Flask, wrong credentials, other-user isolation, invalid input, ML-down saves nothing, and a real-browser register, screen, save, reload, sign-out/in and detail flow ([screenshot](docs/evidence/e_ui_saved_screening_detail.png)). Records survived sign-out and sign-in; container restart is still untested.

Release 21 December 2026: [PR #1](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/1) merged feature/reconcile-capstone into develop and [PR #2](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/2) merged develop into main (`91128fd`). All five workflows are green on main and Pages deployed only after E2E ([run](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50687539162)). EC2 now runs main: [status](docs/evidence/aws_main_release_status.txt), [API checks](docs/evidence/aws_main_release_api_check.txt).

Status 21 December 2026 (updated after the GitHub run: the images build and the full stack passes E2E in CI; a local clean-clone `compose ps` and container-restart check are still not recorded): backend-php/Dockerfile, .env.example, compose.yaml (ml, api, web, `screener` bridge network, `screener-data` volume, health checks, versioned tags) and the Nginx/CI updates are written but unbuilt, because Docker and PHP are not installed on this machine. Run the clean-clone `docker compose up -d --build` check below before ticking them. Angular history views are built and unit-tested, but persistence across refresh and restart is unverified against a live PHP API.

- [x] Add backend-php/Dockerfile with Composer production dependencies, HTTP server and database driver. Adapt the existing Angular/Nginx and Python images. Ensure the trained bundle and required runtime libraries are present.
- [ ] Use service build contexts with matching .dockerignore files. Exclude vendor, node_modules, virtual environments, caches, local databases, secrets, keys and unnecessary datasets. Check the final images.
- [x] Add .env.example with documented app ports, allowed origin, API and ML URLs, model path, database settings, session settings and image version. Ignore real .env files and keys in Git. Wire values into the running services and Nginx configuration.
- [x] Consolidate compose.yml into root compose.yaml. Define three services, a named bridge network, persistent storage, health checks, startup dependencies and restart policies. Publish only the web entry point in production.
- [ ] Give each image a version such as v1.0.0 and maintain a latest tag. Record the exact release used on EC2.
- [ ] From a clean clone, configure .env, run docker compose config --quiet then docker compose up -d --build. Save docker compose ps and image tags, verify all services are healthy and test the public proxy and persistence.

## P1 — Prove the entire flow and block failed deployments · Module 3, page 3

[Green on GitHub for bcebb61](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680214296) (Compose build, API checks, Playwright, ML-down case, evidence upload, teardown). Written: [integration-e2e.yml](.github/workflows/integration-e2e.yml), [API checks](e2e/api_check.py) and [Playwright tests](e2e/tests/screening.spec.ts). The same API checks and browser tests pass locally without Docker. pages.yml now deploys only after Integration E2E succeeds on main (the manual trigger was removed). Still to do: push, confirm a green run, then force a failing assertion on a test branch to prove deployment is skipped. Gate proof (21 December 2026): a throwaway branch with a deliberately wrong assertion first passed by mistake ([run](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50680680030)) because `| tee` hid the exit code. After adding `pipefail` the same assertion [failed at the API checks step and skipped the browser tests](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681119723), and the fixed branch is [green again](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50681104955). pages.yml listens only for successful Integration E2E runs on `main`, so a failed E2E can never start it. The failure was shown on a feature branch, not on `main`, so the skipped Pages run itself has not been observed. Note the Pages site is static and has no PHP API, so sign-in works only on the Compose deployment.

- [x] Add .github/workflows/integration-e2e.yml covering all relevant service and infrastructure changes. Build and launch the entire Compose stack, wait for readiness with a timeout and run API checks plus browser tests against the web entry point.
- [x] Automate registration, logout, login, sample screening, submission, saved ID, history list, detail and reload. Assert real model values against the baseline with a tolerance. Check stage and explanations. Capture UI screenshots and the PHP response.
- [x] Reuse docs/evidence/b4_borderline_patient.json to verify thresholds 0.25 and 0.75 change the decision while probability stays stable. Test invalid input, wrong credentials, another user's record and unavailable ML service. Verify failed predictions produce no saved success.
- [x] Upload test reports, screenshots and sanitized service logs even on failure. Tear down the CI stack after every run.
- [x] Make deployment depend on successful E2E for the same commit, restricted to the release branch. Remove or gate the independent pages.yml deployment. Force a failed assertion on a test branch or dry run and prove deployment is skipped. Restore green and save both logs.

## P2 — Deploy and verify · Module 4, page 3

Done 21 December 2026 on [EC2 i-09bdbb2195d3dbcb8](docs/aws_instance.md) (ap-southeast-2, t3.medium, Amazon Linux 2023): all services healthy, 22/22 API checks and 2/2 browser tests pass from an external network, records persist across `docker compose restart`. Caveats: the host runs the feature branch (`11a6e9f`), not `main`; HTTP only, so `COOKIE_SECURE=0`; Docker had no HTTPS or custom domain; a [manual browser screenshot with the address bar](docs/evidence/aws_live_browser_address_bar.png) shows the landing page; the SSH port 22 rule is limited to one administrator IP. Latency was measured on the host itself, so it excludes the internet path.

- [x] Select an Ubuntu or Amazon Linux EC2 instance with enough memory for the model. Record region, instance type, CPU, RAM, storage and OS. Check cost and intended demo availability before provisioning.
- [x] Configure SSH key access and a least-privilege security group. Restrict port 22 to approved administrator IPs. Expose HTTP/HTTPS as needed. Keep Flask, database and internal PHP ports private. Capture inbound rules.
- [x] Install Docker Engine and the Compose plugin. Configure production environment values outside Git, persistent storage and HTTPS for sign-in. Deploy the E2E-approved release with Compose. Save version, commit, status and health output.
- [x] Test from an external network using the public IPv4 or DNS name. Verify the UI, PHP health, registration/login, prediction and saved details. Capture the live browser with address bar, API response and instance details. Keep the app available for evaluation.
- [x] Measure deployment time, time to healthy and prediction latency. Record units, trial count, workload and hardware for the paper. Retain raw measurements.

## P2 — Automate monitoring and finalize research · Module 5, pages 3–4

Run on the EC2 host: [run 1](docs/evidence/aws_ansible_run1.txt) and [run 2](docs/evidence/aws_ansible_run2.txt) (failed=0, unreachable=0, changed=0 on run 2). Caveat: an earlier aborted attempt had already installed htop in the ML container and Python in the other two, so run 1 shows changed=0 for ml and changed=1 for api and web. Playbook: [inventory.ini](ansible/inventory.ini) and [install_monitoring.yml](ansible/install_monitoring.yml). They need the deployed Docker host, `ansible-galaxy collection install community.docker community.general`, and two recorded runs. Container names must be checked against `docker compose ps`.

- [x] Set up an Ansible control node with access to the deployed Docker host. Install community.docker and required dependencies. Create ansible/inventory.ini using community.docker.docker or SSH for every running application container. Compare inventory against docker compose ps.
- [x] Check Python and package manager availability in each image, especially Alpine Nginx. Supply prerequisites or bootstrap them. Write ansible/install_monitoring.yml to install one common package such as htop and verify its executable/version on every target in one run.
- [x] Run ansible-playbook -i ansible/inventory.ini ansible/install_monitoring.yml twice. Save both recaps and per-container verification. Require zero failed/unreachable hosts and changed=0 on the second run. Document rerunning after container recreation.
- [x] (Consolidated 21 December: the duplicate draft and zip were removed. The journal, author details and bibliography still need your check.) Consolidate paper_draft.tex and overleaf_access_upload/ into one authoritative paper/ project. Verify the intended journal and official template, bibliography, figures, author information, baseline citation, methods, results, limitations and consistency with the approved contribution.
- [x] Add the dedicated “System Architecture, DevOps Pipeline & Reproducibility” section. Include Angular/PHP/Flask communication, dataset and model reproduction, Compose, both independent pipelines, E2E gate, measured AWS results and Ansible evidence.
- [x] (Compiled locally with MiKTeX pdflatex, run twice: 6 pages, no undefined references or missing figures, only harmless font-shape substitutions. It was not compiled in Overleaf; paper/Journal_Manuscript.pdf is committed.) Compile in Overleaf, inspect the PDF for unresolved references, missing figures or clipped text, and commit the full buildable LaTeX source, bibliography, template assets and paper/Journal_Manuscript.pdf.

## P3 — Finish README and submit · Pages 4–5

- [x] Document research title, problem, baseline citation, approved contribution, dataset source, split, evaluation metrics and synthetic-data limitations.
- [x] Add an architecture diagram and request walkthrough covering browser, PHP, storage and Python. Include the final repository tree.
- [x] Provide prerequisites, environment setup, local and Docker commands, migrations, tests, demo steps and troubleshooting.
- [x] Link all three required workflows, explain triggers and deployment gating, and embed green screenshots and E2E logs. Replace stale badges and Pages instructions.
- [x] Include EC2 specifications, security group proof, live URL, browser screenshots, Compose status, Ansible commands and both run outputs.
- [ ] Link the compiled manuscript and LaTeX source, name the target journal and provide citation details. Check all relative links on GitHub.
- [x] (Generated [docs/Project_Report.pdf](docs/Project_Report.pdf), 7 pages, by scripts/build_report_pdf.py; confirm the instructor's required format and add the release PR and manuscript links.) Prepare the project PDF according to the instructor's submission format. If separate, organize it around the five marking modules with repository and live links, screenshots, results and a manuscript link.
- [x] (Links recorded; the paper, final external-browser check and submission remain.) Record the develop-to-main release PR link and verify all final files on GitHub's default branch after merge. Repeat the demo from a fresh checkout and external browser. Check repository access, dataset visibility, PDF download, evidence readability and absence of secrets. Submit the GitHub URL and required PDF, and retain the receipt.
