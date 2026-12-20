# Before the PHP integration

Captured on Windows on 20 December 2026 at commit `6832a87`, using the existing Python 3.13.7 virtual environment, Node 26.14.0 and npm 11.18.0. The logs use `<repo>` for the local checkout path.

| Command | Result |
| --- | --- |
| `python -m pytest -v --no-header backend/tests` | [6 original tests passed](pytest.txt) |
| `python backend/test_pipeline.py` | [Direct inference passed](pipeline.txt) |
| `npm test -- --watch=false` in frontend | [2 tests passed](angular-tests.txt) |
| `npm run build` in frontend | [Production build passed](angular-build.txt). CSS exceeded the warning budget by 1.53 kB. |
| Repeat pytest after adding two regression tests | [8 backend tests passed](regression.txt) |

The Flask test client called GET /health and POST /predict in process. [prediction.json](prediction.json) preserves the original 28 inputs, health metadata and full expected response. The positive-class probability was 0.18115942 and the decision was 0 at threshold 0.5.

For the [borderline sample](../b4_borderline_patient.json), [thresholds.json](thresholds.json) records the same probability of 0.53880213 at both cutoffs. The decision changed from 1 at 0.25 to 0 at 0.75.

The regression tests compare binary probabilities within 0.000001 and rounded stage probabilities and SHAP values within 0.0001. Keep the reference outputs fixed during migration. Review any changes against the original model before replacing them.

Model version `2.0-calibrated`. Bundle SHA-256 `5c632f75f25a1bc5b2bdf210f72ac352a7b385cf81e5aad974f4a2281a04fa57`.
