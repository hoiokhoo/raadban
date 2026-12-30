#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""خط زمانی چرخه‌های Actions (۲۴h): sent/translated/aiFailed + تأمین‌کنندگان کم‌سهمیه + خطای زنجیره
توکن از remote URL مخزن گرفته می‌شود (چاپ نمی‌شود).
"""
import json, re, subprocess, sys, zipfile, io, urllib.request
from datetime import datetime, timezone, timedelta

REPO = '/home/z/my-project'
TZ = timezone(timedelta(hours=3, minutes=30))
url = subprocess.check_output(['git', '-C', REPO, 'remote', 'get-url', 'origin'], text=True).strip()
tok = re.search(r'https://[^:]+:([^@]+)@github\.com/', url).group(1)
H = {'Authorization': f'token {tok}', 'Accept': 'application/vnd.github+json'}


def get(u, raw=False):
    req = urllib.request.Request(u, headers=H)
    with urllib.request.urlopen(req, timeout=60) as r:
        d = r.read()
    return d if raw else json.loads(d)


since = (datetime.now(timezone.utc) - timedelta(hours=30)).strftime('%Y-%m-%dT%H:%M:%SZ')
runs = get(f'https://api.github.com/repos/hoiokhoo/raadban/actions/runs?per_page=100&branch=main&since={since}')['workflow_runs']
runs = [r for r in runs if 'خبررسان' in r['name'] or 'رصدبان' in r['name']]
runs.sort(key=lambda r: r['created_at'])
print(f'{len(runs)} runs since {since}')
rows = []
for r in runs:
    if r['status'] != 'completed':
        continue
    try:
        z = get(f'https://api.github.com/repos/hoiokhoo/raadban/actions/runs/{r["id"]}/logs', raw=True)
        txt = ''
        with zipfile.ZipFile(io.BytesIO(z)) as zf:
            for n in zf.namelist():
                txt += zf.read(n).decode('utf-8', 'replace') + '\n'
    except Exception as e:
        print(r['id'], 'log err', e)
        continue
    txt = re.sub(r'\x1b\[[0-9;]*m', '', txt)
    summ = re.search(r'=== خلاصهٔ چرخه ===\n(.*?)\n##\[group\]', txt, re.S)
    s = {}
    if summ:
        try:
            s = json.loads(summ.group(1))
        except Exception:
            m = re.findall(r'"(\w+)": (true|false|\d+)', summ.group(1))
            s = {k: v for k, v in m}
    dead = sorted(set(re.findall(r'🧊 ([\w\-]+): سهمیه تمام شد', txt)))
    chainerr = re.findall(r'❌ زنجیرهٔ تحلیل شبانه ناموفق: (.*)', txt)
    noTr = 'هیچ ترجمه‌ای این چرخه ننشست' in txt
    cap = 'سقف روزانهٔ انتشار خبر' in txt
    started = r['run_started_at'] or r['created_at']
    t = datetime.fromisoformat(started.replace('Z', '+00:00')).astimezone(TZ).strftime('%m-%d %H:%M')
    rows.append((t, s.get('sent'), s.get('translated'), s.get('aiFailed'), s.get('skippedUntranslated'), s.get('queued'), ','.join(dead), noTr, cap, (chainerr[0][:90] if chainerr else '')))
    print(f'{t} sent={s.get("sent")} tr={s.get("translated")} aiFail={s.get("aiFailed")} skipUntr={s.get("skippedUntranslated")} q={s.get("queued")} dead=[{",".join(dead)}] noTr={int(noTr)} cap={int(cap)} {chainerr[0][:80] if chainerr else ""}')
json.dump(rows, open('/tmp/bale-audit/runs-timeline.json', 'w'), ensure_ascii=False)
