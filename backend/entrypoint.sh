#!/bin/sh
set -e

ARTIFACTS="${TRACKWISE_AI_ARTIFACTS:-/app/ai/artifacts}"
mkdir -p "$ARTIFACTS"

if [ ! -f "$ARTIFACTS/demand_model.joblib" ]; then
  echo "[trackwise] demand model artifact missing — training on the synthetic 90-day cohort"
  cd /app/ai && python -m trackwise_ai.train --out "$ARTIFACTS" || echo "[trackwise] training skipped; heuristic fallback active"
fi

exec "$@"
