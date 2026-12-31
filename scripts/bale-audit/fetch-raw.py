#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""نرمال‌سازی رکوردهای ممیزیِ خام (دریافتی از raw.githubusercontent.com) به
schema ورودی analyze.py — دقیقاً همان تبدیلِ fetch-outputs.py بدون نیاز به
توکن/API (برای زمانی که REST API عمومی rate-limit شده).

ورودی:  data/raw/send-audit.jsonl   (رکورد {t,m,c,ok,x,e?})
خروجی:  data/outputs.jsonl  ({ts,src,m,c,ok,x,e})  + data/meta.json

استفاده: python3 fetch-raw.py [--hours 24] [--raw data/raw/send-audit.jsonl]
"""
import argparse
import json
import os
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--hours', type=float, default=24.0)
    ap.add_argument('--raw', default=os.path.join(DATA, 'raw', 'send-audit.jsonl'))
    args = ap.parse_args()

    now = datetime.now(timezone.utc)
    since_ms = int((now - timedelta(hours=args.hours)).timestamp() * 1000)

    n_all = n_win = n_skipped = 0
    min_t = max_t = None
    out_path = os.path.join(DATA, 'outputs.jsonl')
    with open(args.raw, encoding='utf-8') as fin, \
         open(out_path, 'w', encoding='utf-8') as fout:
        for line in fin:
            line = line.strip()
            if not line:
                continue
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                n_skipped += 1
                continue
            if not isinstance(e.get('t'), (int, float)):
                n_skipped += 1
                continue
            n_all += 1
            min_t = e['t'] if min_t is None else min(min_t, e['t'])
            max_t = e['t'] if max_t is None else max(max_t, e['t'])
            if e['t'] >= since_ms:
                fout.write(json.dumps({'ts': int(e['t']), 'src': 'send-audit',
                                       'm': e.get('m', ''), 'c': str(e.get('c', '')),
                                       'ok': bool(e.get('ok')), 'x': e.get('x', ''),
                                       'e': e.get('e', '')}, ensure_ascii=False) + '\n')
                n_win += 1

    # پنجرهٔ واقعی موجود در فایل برای شفافیت گزارش
    real_since_ms = int((now - timedelta(hours=args.hours)).timestamp() * 1000)
    meta = {'window_hours': args.hours,
            'window_since_ms': real_since_ms,
            'file_first_ms': min_t, 'file_last_ms': max_t,
            'records_in_file': n_all, 'records_in_window': n_win,
            'skipped_lines': n_skipped,
            'fetched_at': now.isoformat()}
    with open(os.path.join(DATA, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f'✅ {n_win} رکورد (از {n_all} کل فایل) در {out_path}')


if __name__ == '__main__':
    main()
