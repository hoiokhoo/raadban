#!/usr/bin/env python3
# اندازه‌گیری قد تصویر تحلیل جامع شبانه برای ۱۱ تحلیل ذخیره‌شده — ورودی تصمیم «چندصفحه‌ای»
import json, subprocess

state = json.load(open('/tmp/state-latest.json'))
na = state.get('nightlyAnalyses', [])
print(f"{len(na)} nightly analyses\n")
for a in na:
    text = a.get('text', '')
    dateKey = a.get('dateKey')
    open('/tmp/na-one.txt', 'w').write(text)
    out = subprocess.run(['bun', 'run', '/home/z/my-project/scripts/measure-one-nightly.ts'],
                         capture_output=True, text=True)
    print(f"{dateKey}  chars={len(text):5d}  provider={a.get('provider')}  {out.stdout.strip()} {out.stderr.strip()[:120]}")
