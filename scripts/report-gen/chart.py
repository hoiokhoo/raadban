#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""نمودار حجم ارسال ساعته (ok در برابر fail) — ممیزی شبانه ۲۹ دسامبر"""
import json
from datetime import datetime, timezone, timedelta
from collections import defaultdict
import matplotlib
matplotlib.use('Agg')
import matplotlib.font_manager as fm
import matplotlib.pyplot as plt

fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf') if False else None
plt.rcParams['font.sans-serif'] = ['DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False

TZ = timezone(timedelta(hours=3, minutes=30))
rows = [json.loads(l) for l in open('/home/z/my-project/work/bale-audit/send-audit.jsonl', encoding='utf-8') if l.strip()]
NOW = datetime.now(timezone.utc).timestamp() * 1000
win = [r for r in rows if r['t'] >= NOW - 24 * 3600 * 1000]

by_hour = defaultdict(lambda: [0, 0])
for r in win:
    h = int(datetime.fromtimestamp(r['t'] / 1000, tz=TZ).strftime('%H'))
    by_hour[h][0 if r.get('ok') else 1] += 1

hours = sorted(by_hour)
ok_counts = [by_hour[h][0] for h in hours]
fail_counts = [by_hour[h][1] for h in hours]

fig, ax = plt.subplots(figsize=(8.6, 3.4), constrained_layout=True)
bars_ok = ax.bar(hours, ok_counts, width=0.72, color='#1B6B7A', label='OK')
bars_fail = ax.bar(hours, fail_counts, width=0.72, bottom=ok_counts, color='#C0392B', label='FAIL')
ax.set_xlabel('Hour (Tehran)', fontsize=9)
ax.set_ylabel('Records', fontsize=9)
ax.set_xticks(hours)
ax.set_xticklabels([f'{h:02d}' for h in hours], fontsize=8)
ax.tick_params(axis='y', labelsize=8)
ax.spines[['top', 'right']].set_visible(False)
ax.grid(axis='y', alpha=0.25, linewidth=0.6)
for h, o, f in zip(hours, ok_counts, fail_counts):
    ax.text(h, o + f + 0.6, str(o + f), ha='center', fontsize=7, color='#333')
ax.legend(fontsize=8, loc='upper left', frameon=False, bbox_to_anchor=(1.01, 1.0))
fig.savefig('/home/z/my-project/scripts/report-gen/hourly.png', dpi=200)
print('نمودار ذخیره شد — ساعتها:', hours)
print('مجموع ok:', sum(ok_counts), '| مجموع fail:', sum(fail_counts))
