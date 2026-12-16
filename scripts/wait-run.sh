#!/usr/bin/env bash
# دنبال‌کردن اجرای ورک‌فلو تا پایان + یافتن job و شمارهٔ آن
# استفاده: bash scripts/wait-run.sh <run-id> <حداکثر-ثانیه>
set -euo pipefail
RUN_ID="$1"; MAX="${2:-480}"
cd /home/z/my-project
TOK="$(git remote get-url origin | sed -n 's#https://[^:]*:\([^@]*\)@github.com.*#\1#p')"
START=$(date +%s)
while :; do
  STATUS=$(curl -sS -H "Authorization: token $TOK" -H "User-Agent: raadban" \
    "https://api.github.com/repos/hoiokhoo/raadban/actions/runs/$RUN_ID" \
    | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['status'], r.get('conclusion') or '-')")
  echo "$(date +%H:%M:%S) run $RUN_ID → $STATUS"
  case "$STATUS" in completed*) break;; esac
  NOW=$(date +%s); [ $((NOW-START)) -gt "$MAX" ] && { echo "timeout"; break; }
  sleep 30
done
echo "---jobs---"
curl -sS -H "Authorization: token $TOK" -H "User-Agent: raadban" \
  "https://api.github.com/repos/hoiokhoo/raadban/actions/runs/$RUN_ID/jobs?per_page=10" \
  | python3 -c "
import json,sys
d=json.load(sys.stdin)
for j in d.get('jobs',[]):
    print('job', j['id'], j['name'], j['status'], j.get('conclusion') or '-')
"
