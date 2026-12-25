#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""اعمال دو اصلاح نهایی فید — ۲۵ دسامبر (بخش ۲):
  RFI Persian      → پروکسی گوگل (فید مستقیم 403 Akamai)
  Euronews Persian → پروکسی گوگلِ فارسی‌محور site:parsi.euronews.com (مستقیم 406)
پیش از نوشتن، هر فید یک‌بار دیگر وارسی می‌شود."""
import json, re
import requests

SOURCES = "/home/z/my-project/bot/sources.json"
UA = {"User-Agent": "curl/8.0", "Accept": "application/rss+xml, application/xml, */*;q=0.5"}

UPDATES = {
    "RFI Persian": ("https://news.google.com/rss/search?q=site:rfi.fr+when:3d&hl=fa&gl=IR&ceid=IR:fa",
                    "فید مستقیم rfi.fr از دیتاسنتر 403 (Akamai) — مسیر جایگزین: پروکسی گوگل‌نیوز"),
    "Euronews Persian": ("https://news.google.com/rss/search?q=site:parsi.euronews.com+when:30d&hl=fa&gl=IR&ceid=IR:fa",
                         "فید مستقیم parsi.euronews.com 406 (مسدود) — پروکسی گوگل با فیلتر فارسیِ ۴۲/۴۶ عنوان فارسی"),
}

def verify(url):
    try:
        r = requests.get(url, headers=UA, timeout=20, allow_redirects=True)
        t = r.text[:300000]
        items = len(re.findall(r"<item[\s>]", t)) + len(re.findall(r"<entry[\s>]", t))
        titles = re.findall(r"<title>(?:<!\[CDATA\[)?([^<\]]{5,80})", t)
        fa = sum(1 for x in titles if re.search(r"[\u0600-\u06FF]", x))
        return r.status_code == 200 and items >= 3, items, fa
    except Exception as e:
        return False, 0, 0

def main():
    with open(SOURCES, encoding="utf-8") as f:
        sources = json.load(f)
    applied = []
    for s in sources:
        if s["name"] in UPDATES:
            ident, note = UPDATES[s["name"]]
            ok, items, fa = verify(ident)
            if ok:
                old = s["identifier"]
                s["identifier"] = ident
                applied.append((s["name"], old, ident, items, fa))
                print(f"✅ {s['name']}: {items} آیتم ({fa} عنوان فارسی)")
                print(f"   قدیم: {old[:80]}")
                print(f"   جدید: {ident[:95]}")
            else:
                print(f"⚠️ رد شد: {s['name']} — {note}")
    with open(SOURCES, "w", encoding="utf-8") as f:
        json.dump(sources, f, ensure_ascii=False, indent=1)
        f.write("\n")
    with open(SOURCES, encoding="utf-8") as f:
        final = json.load(f)
    print(f"\nJSON معتبر — {len(final)} منبع")

if __name__ == "__main__":
    main()
