#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""آماده‌سازی ورودی ممیزی شبانه: send-audit.jsonl (شاخهٔ bot-state) → outputs.jsonl.
فیلتر ۲۴ ساعت اخیر (پنجرهٔ ممیزی ۲۳:۰۰ تهران) + تبدیل t→ts و src='send-audit'."""
import json, sys
from datetime import datetime, timezone, timedelta

TEHRAN = timezone(timedelta(hours=3, minutes=30))
src_path = sys.argv[1] if len(sys.argv) > 1 else 'send-audit.jsonl'
out_path = sys.argv[2] if len(sys.argv) > 2 else 'outputs.jsonl'

rows = []
with open(src_path, encoding='utf-8') as f:
    for ln in f:
        ln = ln.strip()
        if not ln:
            continue
        try:
            r = json.loads(ln)
        except json.JSONDecodeError:
            continue
        rows.append(r)

ts_max = max(r['t'] for r in rows if isinstance(r.get('t'), (int, float)))
cut = ts_max - 24 * 3600 * 1000
kept = 0
with open(out_path, 'w', encoding='utf-8') as f:
    for r in rows:
        t = r.get('t')
        if not isinstance(t, (int, float)) or t < cut:
            continue
        f.write(json.dumps({
            'ts': t, 'm': r.get('m', ''), 'c': str(r.get('c', '')),
            'ok': bool(r.get('ok')), 'x': r.get('x', ''), 'e': r.get('e', ''),
            'src': 'send-audit',
        }, ensure_ascii=False) + '\n')
        kept += 1

w0 = datetime.fromtimestamp(cut / 1000, TZ := TEHRAN)
w1 = datetime.fromtimestamp(ts_max / 1000, TEHRAN)
print(f'kept {kept} of {len(rows)} — window Tehran {w0:%m-%d %H:%M} → {w1:%m-%d %H:%M}')
