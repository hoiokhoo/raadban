#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""وارسی نهایی همهٔ ۹۲ منبع — ۲۵ دسامبر (بخش ۳): هر فید با retry و تایم‌اوت بلند.
خروجی: ماتریس سلامت نهایی + گزارش منابعی که در دو تلاش هم جواب ندادند."""
import json, re, time
import concurrent.futures as cf
import requests

SOURCES_FILE = "/home/z/my-project/bot/sources.json"
OUT = "/home/z/my-project/scripts/dec25-feed-health-final.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5",
      "Accept-Language": "fa,en,ar,en-US;q=0.9"}

def is_feed(text):
    if not text: return False
    head = text[:1500]
    if not re.search(r"<(rss|feed|rdf:RDF|channel)[\s>]", head) and "<?xml" not in head[:200]:
        return False
    return bool(re.search(r"<item[\s>]", text) or re.search(r"<entry[\s>]", text))

def probe(src):
    name = src["name"]
    if src["platform"] == "telegram":
        try:
            r = requests.get(f"https://t.me/s/{src['identifier']}", headers=UA, timeout=15)
            return {"name": name, "platform": "telegram", "ok": r.status_code == 200, "items": -1, "status": r.status_code}
        except Exception as e:
            return {"name": name, "platform": "telegram", "ok": False, "items": 0, "err": str(e)[:80]}
    url = src["identifier"]
    for attempt in range(3):  # تا ۳ تلاش با فاصله
        try:
            r = requests.get(url, headers=UA, timeout=30, allow_redirects=True)
            t = r.text[:400000] if r.text else ""
            items = len(re.findall(r"<item[\s>]", t)) + len(re.findall(r"<entry[\s>]", t))
            ok = r.status_code == 200 and (items > 0 if is_feed(t) else False)
            if ok or attempt == 2:
                return {"name": name, "platform": src["platform"], "ok": ok, "items": items, "status": r.status_code, "url": url}
            time.sleep(1.5)
        except Exception as e:
            if attempt == 2:
                return {"name": name, "platform": src["platform"], "ok": False, "items": 0, "status": 0, "err": str(e)[:80], "url": url}
            time.sleep(2)

def main():
    with open(SOURCES_FILE, encoding="utf-8") as f:
        sources = json.load(f)
    print(f"وارسی نهایی {len(sources)} منبع…")
    results = []
    with cf.ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(probe, s): s for s in sources}
        done = 0
        for fut in cf.as_completed(futs):
            r = fut.result()
            results.append(r)
            done += 1
            flag = "OK " if r["ok"] else "!! "
            print(f"[{done:>2}/{len(sources)}] {flag}{r['name'][:40]:<42} items={r['items']:>3}")
    ok_count = sum(1 for r in results if r["ok"])
    failed = [r for r in results if not r["ok"]]
    print(f"\nسلامت: {ok_count}/{len(results)}")
    if failed:
        print("❌ ناموفق در ۳ تلاش:")
        for r in failed:
            print(f"  {r['name']:<42} status={r.get('status')} err={(r.get('err') or '')[:60]}")
    results.sort(key=lambda r: r["name"])
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"ok": ok_count, "total": len(results), "sources": results}, f, ensure_ascii=False, indent=1)
    print(f"ذخیره شد: {OUT}")

if __name__ == "__main__":
    main()
