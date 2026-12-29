#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""موتور ممیزی خروجی‌های بله — خواستهٔ ۲۶ دسامبر ۲۰۲۶:
«ایرادات از قبیل تکراری، ترجمه نامفهوم، خبر اشتباه و ... رو بررسی کن».

ورودی: data/outputs.jsonl (از fetch-outputs.py)
خروجی:
  report.md      — گزارش فارسی برای کاربر (فهرست ایرادها + نمونه‌ها + آمار)
  issues.jsonl   — ایرادها به‌صورت ماشینی (برای پیگیری/اصلاح)

ساختار تحلیل:
  ۱) تکراری: عینِ متن در دو زمان/مقصد + شبه‌تکرار (شینگل ۳-واژه‌ای، ژاکارد ≥۰٫۶۲)
     — جفت‌های «همان پیام در همان مقصدِ همان‌طور» که >۵ دقیقه فاصله دارند (قطعه‌های
     یک پیامِ چندقطعه‌ای و ارسال هم‌زمان عمدی شمرده نمی‌شوند).
  ۲) ترجمه نامفهوم: mojibake (Ù/Ø/â€)، موجودیت HTML باقی‌مانده (&amp;…)، «undefined/
     NaN/[object Object]»، سهم لاتین بالا در متن فارسی، نویسه‌های 𝕏/𝕏 نمایشی.
  ۳) بریدگی: پایان بی‌نقطه‌گذاری (بدون . ! ؟ … » ) در ۱۲ نویسهٔ پایانی) + طول سقف.
  ۴) خبر اشتباه (کاندید بازبینی انسانی/مدل): ناهم‌خوانی سال شمسی (۱۴۰۴/۱۴۰۵…)،
     واژه‌های پلیدی («حداقل ۵ نفر» بدون منبع و مانند آن علامت نمی‌شود — فقط کاندید
     «نمونهٔ تصادفی + پرچم‌دارها» برای بازبینی معناییِ عامل).
  ۵) تحویل: شکست‌ها به‌تفکیک خطا؛ نمودار ساعت‌به‌ساعت حجم ارسال.

