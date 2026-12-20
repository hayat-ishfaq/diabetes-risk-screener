#!/usr/bin/env bash
# Measure deployment time, time to healthy and prediction latency on the Docker host.
# Usage: scripts/measure_deployment.sh [BASE_URL] [TRIALS]   (run from the repository root)
# Writes raw data to docs/evidence/aws_measurements.csv and a summary to stdout.
set -euo pipefail
BASE="${1:-http://127.0.0.1:8081}"
TRIALS="${2:-30}"
OUT=docs/evidence/aws_measurements.csv
now() { date +%s.%N; }

echo "metric,trial,seconds" > "$OUT"
docker compose down >/dev/null 2>&1 || true
t0=$(now)
docker compose up -d --build >/dev/null
t1=$(now)
echo "deploy_build_and_start,1,$(echo "$t1 - $t0" | bc -l)" >> "$OUT"
until curl -fsS "$BASE/api/health" >/dev/null 2>&1; do sleep 1; done
t2=$(now)
echo "time_to_healthy_from_start,1,$(echo "$t2 - $t1" | bc -l)" >> "$OUT"

# Prediction latency: register once, then time authenticated POST /api/predict calls.
JAR=$(mktemp); EMAIL="m$(date +%s)@example.org"
curl -fsS -c "$JAR" -H 'Content-Type: application/json' -H 'X-Requested-With: Screener' \
  -d "{\"name\":\"Measure\",\"email\":\"$EMAIL\",\"password\":\"synthetic-pass-1\"}" "$BASE/api/register" >/dev/null
for i in $(seq 1 "$TRIALS"); do
  s=$(curl -fsS -o /dev/null -w '%{time_total}' -b "$JAR" -H 'Content-Type: application/json' \
      -H 'X-Requested-With: Screener' -d @ml-service/test_payload.json "$BASE/api/predict")
  echo "predict_latency,$i,$s" >> "$OUT"
done
rm -f "$JAR"
python3 - "$OUT" <<'PY'
import csv, statistics, sys
rows = list(csv.DictReader(open(sys.argv[1])))
for m in ("deploy_build_and_start", "time_to_healthy_from_start", "predict_latency"):
    v = [float(r["seconds"]) for r in rows if r["metric"] == m]
    print(f"{m}: n={len(v)} median={statistics.median(v):.3f}s min={min(v):.3f}s max={max(v):.3f}s (units: seconds)")
PY
