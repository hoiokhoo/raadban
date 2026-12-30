#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بررسی عمیق ایرادهای ممیزی شبانه ۳۰ دسامبر: شکست‌ها، واژهٔ بیگانهٔ پراکنده، CJK/نمایشی، شبه‌تکرارِ فوری شبانگاهی."""
import json, re, unicodedata
from datetime import datetime, timezone, timedelta

TZ = timezone(timedelta(hours=3, minutes=30))
def fmt(t): return datetime.fromtimestamp(t/1000, TZ).strftime('%m-%d %H:%M:%S')

rows = []
for ln in open('/tmp/bale-audit-nightly/send-audit.jsonl', encoding='utf-8'):
    ln = ln.strip()
    if not ln: continue
    try: rows.append(json.loads(ln))
    except Exception: pass
ts_max = max(r['t'] for r in rows if isinstance(r.get('t'), (int, float)))
cut = ts_max - 24*3600*1000
sub = [r for r in rows if isinstance(r.get('t'), (int, float)) and r['t'] >= cut]
sub.sort(key=lambda r: r['t'])

print('=== ۱) شکست‌ها (جزئیات کامل) ===')
for r in sub:
    if not r.get('ok'):
        print(fmt(r['t']), r.get('m'), '| c=', r.get('c'), '| e=', (r.get('e') or '')[:150])
        print('   x=', repr((r.get('x') or ''))[:220])

print('\n=== ۲) واژهٔ لاتینِ پراکنده در متن فارسی ===')
FA = re.compile(r'[\u0600-\u06FF]')
LAT = re.compile(r'[A-Za-z]+')
for r in sub:
    x = r.get('x') or ''
    if not x: continue
    words = re.findall(r'[A-Za-z]{3,}', x)
    fa_n = len(FA.findall(x))
    if words and fa_n >= 40:  # متنِ عمدتاً فارسی با واژهٔ لاتین
        print(fmt(r['t']), r.get('m'), '| words=', words[:8])
        print('   x=', x[:200])

print('\n=== ۳) CJK / نویسهٔ نمایشی ===')
CJK = re.compile(r'[\u1100-\u11FF\u3040-\u30FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFF01-\uFF60]')
WEIRD = re.compile(r'([\U0001D400-\U0001D7FF])')
for r in sub:
    x = r.get('x') or ''
    cjk = CJK.findall(x)
    weird = WEIRD.findall(x)
    if cjk or weird:
        print(fmt(r['t']), r.get('m'), '| cjk=', cjk[:6], 'weird=', weird[:6], '| x=', x[:120])

print('\n=== ۴) فوری شبانگاهی — آیا همان خبر است؟ ===')
for r in sub:
    x = r.get('x') or ''
    if x.startswith('🔴 اخبار فوری شبانگاهی'):
        print(fmt(r['t']), r.get('m'), '| c=', r.get('c'))
        print('   x=', x[:460])
        print()
