#!/usr/bin/env python3
"""آمار واقعی اجراهای workflow بات — از API گیت‌هاب (کلید ذخیره‌شده، بدون چاپ)."""
import json
import subprocess
import sys
import urllib.request
from collections import Counter
from datetime import datetime, timezone

def gh_api(url):
    req = urllib.request.Request(url, headers={
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'raadban-audit',
    })
    return json.load(urllib.request.urlopen(req, timeout=30))

# کلید از URL ریموت گیت (بدون چاپ) استخراج می‌شود
import os
import re
import subprocess
token = ''
try:
    url = subprocess.run(['git', 'config', '--get', 'remote.origin.url'],
                         capture_output=True, text=True,
                         cwd='/home/z/my-project').stdout.strip()
    m = re.search(r'https://[^:]+:([^@]+)@', url)
    if m:
        token = m.group(1)
except Exception:
    pass
if not token:
    print('no token — anonymous'); token = None

def fetch(url):
    req = urllib.request.Request(url, headers={
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'raadban-audit',
        **({'Authorization': f'Bearer {token}'} if token else {}),
    })
    return json.load(urllib.request.urlopen(req, timeout=30))

runs = []
page = 1
while page <= 10:
    url = ('https://api.github.com/repos/hoiokhoo/raadban/actions/workflows/bale-bot.yml/runs'
           f'?per_page=100&page={page}&exclude_pull_requests=true')
    d = fetch(url)
    batch = d.get('workflow_runs', [])
    if not batch:
        break
    runs.extend(batch)
    if len(runs) >= d.get('total_count', 0):
        break
    page += 1

print('total runs fetched:', len(runs))
if not runs:
    sys.exit(0)

def parse(ts):
    return datetime.fromisoformat(ts.replace('Z', '+00:00'))

# اجراهای کامل‌شده با مدت
durations_min = []
per_day = Counter()
events = Counter()
queue_delays = []
for r in runs:
    events[r.get('event', '?')] += 1
    st = r.get('status')
    if st == 'completed' and r.get('run_started_at') and r.get('updated_at'):
        s = parse(r['run_started_at'])
        e = parse(r['updated_at'])
        dur = (e - s).total_seconds() / 60.0
        durations_min.append(dur)
        per_day[s.astimezone(timezone.utc).strftime('%Y-%m-%d')] += 1
        # تأخیر صف: زمان ایجاد (cron) تا شروع واقعی
        created = parse(r['created_at'])
        qd = (s - created).total_seconds() / 60.0
        if qd > 0.5:
            queue_delays.append(qd)

durations_min.sort()
per_day = dict(sorted(per_day.items()))
print('\n=== ایونت‌ها ===')
for k, v in events.most_common():
    print(f'  {k}: {v}')
print('\n=== اجرا در روز (UTC) ===')
for d, n in per_day.items():
    print(f'  {d}: {n}')
if durations_min:
    n = len(durations_min)
    print(f'\n=== مدت اجرا (دقیقه) — {n} اجرای کامل‌شده ===')
    print(f'  میانگین: {sum(durations_min)/n:.1f}')
    print(f'  میانه: {durations_min[n//2]:.1f}')
    print(f'  کمینه: {durations_min[0]:.1f} / بیشینه: {durations_min[-1]:.1f}')
    print(f'  مجموع دقایق ({n} اجرا): {sum(durations_min):.0f}')
    print(f'  تخمین دقایق در روز: {sum(durations_min)/n * (sum(per_day.values())/len(per_day)):.0f}')
if queue_delays:
    queue_delays.sort()
    n = len(queue_delays)
    print(f'\n=== تأخیر صف (دقیقه، فقط >۰٫۵) — {n} مورد ===')
    print(f'  میانه: {queue_delays[n//2]:.1f} / بیشینه: {queue_delays[-1]:.1f}')
    print(f'  درصد اجراهای با تأخیر صف: {100*n/len(runs):.0f}%')

# نمونه‌ای ۱۲ اجرای آخر
print('\n=== ۱۲ اجرای آخر ===')
for r in runs[:12]:
    ev = r.get('event', '?')
    st = r.get('status')
    s = r.get('run_started_at', '')
    e = r.get('updated_at', '')
    dur = ''
    if st == 'completed' and s and e:
        dur = f" {(parse(e)-parse(s)).total_seconds()/60:.1f}m"
    print(f"  {s[:19]} {ev:9s} {st:10s}{dur} concls={r.get('conclusion')}")
