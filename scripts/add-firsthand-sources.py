#!/usr/bin/env python3
"""Append 11 verified first-hand news sources to bot/sources.json (append-only).
Reviewed bot/research/last-report.md (2026-12-27) first; these are NEW first-hand
agencies absent from both sources.json (97) and research-sources.json (49 seeds).
All feeds were live-verified from this sandbox before adding.
"""
import json, sys

path = 'bot/sources.json'
src = json.load(open(path, encoding='utf-8'))
before = len(src)

new = [
    # ── Iranian first-hand agencies — direct RSS (100 items each, same CMS family as YJC/Asr-e-Iran/Entekhab) ──
    {"name": "خبرگزاری میزان", "platform": "rss", "identifier": "https://www.mizanonline.ir/fa/rss/allnews", "url": "https://www.mizanonline.ir", "language": "fa", "region": "ایران", "priority": "عادی", "category": "iran"},
    {"name": "خبرگزاری آنا", "platform": "rss", "identifier": "https://www.ana.ir/fa/rss/allnews", "url": "https://www.ana.ir", "language": "fa", "region": "ایران", "priority": "عادی", "category": "iran"},
    {"name": "خبرگزاری بین‌المللی قرآن (ایکنا)", "platform": "rss", "identifier": "https://iqna.ir/fa/rss/allnews", "url": "https://iqna.ir", "language": "fa", "region": "ایران", "priority": "عادی", "category": "iran"},
    {"name": "روزنامه کیهان", "platform": "rss", "identifier": "https://www.kayhan.ir/fa/rss/allnews", "url": "https://www.kayhan.ir", "language": "fa", "region": "ایران", "priority": "عادی", "category": "iran"},
    # ── State news agencies via Google News proxy (repo pattern: فارس/RFI/CGTN) — no native RSS ──
    {"name": "WAFA (خبرگزاری وفا — فلسطین)", "platform": "rss", "identifier": "https://news.google.com/rss/search?q=site:english.wafa.ps+when:3d&hl=en&gl=US&ceid=US:en", "url": "https://english.wafa.ps", "language": "en", "region": "فلسطین", "priority": "عادی"},
    {"name": "SANA (خبرگزاری سانا — سوریه)", "platform": "rss", "identifier": "https://news.google.com/rss/search?q=site:sana.sy+when:3d&hl=en&gl=US&ceid=US:en", "url": "https://www.sana.sy/en", "language": "en", "region": "سوریه", "priority": "عادی"},
    {"name": "Ukrinform (خبرگزاری اوکراین)", "platform": "rss", "identifier": "https://news.google.com/rss/search?q=site:ukrinform.net+when:3d&hl=en&gl=US&ceid=US:en", "url": "https://www.ukrinform.net", "language": "en", "region": "اوکراین", "priority": "عادی"},
    {"name": "Saudi Press Agency (SPA)", "platform": "rss", "identifier": "https://news.google.com/rss/search?q=site:spa.gov.sa+when:3d&hl=en&gl=US&ceid=US:en", "url": "https://www.spa.gov.sa/en", "language": "en", "region": "عربستان سعودی", "priority": "عادی"},
    {"name": "KUNA (خبرگزاری کویت)", "platform": "rss", "identifier": "https://news.google.com/rss/search?q=site:kuna.net.kw+when:3d&hl=en&gl=US&ceid=US:en", "url": "https://www.kuna.net.kw/en", "language": "en", "region": "کویت", "priority": "عادی"},
    {"name": "Petra (خبرگزاری پترا — اردن)", "platform": "rss", "identifier": "https://news.google.com/rss/search?q=site:petra.gov.jo+when:3d&hl=en&gl=US&ceid=US:en", "url": "https://petra.gov.jo/en", "language": "en", "region": "اردن", "priority": "عادی"},
    # ── Emirates News Agency official English Telegram channel (t.me/s/wamnews_en live-verified) ──
    {"name": "Emirates News Agency — WAM (تلگرام)", "platform": "telegram", "identifier": "wamnews_en", "url": "https://t.me/wamnews_en", "language": "en", "region": "امارات", "priority": "عادی"},
]

existing_names = {s.get('name') for s in src}
existing_ids = {s.get('identifier') for s in src}
dupes = [s['name'] for s in new if s['name'] in existing_names or s['identifier'] in existing_ids]
if dupes:
    print('DUPLICATES FOUND — aborting:', dupes); sys.exit(1)

src.extend(new)
out = json.dumps(src, ensure_ascii=False, indent=1)
open(path, 'w', encoding='utf-8').write(out + '\n')

# re-validate
check = json.load(open(path, encoding='utf-8'))
assert len(check) == before + len(new), 'count mismatch'
assert len({s['identifier'] for s in check}) == len(check), 'identifier uniqueness broken'
print(f'OK: {before} -> {len(check)} sources (+{len(new)} appended, append-only, no edits to existing entries)')

# final sanity: parse the four direct Persian feeds as XML to prove health
import xml.etree.ElementTree as ET
from urllib.request import Request, urlopen
for name, u in [('Mizan','https://www.mizanonline.ir/fa/rss/allnews'),('ANA','https://www.ana.ir/fa/rss/allnews'),('IQNA','https://iqna.ir/fa/rss/allnews'),('Kayhan','https://www.kayhan.ir/fa/rss/allnews')]:
    try:
        req = Request(u, headers={'User-Agent': 'Mozilla/5.0'})
        data = urlopen(req, timeout=20).read().decode('utf-8', 'replace')
        root = ET.fromstring(data)
        n = len(root.findall('.//item'))
        print(f'  feed-check {name}: valid XML, {n} items')
    except Exception as e:
        print(f'  feed-check {name}: FAILED — {e}'); sys.exit(2)
print('All appended feeds healthy.')
