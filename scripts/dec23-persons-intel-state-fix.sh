#!/usr/bin/env bash
# ۲۳ دسامبر — جراحی bot-state: عنوان «وزیر دفاع رژیم صهیونیستی» کاتز در صف توییت‌های
# مانده (پیش از انتشار بسته) به «وزیر دفاع سابق» اصلاح می‌شود + لفظ‌های ساختگی ترجمه
# («والامقام»/«والاهضرت») با معادل درست («اعلی‌حضرت») جایگزین می‌شوند؛ همان الگوی
# تک‌کامیتیِ plumbed شاخهٔ bot-state (بدون جابه‌جایی working tree).
set -euo pipefail
cd /home/z/my-project
PAT=$(git remote get-url origin | sed -n 's#https://[^:]*:\([^@]*\)@github.com.*#\1#p')
git fetch --depth=1 origin bot-state 2>/dev/null
git show FETCH_HEAD:bot/state.json > /tmp/state-persons.json
python3 - <<'PY'
import json
with open('/tmp/state-persons.json') as f: d = json.load(f)

fixes = {'faName': 0, 'words': 0}
def fix_fa(s):
    return s
# ۱) عنوان کهنهٔ کاتز (و نتانیاهو) در صف توییت
for q in d.get('tweetQueue', []):
    if 'کاتز' in (q.get('faName') or '') and 'سابق' not in (q.get('faName') or ''):
        q['faName'] = q['faName'].replace('وزیر دفاع رژیم صهیونیستی', 'وزیر دفاع سابق رژیم صهیونیستی')
        fixes['faName'] += 1
    if 'نتانیاهو' in (q.get('faName') or '') and 'سابق' not in (q.get('faName') or ''):
        q['faName'] = q['faName'].replace('نخست‌وزیر رژیم صهیونیستی', 'نخست‌وزیر سابق رژیم صهیونیستی')
        fixes['faName'] += 1
# ۲) لفظ‌های ساختگی در متن ترجمه‌های مانده
for q in d.get('tweetQueue', []):
    for bad, good in [('والامقام', 'اعلی‌حضرت'), ('والاهضرت', 'اعلی‌حضرت'), ('والاصاحب', 'سموّ')]:
        if bad in (q.get('text') or ''):
            q['text'] = q['text'].replace(bad, good)
            fixes['words'] += 1

print('faName fixes:', fixes['faName'], '| word fixes:', fixes['words'])
with open('/tmp/state-persons.json', 'w') as f: json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
PY
BLOB=$(git hash-object -w /tmp/state-persons.json)
PREV=$(git rev-parse FETCH_HEAD:bot/state.json 2>/dev/null || true)
if [ "$PREV" = "$BLOB" ]; then
  echo "state تغییری نکرد — push لازم نیست (صف توییت عنوان کهنه ندارد)"
  exit 0
fi
TREE_BOT=$(printf '100644 blob %s\tstate.json\n' "$BLOB" | git mktree)
TREE_ROOT=$(printf '040000 tree %s\tbot\n' "$TREE_BOT" | git mktree)
COMMIT=$(git commit-tree "$TREE_ROOT" -m "state $(date -u +'%Y-%m-%dT%H:%MZ') — عنوان کاتز/نتانیاهو در صف توییت به «سابق» + لفظ‌های ساختگی ترجمه (۲۳ دسامبر)")
for ATTEMPT in 1 2 3; do
  if git push --force origin "$COMMIT:refs/heads/bot-state"; then
    echo "ثبت شد در تلاش $ATTEMPT — NEW_TIP=$(git rev-parse $COMMIT)"
    exit 0
  fi
  echo "::warning::push bot-state تلاش $ATTEMPT ناموفق — ۱۵ ثانیه بعد"
  sleep 15
done
echo "::error::ثبت state پس از سه تلاش ناموفق — چرخهٔ بعد state کهنه می‌فرستد؛ دوباره اجرا کنید"
exit 1
