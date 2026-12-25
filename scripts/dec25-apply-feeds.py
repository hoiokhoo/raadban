#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""اعمال فیدهای کشف‌شده به bot/sources.json — هر فید پیش از نوشتن یک‌بار دیگر وارسی می‌شود.
۲۵ دسامبر ۲۰۲۶ — خواسته: فیدهای تمامی منابع خبری از مسیرهای مختلف"""
import json, re, sys
import requests

SOURCES = "/home/z/my-project/bot/sources.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
      "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5"}

# name → (identifier جدید, url جدید یا None, timeout)
UPDATES = {
    "TRT Persian":                    ("https://www.trtfarsi.com/feed/rss.xml", "https://www.trtfarsi.com", 15),
    "Iran International":             ("https://iranintl.com/feed", None, 15),
    "Press TV":                       ("https://presstv.ir/rss.xml", None, 25),
    "اعتمادآنلاین":                    ("https://etemadonline.com/feed", None, 25),
    "Radio Zamaneh":                  ("https://radiozamaneh.com/feed.xml", None, 20),
    "Radio Farda":                    ("https://www.radiofarda.com/api/", None, 15),
    "انتخاب":                         ("https://www.entekhab.ir/fa/rss/allnews", None, 20),
    "باشگاه خبرنگاران جوان (YJC)":     ("https://www.yjc.ir/fa/rss/allnews", None, 25),
    "عصر ایران (Asr-e Iran)":         ("https://www.asriran.com/fa/rss/allnews", None, 25),
    "تجارت نیوز":                      ("https://tejaratnews.com/?feed=rss2", None, 25),
    "Sputnik":                        ("https://sputnikglobe.com/export/rss2/archive/index.xml", None, 15),
    "Alsumaria":                      ("https://alsumaria.tv/rss/news", None, 15),
    "Anadolu Agency":                 ("https://www.aa.com.tr/en/rss/", None, 15),
    "Israel National News":           ("https://www.israelnationalnews.com/Rss.aspx?act=.1", None, 15),
    "ورزش۳":                          ("https://www.varzesh3.ir/rss/all", "https://www.varzesh3.ir", 25),
    "MSNBC":                          ("https://news.google.com/rss/search?q=site:msnbc.com+OR+site:ms.now+when:7d&hl=en&gl=US&ceid=US:en", None, 15),
}

def verify(url, timeout):
    try:
        r = requests.get(url, headers=UA, timeout=timeout, allow_redirects=True)
        t = r.text[:300000]
        items = len(re.findall(r"<item[\s>]", t)) + len(re.findall(r"<entry[\s>]", t))
        m = re.search(r"<title>([^<]{0,60})", t)
        return r.status_code == 200 and items > 0, items, (m.group(1) if m else "")
    except Exception as e:
        return False, 0, str(e)[:60]

def main():
    with open(SOURCES, encoding="utf-8") as f:
        sources = json.load(f)
    print(f"منابع فعلی: {len(sources)}")
    applied, skipped = [], []
    for s in sources:
        if s["name"] in UPDATES:
            ident, new_url, tmo = UPDATES[s["name"]]
            ok, items, title = verify(ident, tmo)
            if ok:
                old = s["identifier"]
                s["identifier"] = ident
                if new_url: s["url"] = new_url
                applied.append((s["name"], old, ident, items, title))
            else:
                skipped.append((s["name"], ident, items, title))
    with open(SOURCES, "w", encoding="utf-8") as f:
        json.dump(sources, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"\n✅ اعمال شد ({len(applied)}):")
    for name, old, new, items, title in applied:
        print(f"  {name}  ({items} آیتم — «{title}»)")
        print(f"    قدیم: {old[:90]}")
        print(f"    جدید: {new}")
    if skipped:
        print(f"\n⚠️ رد شد (وارسی مجدد ناموفق — بدون تغییر): {len(skipped)}")
        for name, url, items, title in skipped:
            print(f"  {name}: {url} ({items}) {title}")
    # سلامت نهایی
    with open(SOURCES, encoding="utf-8") as f:
        final = json.load(f)
    print(f"\nJSON معتبر — تعداد منابع: {len(final)}")

if __name__ == "__main__":
    main()
