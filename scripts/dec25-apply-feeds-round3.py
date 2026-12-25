#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""اعمال اصلاحات نهایی بخش ۳ — ۲۵ دسامبر: چهار منبعِ مسدود (403) به پروکسی گوگل‌نیوز.
Guardian World/Environment، France 24 English، ASHARQ AL-AWSAT English، Arab News —
فید مستقیم از دیتاسنتر 403 می‌دهد؛ پروکسی گوگل با ۱۰۰ آیتم کار می‌کند."""
import json, re
import requests

SOURCES = "/home/z/my-project/bot/sources.json"
UA = {"User-Agent": "curl/8.0", "Accept": "application/rss+xml, application/xml, */*;q=0.5"}

UPDATES = {
    "Guardian World": ("https://news.google.com/rss/search?q=site:theguardian.com+when:2d&hl=en&gl=US&ceid=US:en", None),
    "Guardian Environment": ("https://news.google.com/rss/search?q=site:theguardian.com+environment+when:3d&hl=en&gl=US&ceid=US:en", None),
    "France 24 English": ("https://news.google.com/rss/search?q=site:france24.com+when:2d&hl=en&gl=US&ceid=US:en", None),
    "ASHARQ AL-AWSAT English": ("https://news.google.com/rss/search?q=site:english.aawsat.com+when:3d&hl=en&gl=US&ceid=US:en", None),
    "Arab News": ("https://news.google.com/rss/search?q=site:arabnews.com+when:2d&hl=en&gl=US&ceid=US:en", None),
}

def verify(url):
    try:
        r = requests.get(url, headers=UA, timeout=20, allow_redirects=True)
        t = r.text[:300000]
        items = len(re.findall(r"<item[\s>]", t)) + len(re.findall(r"<entry[\s>]", t))
        return r.status_code == 200 and items >= 3, items
    except Exception:
        return False, 0

def main():
    with open(SOURCES, encoding="utf-8") as f:
        sources = json.load(f)
    for s in sources:
        if s["name"] in UPDATES:
            ident, new_url = UPDATES[s["name"]]
            ok, items = verify(ident)
            if ok:
                old = s["identifier"]
                s["identifier"] = ident
                if new_url: s["url"] = new_url
                print(f"✅ {s['name']}: {items} آیتم")
                print(f"   قدیم: {old[:85]}")
                print(f"   جدید: {ident[:95]}")
            else:
                print(f"⚠️ رد شد (وارسی ناموفق): {s['name']}")
    with open(SOURCES, "w", encoding="utf-8") as f:
        json.dump(sources, f, ensure_ascii=False, indent=1)
        f.write("\n")
    with open(SOURCES, encoding="utf-8") as f:
        print(f"\nJSON معتبر — {len(json.load(f))} منبع")

if __name__ == "__main__":
    main()
