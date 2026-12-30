#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ممیزی شبانهٔ ۳۰–۳۱ دی — Job 587993 (رصدبان)
ابعاد: تکراری، کیفیت متن، خطای ارسال، بریدگی، رادار، سلامت ادمین
ورودی: /tmp/bale-audit/{send-audit.jsonl,state.json} (branch: bot-state)
"""
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta

SRC = '/tmp/bale-audit/send-audit.jsonl'
STATE = '/tmp/bale-audit/state.json'
TZ = timezone(timedelta(hours=3, minutes=30))  # Asia/Tehran
NOW_MS = int(sys.argv[1]) if len(sys.argv) > 1 else int(datetime.now(timezone.utc).timestamp() * 1000)
WINDOW_MS = 24 * 3600 * 1000

MOJIBAKE_RE = re.compile(r'(Ù|Ø|â€|Ú|Û|ª|ï»¿)')
ENTITY_RE = re.compile(r'&(amp|lt|gt|quot|#x?[0-9a-fA-F]+);')
GARBAGE_RE = re.compile(r'\b(undefined|NaN|\[object Object\])\b')
CJK_RE = re.compile(r'[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF]')
LATIN_RE = re.compile(r'[A-Za-z]')
FA_RE = re.compile(r'[\u0600-\u06FF]')
CYR_RE = re.compile(r'[\u0400-\u04FF]')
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
win = [r for r in rows if r['t'] >= NOW_MS - WINDOW_MS]
print('=' * 72)
print(f'NOW (Tehran): {fmt(NOW_MS)}')
print(f'رکورد کل: {len(rows)} | بازهٔ کل فایل: {fmt(all_t0)} … {fmt(all_t1)}')
print(f'پنجرهٔ ۲۴ ساعت اخیر: {len(win)} رکورد | از {fmt(win[0]["t"]) if win else "—"} تا {fmt(win[-1]["t"]) if win else "—"}')
print('=' * 72)

ok = [r for r in win if r.get('ok')]
fail = [r for r in win if not r.get('ok')]
print(f'\n■ ۲۴h: {len(win)} رکورد — ok={len(ok)} fail={len(fail)} ({len(fail)/max(1,len(win))*100:.1f}%)')
print('  متدها:', dict(Counter(r['m'] for r in win)))
print('  متدها fail:', dict(Counter(r['m'] for r in fail)))
print('  مقصدها:', dict(Counter(r['c'] for r in win)))
errs = Counter((r.get('e') or '—')[:90] for r in fail)
print('  خطاها:', dict(errs))

lens_ok = sorted(len(r['x']) for r in ok if r['x'])
lens_fail = sorted(len(r['x']) for r in fail if r['x'])
if lens_ok:
    print(f'  len(ok): min={lens_ok[0]} med={lens_ok[len(lens_ok)//2]} max={lens_ok[-1]}')
if lens_fail:
    print(f'  len(fail): min={lens_fail[0]} med={lens_fail[len(lens_fail)//2]} max={lens_fail[-1]}')
tl = [r for r in fail if 'too long' in (r.get('e') or '')]
tl_all = [r for r in fail if 'too long' in (r.get('e') or '')]
print(f'  شکست‌های too-long (۲۴h): {len(tl)}')
for r in tl[:6]:
    print(f'    [{fmt(r["t"])}] m={r["m"]} c={r["c"]} len={len(r["x"])} → «{r["x"][:70]}…»')

# ── نوع پیام: اداری/هشدار در برابر محتوا ──
print('\n' + '=' * 72)
print('■ دسته‌بندی پیام‌ها (۲۴h):')
cat = Counter()
cat_samples = defaultdict(list)
for r in win:
    x = r['x']
    if 'چرخهٔ پیاپی ناموفق' in x or 'سلامت ربات' in x:
        k = 'admin-alert(streak)'
    elif 'رادار' in x or ' disgrace' in x:
        k = 'radar'
    elif r['m'] == 'sendAnimation':
        k = 'animation(gif)'
    elif 'هواشناسی' in x or 'آب‌وهوا' in x or 'دمای' in x or 'Barometric' in x:
        k = 'weather'
    elif 'لندن' in x or 'قیمت' in x or 'طلا' in x or 'دلار' in x or 'ارز' in x:
        k = 'price'
    elif 'خرد' in x or 'تحلیل' in x or 'خلاصه' in x:
        k = 'analysis/digest'
    elif r['m'] == 'sendPhoto':
        k = 'photo'
    else:
        k = 'news/other'
    cat[k] += 1
    if len(cat_samples[k]) < 2:
        cat_samples[k].append(r)
print('  دسته‌ها:', dict(cat))
for k, rs in cat_samples.items():
    for r in rs:
        print(f'    [{k}] [{fmt(r["t"])}] m={r["m"]} ok={r.get("ok")} «{r["x"][:90]}…»')

# ── admin alerts: تفکیک نرخ ──
al = [r for r in win if 'چرخهٔ پیاپی ناموفق' in r['x']]
print(f'\n■ هشدارهای ادمین (۲۴h): {len(al)}')
for r in al:
    m = re.search(r'[۰-۹]+ چرخهٔ پیاپی', r['x'])
    n = re.search(r'(۷|۹|۱۱|۱۲|۱۴|۱۵|۱۶|۱۷|۱۸|۱۹|۲۰|۲۱|۲۲|۲۳|۲۴|۲۵) چرخه', r['x'])
    print(f'    [{fmt(r["t"])}] ok={r.get("ok")} «{r["x"][:120]}…»')

# ── رادار ──
print('\n' + '=' * 72)
print('■ رادار (۲۴h):')
an = [r for r in win if r['m'] == 'sendAnimation']
print(f'  sendAnimation رکورد: {len(an)}')
for r in an:
    print(f'    [{fmt(r["t"])}] ok={r.get("ok")} c={r["c"]} e={r.get("e")} «{r["x"][:100]}…»')
wth = [r for r in win if r['m'] != 'sendAnimation' and ('هواشناسی' in r['x'] or 'آب‌وهوا' in r['x'])]
print(f'  پیام‌های متنی هواشناسی: {len(wth)}')
for r in wth[:4]:
    print(f'    [{fmt(r["t"])}] ok={r.get("ok")} m={r["m"]} «{r["x"][:90]}…»')

# ── تکراری ──
print('\n' + '=' * 72)
print('■ تکراری‌ها (۲۴h):')
by_tcx = defaultdict(list)
for r in win:
    if r.get('x'):
        by_tcx[(r['c'], r['x'])].append(r)
exact_dups = {k: rs for k, rs in by_tcx.items()
              if len(rs) > 1 and max(x['t'] for x in rs) - min(x['t'] for x in rs) > 5 * 60_000}
print(f'  عینِ متن + همان مقصد + فاصلهٔ >۵دقیقه: {len(exact_dups)} متن')
for (c, x), rs in list(exact_dups.items())[:6]:
    print(f'    [{c}] {len(rs)}بار: {fmt(rs[0]["t"])} → {fmt(rs[-1]["t"])} «{x[:60]}…»')
near = 0
near_pairs = []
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
            jj = jaccard(shs[i], shs[j])
            if jj >= 0.62:
                near += 1
                near_pairs.append((c, rs[i], rs[j], jj))
print(f'  شبه‌تکرار (ژاکارد ≥ ۰٫۶۲، همان مقصد): {near} جفت')
for c, a, b, jj in near_pairs[:6]:
    print(f'    [{c}] J={jj:.2f} {fmt(a["t"])} ~ {fmt(b["t"])} «{a["x"][:50]}…»')

# ── کیفیت ──
print('\n' + '=' * 72)
print('■ کیفیت متن / بریدگی (۲۴h):')
flags = Counter()
samples = defaultdict(list)
for r in win:
    x = r.get('x') or ''
    if not x:
        continue
    if 'چرخهٔ پیاپی ناموفق' in x:
        continue  # admin alerts excluded
    fl = []
    if MOJIBAKE_RE.search(x):
        fl.append('mojibake')
    if ENTITY_RE.search(x):
        fl.append('html-entity')
    if GARBAGE_RE.search(x):
        fl.append('garbage-token')
    if CJK_RE.search(x):
        fl.append('cjk')
    if CYR_RE.search(x):
        fl.append('cyrillic')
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
        print(f'    [{f_}] [{fmt(r["t"])}] m={r["m"]} «{r["x"][:80]}…» (len={len(r["x"])})')

# ── state.json: adminHealth ──
print('\n' + '=' * 72)
print('■ state.json — سلامت:')
s = json.load(open(STATE))
ah = s.get('adminHealth', {})
print(f'  adminHealth: {json.dumps(ah, ensure_ascii=False)}')
print(f'  failStreak={ah.get("failStreak")} streakSince={ah.get("streakSince")} (UTC)')
d = s.get('daily', {})
for k in ('lastMorningKey', 'lastEveningKey', 'lastWeatherKey', 'lastWeatherGifKey', 'lastRainMapKey',
          'lastRadarFallbackKey', 'lastForecastMapKey', 'lastRadarPrefetchKey', 'lastNewsSlotKey'):
    print(f'  {k}: {d.get(k, "(ندارد)")}')
lr = s.get('lastRun', {})
print('  lastRun:', json.dumps(lr, ensure_ascii=False)[:900])
print('  lastRunAt (UTC):', s.get('lastRunAt'))
print('  aiCursor:', s.get('aiCursor'), '| tweetCursor:', s.get('tweetCursor'))
print('  pools: pool', len(s.get('pool', [])), 'dailyPool', len(s.get('dailyPool', [])),
      'bundleQueue', len(s.get('bundleQueue', [])), 'tweetQueue', len(s.get('tweetQueue', [])))
# hourly keys
for k in ('hourlyAnalyses', 'nightlyAnalyses', 'geoAnalyses', 'analysisDigests'):
    v = s.get(k, {})
    if isinstance(v, dict):
        ks = sorted(v.keys())
        print(f'  {k}: n={len(ks)} last={ks[-3:] if ks else "—"}')
    elif isinstance(v, list):
        print(f'  {k}: list n={len(v)}')

# ── ساعت‌به‌ساعت ──
print('\n' + '=' * 72)
hh = Counter(datetime.fromtimestamp(r['t'] / 1000, tz=TZ).strftime('%m-%d %H:00') for r in win)
for k in sorted(hh):
    n_ok = sum(1 for r in win if datetime.fromtimestamp(r['t'] / 1000, tz=TZ).strftime('%m-%d %H:00') == k and r.get('ok'))
    print(f'  {k}  total={hh[k]} ok={n_ok} fail={hh[k]-n_ok}')
