#!/usr/bin/env python3
# Create PR on hoiokhoo/raadban from fork branch, using token from git config (never printed).
import configparser, json, re, sys, urllib.request

CFG = '/home/z/my-project/.git/config'
c = configparser.ConfigParser()
c.read(CFG)
token = ''
for sect in c.sections():
    if 'remote' in sect and 'fork' in sect:
        url = c.get(sect, 'url', fallback='')
        m = re.search(r'://([^:]+):([^@]+)@', url)
        if m:
            token = m.group(2)
if not token:
    print('NO_TOKEN_FOUND'); sys.exit(1)

title = 'منابع دست اول جدید (+۱۱) از خروجی بخش پژوهش — ۹۷→۱۰۸ منبع — ۲۸ دسامبر'
body = '''## خلاصه
افزودن **۱۱ منبع دست‌اولِ جدید** به `bot/sources.json` بر پایهٔ خروجی بخش پژوهش (گزارش ۲۷ دسامبر) — از ۹۷ به **۱۰۸ منبع**.

## منابع افزوده‌شده
**RSS مستقیم فارسی (۴):**
- خبرگزاری میزان — `mizanonline.ir/fa/rss/allnews`
- خبرگزاری آنا — `ana.ir/fa/rss/allnews`
- خبرگزاری بین‌المللی قرآن (ایکنا) — `iqna.ir/fa/rss/allnews`
- روزنامه کیهان — `kayhan.ir/fa/rss/allnews`

**پروکسی گوگل‌نیوز (۶):**
- WAFA (فلسطین) · SANA (سوریه) · Ukrinform (اوکراین) · SPA (عربستان) · KUNA (کویت) · Petra (اردن)

**تلگرام (۱):**
- WAM English (امارات)

## صحت‌سنجی
- هر ۱۱ فید **پیش از افزودن به‌صورت زنده آزموده شد** (۱۰۰ آیتم از هر فید؛ XML معتبر، تشخیص زبان و استخراج تصویر)
- چهار فید مستقیم فارسی مجدداً به‌صورت XML parse و تأیید شدند
- افزودن **فقط انتها-به-انتها**: هیچ مدخل موجود ویرایش یا حذف نشد؛ یکتایی identifier و نام بازبینی شد
- منطق با `scripts/add-firsthand-sources.py` اعمال و با اعتبارسنجی مجدد JSON بسته شد

## نکته
این PR مستقل از PR #۲ (بازنشر ویدیو) است و روی `4fc88d9` ساخته شده — با هر ترتیبی نسبت به آن قابل ادغام است.'''

req = urllib.request.Request(
    'https://api.github.com/repos/hoiokhoo/raadban/pulls',
    data=json.dumps({
        'title': title,
        'head': 'hoiokhoo12:firsthand-sources-dec28',
        'base': 'main',
        'body': body,
        'maintainer_can_modify': True,
    }).encode('utf-8'),
    headers={
        'Authorization': f'token {token}',
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'raadban-bot',
        'Content-Type': 'application/json',
    },
    method='POST',
)
try:
    with urllib.request.urlopen(req, timeout=30) as r:
        d = json.load(r)
        print('PR created:', d.get('number'), d.get('html_url'))
except urllib.error.HTTPError as e:
    print('HTTP', e.code)
    msg = e.read().decode('utf-8', 'replace')
    # redact token if ever present
    print(msg.replace(token, '***')[:500])
    sys.exit(2)
