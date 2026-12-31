#!/usr/bin/env python3
# Create PR on hoiokhoo/raadban from fork branch audit-fix-dec29, using token
# from git config (never printed). — ممیزی شبانهٔ ۲۸ دسامبر، ادامهٔ ۲۹ دسامبر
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

title = 'رفع ریشهٔ ممیزی شب ۲۸ دسامبر — ۱۰۵ شکست «message is too long» بله: نردبان کپشن + ترنسکد webp→JPEG + پوشش ممیزی'
body = '''## ریشه (شواهد ممیزی شبانهٔ ۲۸ و ۲۹ دسامبر)
اصلاحات ممیزی ۲۷ دسامبر (نردبان کپشن + ترنسکد) هرگز به `main` نرسید و باتِ دیپلوی‌شده بدون آن اجرا می‌شد:
- **۲۴ ساعت شب ۲۸ دسامبر: ۱۰۵ شکست `message is too long` در sendPhoto + ۲× UNSUPPORTED_FILE + ۱۰× failed-to-get-URL** (تحلیل ۸۰۲ رکورد send-audit؛ ۷۱۳ موفق / ۸۹ ناموفق).
- صبح ۲۹ دسامبر هم ادامه داشت: **۲۸ شکست تا ۱۳:۳۵ UTC** — تا این PR مرج نشود هر شب ~۳۰٪ عکس‌های خبری گم می‌شود.

## تغییرات (۳ فایل، +۲۱۹/−۱۲)
1. **نردبان کپشن ۶۴۰/۳۲۰/۱۲۰/بی‌کپشن** در `sendBalePhoto` + `sendBalePhotoLadder` + `sendBalePhotoBytes` — عکس هرگز به‌خاطر متن قربانی نمی‌شود؛ پلهٔ ۱۲۰ برای کپشن‌های میان‌قد (۱۲۱-۶۴۰) هم ساخته می‌شود (`continue` به‌جای `break` — شواهد شب ۲۸: کپشن‌های ۶۹-۴۷۵ نویسه هم too-long گرفتند).
2. **ترنسکد webp/avif/heif/heic→JPEG** در پلهٔ آپلود نردبان (رفع `UNSUPPORTED_FILE`).
3. **بستن شکاف مشاهده‌پذیری**: پلهٔ آپلود نردبان از fetch خام می‌رفت و از send-audit پنهان بود — حالا همهٔ تلاش‌ها (موفق/شکست/خطای دانلود) ثبت می‌شوند.
4. **ابزار ممیزی (`scripts/bale-audit/analyze.py`)**: اعلان‌های خودِ رصدبان («چرخهٔ پیاپی ناموفق») از کاندیدهای شبه‌تکرار حذف شدند — ۱۵/۱۵ جفت شب ۲۸ قالب‌دار و عمدی بودند، هیچ جفتِ واقعی (۰ عین‌تکرار).

## صحت‌سنجی
- `tests/dec29-audit-fixes.test.ts` — **۹ تست خالص با fetch استاب** (پله‌ها، رفتار غیر-too-long دست‌نخورده، بی‌کپشن نهایی).
- کل مجموعه: **۱۸۹۳ پاس / ۲۵ شکستِ DB-API از قبل موجود** (بدون این تغییرات هم شکست می‌خوردند — با stash و اجرای مجدد تأیید شد).
- ساخته‌شده مستقیم روی `main` فعلی (63ca553) — بدون وابستگی به PRهای باز.

## نسبت به PRهای باز
- این PR **نسخهٔ پالایش‌شدهٔ بخش «کپشن بله» PR #۱** است (PR #۱ بر پایهٔ کهنهٔ 3166086 است و ادغامش با ریبیز لازم دارد).
- مستقل از PR #۲ (ویدیو) و PR #۳ (منابع +۱۱).
- ادغام این PR فوری است؛ باتِ زنده همین الان دارد عکس گم می‌کند.'''

req = urllib.request.Request(
    'https://api.github.com/repos/hoiokhoo/raadban/pulls',
    data=json.dumps({
        'title': title,
        'head': 'hoiokhoo12:audit-fix-dec29',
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
    print(msg.replace(token, '***')[:500])
    sys.exit(2)
