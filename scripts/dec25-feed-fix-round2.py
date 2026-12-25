#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ادامهٔ کشف فید — ۲۵ دسامبر (بخش ۲): وارسی مجدد ۹ منبع مشکل‌دار با تلاش مجدد و مسیرهای جایگزین.
مسیرها: (۱) فید فعلی با retry و تایم‌اوت بلند (۲) مسیرهای رایج (۳) autodiscovery
(۴) پروکسی گوگل‌نیوز با واریانت‌های مختلف (۵) آینه‌های شناخته‌شده."""
import json, re, time
import requests
from urllib.parse import urljoin, urlparse

SOURCES = "/home/z/my-project/bot/sources.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5",
      "Accept-Language": "fa,en,ar,en-US;q=0.9"}

# منابعی که در ماتریس قبلی FAILED یا ضعیف بودند
TARGETS = {
    "Al Masirah": {
        "current": "https://news.google.com/rss/search?q=site:almasirah.net+OR+site:masirahtv.net&hl=ar&gl=YE&ceid=YE:ar",
        "alts": [
            "https://news.google.com/rss/search?q=site:almasirah.net+when:30d&hl=ar&gl=YE&ceid=YE:ar",
            "https://news.google.com/rss/search?q=%22al+masirah%22+when:7d&hl=ar&gl=YE&ceid=YE:ar",
            "https://almasirah.net/feed", "https://masirahtv.net/feed", "https://masirahtv.net/rss.xml",
        ],
        "lang": "ar",
    },
    "Bloomberg": {
        "current": "https://news.google.com/rss/search?q=site:bloomberg.com+when:2d&hl=en&gl=US&ceid=US:en",
        "alts": [
            "https://news.google.com/rss/search?q=site:bloomberg.com+when:7d&hl=en&gl=US&ceid=US:en",
            "https://news.google.com/rss/search?q=bloomberg+markets+when:2d&hl=en&gl=US&ceid=US:en",
            "https://feeds.a.dj.com/rss/RSSMarketsMain.xml",
        ],
        "lang": "en",
    },
    "Euronews Persian": {
        "current": "https://parsi.euronews.com/rss",
        "alts": [
            "https://parsi.euronews.com/rss?format=feed",
            "https://www.euronews.com/rss?level=theme&name=parsi",
            "https://news.google.com/rss/search?q=site:euronews.com/parsi+when:7d&hl=fa&gl=IR&ceid=IR:fa",
        ],
        "lang": "fa",
    },
    "FAO News": {
        "current": "https://news.google.com/rss/search?q=site:fao.org+when:14d&hl=en&gl=US&ceid=US:en",
        "alts": [
            "https://news.google.com/rss/search?q=site:fao.org+when:60d&hl=en&gl=US&ceid=US:en",
            "https://news.google.com/rss/search?q=%22Food+and+Agriculture+Organization%22+when:14d&hl=en&gl=US&ceid=US:en",
            "https://www.fao.org/news/rss/en/xml/",
            "https://www.fao.org/newsroom/rss/en/",
        ],
        "lang": "en",
    },
    "MSNBC": {
        "current": "https://news.google.com/rss/search?q=site:msnbc.com+OR+site:ms.now+when:7d&hl=en&gl=US&ceid=US:en",
        "alts": [
            "https://feeds.nbcnews.com/nbcnews/public/news",
            "https://feeds.nbcnews.com/nbcnews/public/world",
            "https://news.google.com/rss/search?q=site:nbcnews.com+when:2d&hl=en&gl=US&ceid=US:en",
        ],
        "lang": "en",
    },
    "NOW14 Israel": {
        "current": "https://news.google.com/rss/search?q=site:now14.co.il&hl=he&gl=IL&ceid=IL:he",
        "alts": [
            "https://news.google.com/rss/search?q=site:now14.co.il+OR+%22NOW14%22&hl=he&gl=IL&ceid=IL:he",
            "https://news.google.com/rss/search?q=%22%D7%9B%D7%99%D7%9E14%22+when:7d&hl=he&gl=IL&ceid=IL:he",
            "https://now14.co.il/feed", "https://now14.co.il/rss",
        ],
        "lang": "he",
    },
    "RFI Persian": {
        "current": "https://www.rfi.fr/fa/rss",
        "alts": [
            "https://www.rfi.fr/fa/rss/201032",  # صفحهٔ اصلی فارسی
            "https://www.rfi.fr/fr/persan/rss",
            "https://news.google.com/rss/search?q=site:rfi.fr+when:3d&hl=fa&gl=IR&ceid=IR:fa",
        ],
        "lang": "fa",
    },
    "Washington Post": {
        "current": "https://news.google.com/rss/search?q=site:washingtonpost.com+when:3d&hl=en&gl=US&ceid=US:en",
        "alts": [
            "https://news.google.com/rss/search?q=site:washingtonpost.com+when:7d&hl=en&gl=US&ceid=US:en",
            "https://news.google.com/rss/search?q=%22washington+post%22+world+when:3d&hl=en&gl=US&ceid=US:en",
        ],
        "lang": "en",
    },
    "ورزش۳": {
        "current": "https://www.varzesh3.ir/rss/all",
        "alts": [
            "https://www.varzesh3.ir/rss",
            "https://varzesh3.com/rss/all",
            "https://news.google.com/rss/search?q=site:varzesh3.ir+when:3d&hl=fa&gl=IR&ceid=IR:fa",
        ],
        "lang": "fa",
    },
}

def is_feed(text):
    if not text: return False
    head = text[:1500]
    if not re.search(r"<(rss|feed|rdf:RDF|channel)[\s>]", head) and "<?xml" not in head[:200]:
        return False
    return bool(re.search(r"<item[\s>]", text) or re.search(r"<entry[\s>]", text))

def count_items(text):
    return len(re.findall(r"<item[\s>]", text)) + len(re.findall(r"<entry[\s>]", text))

def fetch(url, timeout=25, retries=2):
    for attempt in range(retries + 1):
        try:
            r = requests.get(url, headers=UA, timeout=timeout, allow_redirects=True)
            t = r.text[:400000] if r.text else ""
            items = count_items(t) if is_feed(t) else 0
            m = re.search(r"<title>([^<]{0,60})", t)
            return {"status": r.status_code, "ok": r.status_code == 200 and items > 0,
                    "items": items, "title": (m.group(1) if m and is_feed(t) else "")}
        except Exception as e:
            if attempt == retries:
                return {"status": 0, "ok": False, "items": 0, "title": f"ERR {str(e)[:70]}"}
            time.sleep(2)

def main():
    results = {}
    for name, cfg in TARGETS.items():
        print(f"\n■ {name}")
        print(f"  current: {cfg['current'][:95]}")
        cur = fetch(cfg["current"])
        print(f"  current → {'OK' if cur['ok'] else 'FAIL'} status={cur['status']} items={cur['items']} «{cur['title'][:40]}»")
        best = None
        if cur["ok"] and cur["items"] >= 3:
            best = ("current", cfg["current"], cur)
        else:
            for alt in cfg["alts"]:
                a = fetch(alt)
                mark = "OK " if a["ok"] else "FAIL"
                print(f"  alt {mark} items={a['items']:>2} status={a['status']:>3} «{a['title'][:38]}» {alt[:80]}")
                if a["ok"] and (best is None or a["items"] > best[2]["items"]):
                    best = ("alt", alt, a)
                if a["ok"] and a["items"] >= 5:
                    break
        results[name] = {"current_ok": cur["ok"], "current_items": cur["items"],
                         "best": (best[1] if best else None), "best_items": (best[2]["items"] if best else 0),
                         "method": (best[0] if best else None)}
    print("\n" + "="*70)
    print("خلاصه:")
    for name, r in results.items():
        status = "✅ فعلی سالم" if r["current_ok"] and r["current_items"] >= 3 else (
                f"🔄 به {r['method']}" if r["best"] else "❌ هیچ مسیری کار نکرد")
        print(f"  {name:<30} {status} items={r['best_items'] or r['current_items']}")
    with open("/home/z/my-project/scripts/dec25-feed-fix-round2.json", "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main()