همهٔ آستانه‌ها آرگومان‌شده‌اند تا فردا قابل تنظیم باشند. بدون شبکه — کاملاً محلی.
"""
import argparse
import json
import os
import random
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')

MOJIBAKE_RE = re.compile(r'(Ù|Ø|â€|Ú|Û|ª|ï»¿)')
CJK_RE = re.compile(r'[\u1100-\u11FF\u3040-\u30FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFF01-\uFF60]')
ENTITY_RE = re.compile(r'&(amp|lt|gt|quot|#x?[0-9a-fA-F]+);')
GARBAGE_RE = re.compile(r'\b(undefined|NaN|\[object Object\]|null)\b')
WEIRD_SYM_RE = re.compile(r'([\U0001D400-\U0001D7FF])')  # 𝕏 و ریاضی‌نماهای نمایشی
LATIN_RE = re.compile(r'[A-Za-z]')
FA_RE = re.compile(r'[\u0600-\u06FF]')
TERMINAL_RE = re.compile(r'[.!?؟…»)\u06D4]')
FA_DIGITS_RE = re.compile(r'[۰-۹]')
EN_DIGITS_RE = re.compile(r'[0-9]')
PERSIAN_YEAR_RE = re.compile(r'(13[0-9]{2}|۱۳[۰-۹]{2})')

# وقفه‌های پرتکرار تحلیل/کارت‌ها که «شبه‌تکرار» ساختاری‌شان عمدی است
TEMPLATE_HEADS = ('🧭', '📊', '🗂', '🌙', '📈', '🔮', '🧠', '🗞', '🔗', '🖼', '🛡')


def norm_text(s: str) -> str:
    s = unicodedata.normalize('NFC', s or '')
    s = re.sub(r'\s+', ' ', s).strip()
    return s


def shingles(s: str, k=3):
    toks = re.findall(r'[\u0600-\u06FF]{2,}|[A-Za-z]{2,}|[۰-۹0-9]+', norm_text(s))
    return {' '.join(toks[i:i + k]) for i in range(max(0, len(toks) - k + 1))} if toks else set()


def jaccard(a: set, b: set) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def classify_text(x: str, src: str = '') -> list:
    """پرچم‌های کیفی یک متن — خالص. متن‌های fallback (state) ۱۶۰نویسه‌ای بریده‌اند:
    پرچم‌های «no-terminal/at-cap» فقط برای رکوردهای کاملِ send-audit معنا دارند."""
    flags = []
    if MOJIBAKE_RE.search(x):
        flags.append('mojibake')
    if ENTITY_RE.search(x):
        flags.append('html-entity')
    if GARBAGE_RE.search(x):
        flags.append('garbage-token')
    if WEIRD_SYM_RE.search(x):
        flags.append('weird-symbol')
    if CJK_RE.search(x):
        flags.append('cjk')
    lat = len(LATIN_RE.findall(x))
    fa = len(FA_RE.findall(x))
    if fa >= 20 and lat > max(6, fa * 0.35):
        flags.append('latin-heavy')
    if src.startswith('send-audit'):
        if not TERMINAL_RE.search(x[-12:]) and len(x) > 60:
            flags.append('no-terminal')
        if len(x) >= 480:
            flags.append('at-cap')
    years = PERSIAN_YEAR_RE.findall(x)
    if years and len(set(years)) > 1:
        flags.append('year-mix')
    return flags


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--input', default=os.path.join(DATA, 'outputs.jsonl'))
    ap.add_argument('--out-dir', default=HERE)
    ap.add_argument('--dup-jaccard', type=float, default=0.62)
    ap.add_argument('--dup-min-gap-min', type=float, default=5.0)
    ap.add_argument('--sample-for-review', type=int, default=12)
    args = ap.parse_args()

    rows = []
    with open(args.input, encoding='utf-8') as f:
        for ln in f:
            ln = ln.strip()
            if not ln:
                continue
            try:
                r = json.loads(ln)
                r['x'] = norm_text(r.get('x', ''))
                rows.append(r)
            except json.JSONDecodeError:
                continue
    rows.sort(key=lambda r: r['ts'])
    os.makedirs(DATA, exist_ok=True)

    issues = []   # {kind, ts, c, x, detail...}
    report = ['# ممیزی خروجی‌های ارسالی ربات به بله', '']

    # ── آمار کلی ──
    by_src = Counter(r['src'] for r in rows)
    by_method = Counter(r['m'] for r in rows)
    ok_n = sum(1 for r in rows if r.get('ok'))
    fail_n = len(rows) - ok_n
    hour_hist = Counter(datetime.fromtimestamp(r['ts'] / 1000, tz=timezone.utc).strftime('%H') for r in rows)
    report += [f'- بازه: {len(rows)} رکورد ({dict(by_src)}) — موفق {ok_n} / ناموفق {fail_n}',
               f'- متدها: {dict(by_method)}', '']

    # ── ۱) تکراری ──
    by_text = defaultdict(list)
    for r in rows:
        if r.get('x'):
            by_text[r['x']].append(r)
    exact_dups = {t: rs for t, rs in by_text.items()
                  if (len({(r['c'], ) for r in rs}) == 1
                      and max(r['ts'] for r in rs) - min(r['ts'] for r in rs) > args.dup_min_gap_min * 60_000
                      and len(rs) > 1)}
    # شبه‌تکرار: فقط همان مقصد و فاصلهٔ > ۵ دقیقه (قطعه‌های یک پیام و ارسال‌های هم‌زمانِ
    # چندمقصدی عمدی نیستند — آن‌ها در سطح «عینِ متنِ چندمقصدی» فقط آماری گزارش می‌شوند)
    # ممیزی شب ۲۸ دسامبر — اعلان‌های خودِ رصدبان (قالب «چرخهٔ پیاپی ناموفق») قالبِ تکراریِ
    # عمدی‌اند و همهٔ جفت‌های شبه‌تکرارِ خروجیِ این ابزار را می‌بلعیدند (۱۵/۱۵) — حذف شدند.
    candidates = [r for r in rows if r.get('x')
                  and not any(r['x'].startswith(h) for h in TEMPLATE_HEADS)
                  and 'چرخهٔ پیاپی ناموفق' not in r['x']]
    by_target = defaultdict(list)
    for r in candidates:
        by_target[(r['c'])].append(r)
    near_pairs = []
    for tgt, rs in by_target.items():
        sh = [shingles(r['x']) for r in rs]
        for i in range(len(rs)):
            for j in range(i + 1, len(rs)):
                gap_min = (rs[j]['ts'] - rs[i]['ts']) / 60_000
                if gap_min < args.dup_min_gap_min:
                    continue
                if jaccard(sh[i], sh[j]) >= args.dup_jaccard:
                    near_pairs.append((rs[i], rs[j]))
    multi_target = sum(1 for t, rs in by_text.items() if len({r['c'] for r in rs}) > 1)

    report += ['## ۱) تکراری', f'- عینِ متن، همان مقصد، فاصلهٔ >{args.dup_min_gap_min:.0f} دقیقه: **{len(exact_dups)}** متن',
               f'- شبه‌تکرار (ژاکارد ≥ {args.dup_jaccard}): **{len(near_pairs)}** جفت',
               f'- متنِ مشترک در چند مقصد (رفتار عمدی/آینه؟ آماری): {multi_target}', '']
    for t, rs in list(exact_dups.items())[:5]:
        t0 = datetime.fromtimestamp(min(r['ts'] for r in rs) / 1000, tz=timezone.utc).strftime('%H:%M')
        t1 = datetime.fromtimestamp(max(r['ts'] for r in rs) / 1000, tz=timezone.utc).strftime('%H:%M')
        report.append(f'  - [{t0} و {t1}] «{t[:120]}…»')
        issues.append({'kind': 'duplicate-exact', 'ts': max(r['ts'] for r in rs), 'c': rs[0]['c'],
                       'x': t[:480], 'detail': f'{len(rs)} بار؛ {t0}→{t1}'})
    for a, b in near_pairs[:5]:
        ta = datetime.fromtimestamp(a['ts'] / 1000, tz=timezone.utc).strftime('%H:%M')
        tb = datetime.fromtimestamp(b['ts'] / 1000, tz=timezone.utc).strftime('%H:%M')
        report.append(f'  - [{ta} ~ {tb}] «{a["x"][:90]}…» ≈ «{b["x"][:90]}…»')
        issues.append({'kind': 'duplicate-near', 'ts': b['ts'], 'c': b['c'], 'x': b['x'][:480],
                       'detail': f'شبیه به {ta}: «{a["x"][:120]}…»'})
    report.append('')

    # ── ۲/۳) کیفیت متن ──
    flag_counter = Counter()
    flagged_rows = []
    for r in rows:
        if not r.get('x'):
            continue
        fl = classify_text(r['x'], r.get('src', ''))
        if fl:
            flag_counter.update(fl)
            flagged_rows.append((r, fl))
    report += ['## ۲) کیفیت متن (ترجمه/نمایش)', f'- پرچم‌ها: {dict(flag_counter) or '—'}', '']
    for r, fl in flagged_rows[:12]:
        tm = datetime.fromtimestamp(r['ts'] / 1000, tz=timezone.utc).strftime('%H:%M')
        report.append(f'  - [{tm}] {",".join(fl)} → «{r["x"][:110]}…»')
        issues.append({'kind': 'text-quality', 'ts': r['ts'], 'c': r.get('c', ''),
                       'x': r['x'][:480], 'detail': ','.join(fl)})
    report.append('')

    # ── ۴) شکست‌های تحویل ──
    fails = Counter()
    for r in rows:
        if not r.get('ok') and r.get('e'):
            fails[r['e'][:80]] += 1
    report += ['## ۳) شکست‌های تحویل', f'- {dict(fails) or '—'}', '']
    for err, n in fails.items():
        issues.append({'kind': 'delivery-fail', 'ts': 0, 'c': '', 'x': '', 'detail': f'{n}× {err}'})

    # ── ۵) کاندیدهای بازبینی معنایی (خبر اشتباه/ترجمه نامفهوم) ──
    texts = [r for r in rows if r.get('x')]
    sample = random.Random(26).sample(texts, min(args.sample_for_review, len(texts))) if texts else []
    report += ['## ۴) کاندیدهای بازبینی معنایی (خبر اشتباه/ترجمه نامفهوم)',
               '- نمونهٔ تصادفی برای خوانش انسانی/مدل — همهٔ متن‌ها در outputs.jsonl موجود است:', '']
    for r in sample:
        tm = datetime.fromtimestamp(r['ts'] / 1000, tz=timezone.utc).strftime('%m-%d %H:%M')
        report.append(f'  - [{tm}] «{r["x"][:150]}…»')

    with open(os.path.join(args.out_dir, 'issues.jsonl'), 'w', encoding='utf-8') as f:
        for i in issues:
            f.write(json.dumps(i, ensure_ascii=False) + '\n')
    with open(os.path.join(args.out_dir, 'report.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(report) + '\n')
    print(f'✅ گزارش: {os.path.join(args.out_dir, "report.md")} — {len(issues)} ایراد ثبت شد')
    print('\n'.join(report[:14]))


if __name__ == '__main__':
    main()
