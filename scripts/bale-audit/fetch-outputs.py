#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""دریافت «تمامی خروجی‌های ارسالی ربات به بله» — خواستهٔ ۲۶ دسامبر ۲۰۲۶:
«فردا تمامی خروجی های ارسللی ربات به بله رو خودت هم بگیر و ایرادات از قبیل تکراری،
ترجمه نامفهوم، خبر اشتباه و ... رو بررسی کن».

منابع (به ترتیب اولویت):
  ۱) bot/send-audit.jsonl روی شاخهٔ bot-state — از ارتقای ۲۶ دسامبر به بعد: هر
     فراخوانی send* بله (زمان/متد/مقصد/نتیجه/متن≤۴۸۰نویسه).
  ۲) پشتیبان برای پیش از ارتقا: bot/state.json همان شاخه — sentMsgTexts و
     sentTitleTexts (متن‌های ۱۶۰نویسه‌ای + timestamp).
  ۳) سلامت زیرساخت: فهرست اجراهای workflow در بازه (نتیجه/مدت) — فقط برای گزارش.

خروجی:
  data/outputs.jsonl   — رکوردهای نرمال‌شده: {ts, src, m, c, ok, x, e}
  data/runs.json       — اجراهای بازه
  data/meta.json       — پنجره/آمار جمع‌بندی

استفاده: python3 fetch-outputs.py [--hours 24] [--repo hoiokhoo/raadban]
توکن گیت‌هاب از remote «origin» همین ریپو خوانده می‌شود (هرگز چاپ نمی‌شود).
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request
import urllib.error
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')
UA = {'User-Agent': 'raadban-audit'}


def github_token() -> str:
    """توکن از remote origin (https://user:token@github.com/...) — بدون چاپ."""
    try:
        url = subprocess.run(['git', 'remote', 'get-url', 'origin'],
                             capture_output=True, text=True, check=True).stdout.strip()
        m = re.search(r'https://([^:]+):([^@]+)@', url)
        if m:
            return m.group(2)
    except Exception:
        pass
    tok = os.environ.get('GITHUB_TOKEN') or os.environ.get('GH_TOKEN')
    if tok:
        return tok
    raise SystemExit('توکن گیت‌هاب یافت نشد (remote origin یا GITHUB_TOKEN)')


def api(token: str, url: str, accept='application/vnd.github+json', timeout=30):
    req = urllib.request.Request(url, headers={**UA, 'Authorization': f'Bearer {token}', 'Accept': accept})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def api_json(token: str, url: str):
    return json.loads(api(token, url))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--hours', type=float, default=24.0, help='پنجرهٔ بازبینی (ساعت)')
    ap.add_argument('--repo', default='hoiokhoo/raadban')
    ap.add_argument('--branch', default='bot-state')
    args = ap.parse_args()

    os.makedirs(DATA, exist_ok=True)
    token = github_token()
    now = datetime.now(timezone.utc)
    since_ms = int((now - timedelta(hours=args.hours)).timestamp() * 1000)
    base = f'https://api.github.com/repos/{args.repo}'

    out_path = os.path.join(DATA, 'outputs.jsonl')
    n_audit = n_fallback = 0
    audit_available = False

    # ── ۱) فایل ممیزی ارسال‌ها از شاخهٔ bot-state ──
    try:
        raw = api(token, f'{base}/contents/bot/send-audit.jsonl?ref={args.branch}',
                  accept='application/vnd.github.raw')
        with open(out_path, 'w', encoding='utf-8') as f:
            for line in raw.decode('utf-8', 'replace').splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    e = json.loads(line)
                    if not isinstance(e.get('t'), (int, float)):
                        continue
                    if e['t'] >= since_ms:
                        f.write(json.dumps({'ts': int(e['t']), 'src': 'send-audit',
                                            'm': e.get('m', ''), 'c': str(e.get('c', '')),
                                            'ok': bool(e.get('ok')), 'x': e.get('x', ''),
                                            'e': e.get('e', '')}, ensure_ascii=False) + '\n')
                        n_audit += 1
                except json.JSONDecodeError:
                    continue
        audit_available = True
    except urllib.error.HTTPError as ex:
        if ex.code not in (404,):
            print(f'هشدار: دریافت send-audit.jsonl → HTTP {ex.code}', file=sys.stderr)
    except Exception as ex:
        print(f'هشدار: دریافت send-audit.jsonl ناموفق: {ex}', file=sys.stderr)

    # ── ۲) پشتیبان: متن‌های state.json (پیش از ارتقا) ──
    if not audit_available:
        try:
            raw = api(token, f'{base}/contents/bot/state.json?ref={args.branch}',
                      accept='application/vnd.github.raw')
            st = json.loads(raw.decode('utf-8', 'replace'))
            with open(out_path, 'w', encoding='utf-8') as f:
                for field, src in (('sentMsgTexts', 'state-msg'), ('sentTitleTexts', 'state-title')):
                    for text, ts in (st.get(field) or {}).items():
                        if isinstance(ts, (int, float)) and ts >= since_ms:
                            f.write(json.dumps({'ts': int(ts), 'src': src, 'm': 'sendMessage',
                                                'c': '(state)', 'ok': True, 'x': text,
                                                'e': ''}, ensure_ascii=False) + '\n')
                            n_fallback += 1
        except Exception as ex:
            print(f'هشدار: دریافت state.json ناموفق: {ex}', file=sys.stderr)

    # ── ۳) سلامت زیرساخت: اجراهای بازه ──
    runs = []
    try:
        since_iso = (now - timedelta(hours=args.hours)).strftime('%Y-%m-%dT%H:%M:%SZ')
        j = api_json(token, f'{base}/actions/runs?per_page=100&created=%3E{since_iso}')
        for r in j.get('workflow_runs', [])[:100]:
            runs.append({'id': r['id'], 'status': r['status'], 'conclusion': r['conclusion'],
                         'created_at': r['created_at'], 'run_started_at': r.get('run_started_at'),
                         'updated_at': r['updated_at'], 'event': r['event']})
    except Exception as ex:
        print(f'هشدار: فهرست اجراها ناموفق: {ex}', file=sys.stderr)

    with open(os.path.join(DATA, 'runs.json'), 'w', encoding='utf-8') as f:
        json.dump(runs, f, ensure_ascii=False, indent=1)

    meta = {'window_hours': args.hours, 'since_ms': since_ms, 'fetched_at': now.isoformat(),
            'audit_file_available': audit_available, 'records_from_send_audit': n_audit,
            'records_from_state_fallback': n_fallback, 'workflow_runs_in_window': len(runs)}
    with open(os.path.join(DATA, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f'✅ {n_audit + n_fallback} رکورد خروجی در {out_path}')


if __name__ == '__main__':
    main()
