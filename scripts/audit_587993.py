#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تحلیل ممیزی ۲۴ ساعت گذشته — Job 587993 (رصدبان/aviness)
ابعاد: تکراری، کیفیت متن، خطای ارسال، بریدگی
ورودی: send-audit.jsonl (branch: bot-state)
"""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta

SRC = '/home/z/my-project/work/bale-audit/send-audit.jsonl'
TZ = timezone(timedelta(hours=3, minutes=30))  # Asia/Tehran
NOW = datetime.now(timezone.utc)
WINDOW_MS = 24 * 3600 * 1000

MOJIBAKE_RE = re.compile(r'(Ù|Ø|â€|Ú|Û|ª|ï»¿)')
ENTITY_RE = re.compile(r'&(amp|lt|gt|quot|#x?[0-9a-fA-F]+);')
GARBAGE_RE = re.compile(r'\b(undefined|NaN|\[object Object\])\b')
CJK_RE = re.compile(r'[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF]')
LATIN_RE = re.compile(r'[A-Za-z]')
FA_RE = re.compile(r'[\u0600-\u06FF]')
TERMINAL_RE = re.compile(r'[.!?؟…»)]')


def norm(s):
    s = unicodedata.normalize('NFC', s or '')
    return re.sub(r'\s+', ' ', s).strip()


def shingles(s, k=3):
    toks = re.findall(r'[\u0600-\u06FF]{2,}|[A-Za-z]{2,}|[۰-۹0-9]+', s)
    return {' '.join(toks[i:i + k]) for i in range(max(0, len(toks) - k + 1))} if toks else set()


def jaccard(a, b):
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def fmt(ms):
    return datetime.fromtimestamp(ms / 1000, tz=TZ).strftime('%m-%d %H:%M')


rows = []
with open(SRC, encoding='utf-8') as f:
    for ln in f:
        ln = ln.strip()
        if not ln:
            continue
        try:
            r = json.loads(ln)
        except json.JSONDecodeError:
            continue
        r['t'] = int(r['t'])
        r['x'] = norm(r.get('x', ''))
        rows.append(r)

rows.sort(key=lambda r: r['t'])

all_t0, all_t1 = rows[0]['t'], rows[-1]['t']
win = [r for r in rows if r['t'] >= (NOW.timestamp() * 1000 - WINDOW_MS)]
print('=' * 70)
print(f'رکورد کل: {len(rows)} | بازهٔ کل فایل: {fmt(all_t0)} … {fmt(all_t1)} (تهران)')
print(f'پنجرهٔ ۲۴ ساعت اخیر: {len(win)} رکورد | از {fmt(win[0]["t"]) if win else "—"} تا {fmt(win[-1]["t"]) if win else "—"}')
print('=' * 70)

for label, data in (('کل فایل', rows), ('۲۴ ساعت اخیر', win)):
    if not data:
        continue
    ok = [r for r in data if r.get('ok')]
    fail = [r for r in data if not r.get('ok')]
    print(f'\n■ {label}: {len(data)} رکورد — ok={len(ok)} fail={len(fail)} ({len(fail)/len(data)*100:.1f}%)')
    print('  متدها:', dict(Counter(r['m'] for r in data)))
    print('  مقصدها:', dict(Counter(r['c'] for r in data)))
    errs = Counter((r.get('e') or '—')[:80] for r in fail)
    print('  خطاها:', dict(errs))

    # ── طول متن: ok در برابر fail (تشخیص آستانهٔ too-long) ──
    lens_ok = sorted(len(r['x']) for r in ok if r['x'])
    lens_fail = sorted(len(r['x']) for r in fail if r['x'])
    if lens_ok:
        print(f'  len(ok): min={lens_ok[0]} med={lens_ok[len(lens_ok)//2]} max={lens_ok[-1]}')
    if lens_fail:
        print(f'  len(fail): min={lens_fail[0]} med={lens_fail[len(lens_fail)//2]} max={lens_fail[-1]}')
    tl = [r for r in fail if 'too long' in (r.get('e') or '')]
    print(f'  شکست‌های too-long: {len(tl)}')
    for r in tl[:6]:
        print(f'    [{fmt(r["t"])}] m={r["m"]} c={r["c"]} len={len(r["x"])} → «{r["x"][:70]}…»')

# ── تحلیل تکراری (۲۴h) ──
print('\n' + '=' * 70)
print('■ تکراری‌ها (۲۴h):')
by_tcx = defaultdict(list)
for r in win:
    if r.get('x'):
        by_tcx[(r['c'], r['x'])].append(r)
exact_dups = {k: rs for k, rs in by_tcx.items()
              if len(rs) > 1 and max(x['t'] for x in rs) - min(x['t'] for x in rs) > 5 * 60_000}
print(f'  عینِ متن + همان مقصد + فاصلهٔ >۵دقیقه: {len(exact_dups)} متن')
for (c, x), rs in list(exact_dups.items())[:8]:
    print(f'    [{c}] {len(rs)}بار: {fmt(rs[0]["t"])} → {fmt(rs[-1]["t"])} «{x[:60]}…»')

near = 0
by_c = defaultdict(list)
for r in win:
    if r.get('x'):
        by_c[r['c']].append(r)
for c, rs in by_c.items():
    shs = [shingles(r['x']) for r in rs]
    for i in range(len(rs)):
        for j in range(i + 1, len(rs)):
            if rs[j]['t'] - rs[i]['t'] < 5 * 60_000:
                continue
            if jaccard(shs[i], shs[j]) >= 0.62:
                near += 1
print(f'  شبه‌تکرار (ژاکارد ≥ ۰٫۶۲، همان مقصد): {near} جفت')

# ── کیفیت متن و بریدگی (۲۴h) ──
print('\n' + '=' * 70)
print('■ کیفیت متن / بریدگی (۲۴h):')
flags = Counter()
samples = defaultdict(list)
for r in win:
    x = r.get('x') or ''
    if not x:
        continue
    fl = []
    if MOJIBAKE_RE.search(x):
        fl.append('mojibake')
    if ENTITY_RE.search(x):
        fl.append('html-entity')
    if GARBAGE_RE.search(x):
        fl.append('garbage-token')
    if CJK_RE.search(x):
        fl.append('cjk')
    lat, fa = len(LATIN_RE.findall(x)), len(FA_RE.findall(x))
    if fa >= 20 and lat > max(6, fa * 0.35):
        fl.append('latin-heavy')
    if not TERMINAL_RE.search(x[-12:]) and len(x) > 60:
        fl.append('no-terminal')
    if len(x) >= 480:
        fl.append('at-cap')
    for f_ in fl:
        flags[f_] += 1
        if len(samples[f_]) < 3:
            samples[f_].append(r)
print('  پرچم‌ها:', dict(flags) or '—')
for f_, rs in samples.items():
    for r in rs:
        print(f'    [{f_}] [{fmt(r["t"])}] «{r["x"][:80]}…» (len={len(r["x"])})')

# ── موفق‌های هم‌متن با شکست‌های too-long (قابل بازیابی؟) ──
print('\n' + '=' * 70)
print('■ آیا متنِ شکست‌خوردهٔ too-long بعداً با موفقیت ارسال شده؟')
tl_texts = {r['x'] for r in win if 'too long' in (r.get('e') or '')}
for t in list(tl_texts)[:10]:
    later = [r for r in win if r['x'] == t and r.get('ok')]
    print(f'    len={len(t)} «{t[:50]}…» → ارسال موفق بعدی: {"بله" if later else "خیر"}')

# ── ساعت‌به‌ساعت ──
print('\n' + '=' * 70)
hh = Counter(datetime.fromtimestamp(r['t'] / 1000, tz=TZ).strftime('%m-%d %H:00') for r in win)
for k in sorted(hh):
    print(f'  {k}  {hh[k]}')
