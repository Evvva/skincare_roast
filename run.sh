#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-3000}"
HOST="${HOST:-0.0.0.0}"

echo "▸ activating conda env: llm"
eval "$(conda shell.bash hook)"
conda activate llm

if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

pip install -q -r requirements.txt

UVICORN_RELOAD="${UVICORN_RELOAD:-1}"
DATA_DIR="${DATA_DIR:-$(pwd)/data}"
export DATA_DIR

echo "▸ SKIN/OS V0.4.2 · UNSTABLE BUILD"
echo "▸ http://127.0.0.1:${PORT}"
echo "▸ 数据目录: ${DATA_DIR}"
echo "▸ 手机同 WiFi 访问: http://$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}'):${PORT}"

if [ "${UVICORN_RELOAD}" = "1" ]; then
  exec uvicorn backend.main:app --reload --host "${HOST}" --port "${PORT}"
else
  exec uvicorn backend.main:app --host "${HOST}" --port "${PORT}"
fi
