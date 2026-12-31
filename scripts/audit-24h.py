#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""اجرای منطق scripts/bale-audit/analyze.py روی رکوردهای ۲۴ ساعت اخیر send-audit.jsonl.
منطق از analyze.py شاخهٔ main وارد می‌شود (classify_text/shingles/jaccard/TEMPLATE_HEADS).
پنجره: ۲۴ ساعت منتهی به آخرین رکورد. نمایش زمان‌ها به وقت تهران (+03:30)."""
import json
import os
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta

AUDIT_DIR = '/home/z/my-project/audit-20261228'
sys.path.insert(0, AUDIT_DIR)
from analyze import norm_text, shingles, jaccard, classify_text, TEMPLATE_HEADS  # noqa: E402

TEHRAN = timezone(timedelta(hours=3, minutes=30))


def th(ts: float) -> str:
    return datetime.fromtimestamp(ts / 1000, tz=TEHRAN).strftime('%m-%d %H:%M')


def main() -> None:
    rows = []
    with open(os.path.join(AUDIT_DIR, 'send-audit.jsonl'), encoding='utf-8') as f:
        for ln in f:
            ln = ln.strip()
            if not ln:
                continue
            try:
                r = json.loads(ln)
            except json.JSONDecodeError:
                continue
            rows.append({'ts': r['t'], 'm': r.get('m', ''), 'c': r.get('c', ''),
                         'x': norm_text(r.get('x', '')), 'ok': bool(r.get('ok')),
                         'e': (r.get('e') or '')[:120], 'src': 'send-audit'})
    rows.sort(key=lambda r: r['ts'])
    end = rows[-1]['ts']
    start = end - 24 * 3600 * 1000
    rows = [r for r in rows if r['ts'] >= start]
    issues = []
    report = ['# ممیزی ۲۴ ساعت اخیر خروجی‌های بله (رکوردهای send-audit)', '',
              f'- بازه: {th(start)} تا {th(rows[-1]["ts"])} تهران — {len(rows)} رکورد',
              f'- موفق {sum(1 for r in rows if r["ok"])} / ناموفق {sum(1 for r in rows if not r["ok"])}',
              f'- متدها: {dict(Counter(r["m"] for r in rows))}',
              f'- مقاصد: {dict(Counter(r["c"] for r in rows))}', '']

    # ── ۱) تکراری — منطق analyze.py ──
    by_text = defaultdict(list)
    for r in rows:
        if r['x']:
            by_text[r['x']].append(r)
    exact_dups = {t: rs for t, rs in by_text.items()
                  if len({r['c'] for r in rs}) == 1
                  and max(r['ts'] for r in rs) - min(r['ts'] for r in rs) > 5 * 60_000
                  and len(rs) > 1}
    candidates = [r for r in rows if r['x'] and not any(r['x'].startswith(h) for h in TEMPLATE_HEADS)]
    by_target = defaultdict(list)
    for r in candidates:
        by_target[r['c']].append(r)
    near_pairs = []
    for tgt, rs in by_target.items():
        sh = [shingles(r['x']) for r in rs]
        for i in range(len(rs)):
            for j in range(i + 1, len(rs)):
                gap_min = (rs[j]['ts'] - rs[i]['ts']) / 60_000
                if gap_min < 5:
                    continue
                if jaccard(sh[i], sh[j]) >= 0.62:
                    near_pairs.append((rs[i], rs[j]))
    multi_target = sum(1 for t, rs in by_text.items() if len({r['c'] for r in rs}) > 1)

    report += ['## ۱) تکراری',
               f'- عینِ متن، همان مقصد، فاصلهٔ >۵ دقیقه: **{len(exact_dups)}** متن',
               f'- شبه‌تکرار (شینگل ۳گرمی ژاکارد ≥۰٫۶۲، همان مقصد، >۵ دقیقه): **{len(near_pairs)}** جفت',
               f'- متن مشترک چند مقصد (عمدی/آینه — آماری): {multi_target}', '']
    for t, rs in list(exact_dups.items())[:6]:
        t0, t1 = th(min(r['ts'] for r in rs)), th(max(r['ts'] for r in rs))
        report.append(f'  - [{t0} و {t1}] «{t[:120]}…»')
        issues.append({'kind': 'duplicate-exact', 'ts': max(r['ts'] for r in rs), 'c': rs[0]['c'],
                       'x': t[:480], 'detail': f'{len(rs)} بار؛ {t0}→{t1}'})
    for a, b in near_pairs[:8]:
        report.append(f'  - [{th(a["ts"])} ~ {th(b["ts"])}] «{a["x"][:90]}…» ≈ «{b["x"][:90]}…»')
        issues.append({'kind': 'duplicate-near', 'ts': b['ts'], 'c': b['c'], 'x': b['x'][:480],
                       'detail': f'شبیه به {th(a["ts"])}: «{a["x"][:120]}…»'})
    report.append('')

    # ── ۲) کیفیت متن — همان پرچم‌های classify_text ──
    flag_counter = Counter()
    flagged_rows = []
    for r in rows:
        if not r['x']:
            continue
        fl = classify_text(r['x'], r['src'])
        if fl:
            flag_counter.update(fl)
            flagged_rows.append((r, fl))
    report += ['## ۲) کیفیت متن (mojibake/CJK/لاتین‌زیاد/بریدگی)',
               f'- پرچم‌ها: {dict(flag_counter) or "—"}', '']
    for r, fl in flagged_rows[:15]:
        report.append(f'  - [{th(r["ts"])}] {",".join(fl)} → «{r["x"][:110]}…»')
        issues.append({'kind': 'text-quality', 'ts': r['ts'], 'c': r['c'], 'x': r['x'][:480],
                       'detail': ','.join(fl)})
    report.append('')

    # ── ۳) شکست‌های تحویل ──
    fails = Counter()
    fail_by_method = Counter()
    for r in rows:
        if not r['ok']:
            fails[r['e'][:80] or '(بدون خطا)'] += 1
            fail_by_method[r['m']] += 1
    report += ['## ۳) شکست‌های تحویل', f'- به‌تفکیک خطا: {dict(fails) or "—"}',
               f'- به‌تفکیک متد: {dict(fail_by_method) or "—"}', '']
    for r in rows:
        if not r['ok']:
            issues.append({'kind': 'delivery-fail', 'ts': r['ts'], 'c': r['c'], 'm': r['m'],
                           'x': r['x'][:120], 'detail': (r['e'] or '(بدون خطا)')[:120]})
    per_hour_fail = Counter(datetime.fromtimestamp(r['ts'] / 1000, tz=TEHRAN).strftime('%m-%d %H') for r in rows if not r['ok'])
    report.append('- شکست به‌تفکیک ساعت (تهران): ' + ', '.join(f'{h}: {n}' for h, n in sorted(per_hour_fail.items())))
    report.append('')

    # ── ۴) حجم ارسال ساعتی ──
    hour_hist = Counter(datetime.fromtimestamp(r['ts'] / 1000, tz=TEHRAN).strftime('%H') for r in rows)
    report += ['## ۴) حجم ارسال به تفکیک ساعت (تهران)',
               '- ' + ', '.join(f'{h}: {n}' for h, n in sorted(hour_hist.items())), '']

    with open(os.path.join(AUDIT_DIR, 'issues.jsonl'), 'w', encoding='utf-8') as f:
        for i in issues:
            f.write(json.dumps(i, ensure_ascii=False) + '\n')
    with open(os.path.join(AUDIT_DIR, 'report.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(report) + '\n')
    print('\n'.join(report))


if __name__ == '__main__':
    main()
