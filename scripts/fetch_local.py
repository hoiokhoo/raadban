#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""آداپتور محلی: تبدیل send-audit.jsonl به outputs.jsonl (همان نگاشت fetch-outputs.py)"""
import json
import sys
from datetime import datetime, timedelta, timezone

SRC = '/home/z/my-project/scripts/bale-audit-data/send-audit.jsonl'
OUT = '/home/z/my-project/scripts/bale-audit-data/outputs.jsonl'

hours = float(sys.argv[1]) if len(sys.argv) > 1 else 24.0
now = datetime.now(timezone.utc)
since_ms = int((now - timedelta(hours=hours)).timestamp() * 1000)
n = 0
with open(SRC, encoding='utf-8') as f, open(OUT, 'w', encoding='utf-8') as out:
    for ln in f:
        ln = ln.strip()
        if not ln:
            continue
        try:
            e = json.loads(ln)
        except json.JSONDecodeError:
            continue
        if not isinstance(e.get('t'), (int, float)):
            continue
        if e['t'] < since_ms:
            continue
        out.write(json.dumps({'ts': int(e['t']), 'src': 'send-audit',
                              'm': e.get('m', ''), 'c': str(e.get('c', '')),
                              'ok': bool(e.get('ok')), 'x': e.get('x', ''),
                              'e': e.get('e', '')}, ensure_ascii=False) + '\n')
        n += 1
print(f'{n} رکورد در پنجرهٔ {hours}h -> {OUT}')
