# Module 1 verification

The [draft integration PR](https://github.com/hayat-ishfaq/diabetes-risk-screener/pull/1) targets develop. The release branch is main. The application changes below were checked on feature/reconcile-capstone.

## Independent pipelines

| Push | Triggered workflow | Evidence |
| --- | --- | --- |
| bbb1c20, PHP only | [PHP passed](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626160682) | [First PHP run](evidence/ci-50626160682.png) |
| 40d1aae, Angular only | [Angular passed](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626285368) | [Production bundle](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626285368/artifacts/17365937337) |
| 82cd326, PHP regression test only | [PHPUnit failed](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626429984) | [Failure screenshot](evidence/ci-50626429984.png) |
| d1fe272, PHP correction only | [PHP passed](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626518978) | [Runtime archive and JUnit report](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626518978/artifacts/17365923484) |

GitHub lists only one push workflow for each of these four commits. The PHP and Angular workflows have separate path filters and no dependency on one another. Artifact downloads require GitHub access and are subject to retention.

The regression test simulated an inconsistent decision for a saved probability. PHP initially accepted that response. On the same cumulative pull request, [PHP failed](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626433974) while [Angular succeeded](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626434023). A PR checks the full diff against develop, so both folders qualified. The fix verifies the threshold, probability range, sum and binary decision before writing a record. The corrected PR passed [PHP](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626524180), [Angular](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626524175) and [research checks](https://github.com/hayat-ishfaq/diabetes-risk-screener/actions/runs/50626524181).

### Corrected PHP push

![PHP workflow with a successful verify job and build artifact](evidence/ci-50626518978.png)

### Angular-only push

![Angular workflow with a successful verify job and production artifact](evidence/ci-50626285368.png)

## Local checks

- PHP 8.4.29 and Composer 2.11.4 passed strict manifest validation, syntax checking, PHPStan level 6 and five PHPUnit tests with 26 assertions. [Setup and endpoints](../backend-php/README.md).
- Before adding the inconsistent-decision guard, a local PHP and Flask HTTP check registered a synthetic account, submitted the baseline, logged out, verified that the session returned 401, signed in again and retrieved the same saved result. The automated PHPUnit tests use an in-memory database and a fixed inference response.
- Node 26.14.0 and npm 11.18.0 passed a clean installation, Angular template and TypeScript linting, both TypeScript projects and production compilation. Three Angular tests pass. The CSS file exceeded its warning budget by 1.53 kB. The GitHub jobs also report an action runtime deprecation warning.
- A clean clone at bbb1c20 reproduced both split checksums, eight Python tests and the 18.12% sample probability. The source is [100,000 synthetic rows](../dataset/README.md). Retraining used a separate destination to preserve the checked-in bundle.
- The UI still uses the demo login and Flask proxy. PHP integration into the browser, public hosting and the combined deployment gate are separate work.
