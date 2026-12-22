#!/usr/bin/env bash
# ۲۳ دسامبر — بازگشایی پشتیبان رادار امشب: lastRadarFallbackKey حذف می‌شود تا چرخهٔ بعدِ
# رانر (که اکنون کد GIBS/GPM روی main دارد) رادار ماهواره‌ای را «همین امشب» واقعاً بفرستد —
# کاربر همان شب نتیجهٔ درمانِ «رادار چیزی نشون نمیده» را می‌بیند. (اسلات پیش‌بینی عددی از
# پیش باز است؛ ساعت ۰۳:۳۰ تهران که سهمیهٔ Open-Meteo برگردد، پیش‌بینی عددی هم می‌رسد.)
set -euo pipefail
cd /home/z/my-project
PAT=$(git remote get-url origin | sed -n 's#https://[^:]*:\([^@]*\)@github.com.*#\1#p')
git fetch --depth=1 origin bot-state 2>/dev/null
git show FETCH_HEAD:bot/state.json > /tmp/state-edit.json
python3 - << 'PY'
import json
with open('/tmp/state-edit.json') as f: d=json.load(f)
daily=d.get('daily', {})
removed=daily.pop('lastRadarFallbackKey', None)
print('removed lastRadarFallbackKey:', removed)
print('lastForecastMapKey (اسلات عددی):', daily.get('lastForecastMapKey'))
with open('/tmp/state-edit.json','w') as f: json.dump(d,f,ensure_ascii=False,separators=(',',':'))
PY
BLOB=$(git hash-object -w /tmp/state-edit.json)
TREE_BOT=$(printf '100644 blob %s\tstate.json\n' "$BLOB" | git mktree)
TREE_ROOT=$(printf '040000 tree %s\tbot\n' "$TREE_BOT" | git mktree)
COMMIT=$(git commit-tree "$TREE_ROOT" -m "state $(date -u +'%Y-%m-%dT%H:%MZ') — بازگشایی پشتیبان رادار ۲۳ دسامبر (کد GIBS/GPM رسید؛ رادار ماهواره‌ای امشب می‌رود)")
git push -f origin "$COMMIT:refs/heads/bot-state" 2>&1 | tail -2
echo "NEW_TIP=$(git rev-parse $COMMIT)"
