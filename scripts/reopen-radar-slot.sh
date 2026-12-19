#!/usr/bin/env bash
# ۲۰ دسامبر — بازکردن اسلات رادار امشب: lastForecastMapKey حذف + lastRadarFallbackKey ثبت
# (پشتیبان خالی ۲۱:۳۱ امشب رفته — کد جدید فقط پیش‌بینی عددی واقعی را دنبال می‌کند)
set -euo pipefail
cd /home/z/my-project
PAT=$(git remote get-url origin | sed -n 's#https://[^:]*:\([^@]*\)@github.com.*#\1#p')
# آخرین state از origin
git fetch --depth=1 origin bot-state 2>/dev/null
git show FETCH_HEAD:bot/state.json > /tmp/state-edit.json
python3 - << 'PY'
import json
with open('/tmp/state-edit.json') as f: d=json.load(f)
daily=d['daily']
removed=daily.pop('lastForecastMapKey', None)
daily['lastRadarFallbackKey']='2026-12-19T21:30'
with open('/tmp/state-edit.json','w') as f: json.dump(d,f,ensure_ascii=False,separators=(',',':'))
print('removed lastForecastMapKey:', removed)
print('set lastRadarFallbackKey: 2026-12-19T21:30')
PY
BLOB=$(git hash-object -w /tmp/state-edit.json)
TREE_BOT=$(printf '100644 blob %s\tstate.json\n' "$BLOB" | git mktree)
TREE_ROOT=$(printf '040000 tree %s\tbot\n' "$TREE_BOT" | git mktree)
COMMIT=$(git commit-tree "$TREE_ROOT" -m "state $(date -u +'%Y-%m-%dT%H:%MZ') — بازکردن اسلات رادار ۲۰ دسامبر (پشتیبان امشب رفته، پیش‌بینی عددی دوباره)")
git push -f origin "$COMMIT:refs/heads/bot-state" 2>&1 | tail -2
echo "NEW_TIP=$(git rev-parse $COMMIT)"
