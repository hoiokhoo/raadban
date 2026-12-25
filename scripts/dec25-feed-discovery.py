#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""کشف فید «تمامی» منابع خبری از مسیرهای مختلف — ۲۵ دسامبر ۲۰۲۶
مسیرها: (۱) فید فعلی (۲) autodiscovery از HTML صفحهٔ اصلی (۳) مسیرهای رایج فید
(۴) پروکسی گوگل‌نیوز site: (۵) آینهٔ تلگرام. خروجی: ماتریس کامل آزمون + انتخاب بهترین فید.
"""
import json, re, sys, time
import concurrent.futures as cf
from urllib.parse import urljoin, urlparse
import requests

SOURCES_FILE = "/home/z/my-project/bot/sources.json"
OUT_MATRIX = "/home/z/my-project/scripts/dec25-feed-matrix.json"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
HEADERS = {"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5", "Accept-Language": "fa,en,ar,en-US;q=0.9"}

LANG_MAP = {"fa": ("fa", "IR", "IR:fa"), "ar": ("ar", "SA", "SA:ar"), "he": ("he", "IL", "IL:he"), "ru": ("ru", "RU", "RU:ru"), "de": ("de", "DE", "DE:de"), "fr": ("fr", "FR", "FR:fr"), "nl": ("nl", "NL", "NL:nl"), "it": ("it", "IT", "IT:it"), "en": ("en", "US", "US:en"), "tr": ("tr", "TR", "TR:tr"), "ur": ("ur", "PK", "PK:ur")}

# فیدهای شناخته‌شدهٔ مطمئن (از research-sources و آزمون‌های قبلی) — اولویت بالای guess
MANUAL_HINTS = {
    "nbcnews.com": ["https://feeds.nbcnews.com/nbcnews/public/news"],
    "gulfnews.com": ["https://gulfnews.com/rss", "https://gulfnews.com/feed/rss"],
    "militarytimes.com": ["https://www.militarytimes.com/feeds/", "https://militarytimes.com/arc/outboundfeeds/rss/?service=print"],
    "arabnews.com": ["https://www.arabnews.com/rss", "https://www.arabnews.com/feeds/rss/all"],
    "cbn.com": ["https://www.cbn.com/cbn/news/rss", "https://www1.cbn.com/cbn_news_rss"],
    "aljazeera.net": ["https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b1f0-c3e0a0a1e579"],
}

GUESS_PATHS = ["/rss", "/rss.xml", "/feed", "/feed.xml", "/atom.xml", "/feeds", "/index.xml", "/?feed=rss2", "/en/rss", "/fa/rss", "/en/feed", "/fa/feed", "/rss/news", "/feed/news", "/arc/outboundfeeds/rss/"]

def norm_domain(url):
    p = urlparse(url if "//" in url else "https://" + url)
    host = p.netloc or p.path
    return host.lower().lstrip("www.") if host else ""

def is_feed(text):
    if not text: return False
    head = text[:1500]
    if not re.search(r"<(rss|feed|rdf:RDF|channel)[\s>]", head) and "<?xml" not in head[:200]:
        return False
    return bool(re.search(r"<item[\s>]", text) or re.search(r"<entry[\s>]", text))

def count_items(text):
    return len(re.findall(r"<item[\s>]", text)) + len(re.findall(r"<entry[\s>]", text))

def fetch(url, timeout=12, limit=400_000, want="feed"):
    try:
        r = requests.get(url, headers=HEADERS, timeout=timeout, allow_redirects=True)
        body = r.text[:limit] if r.text else ""
        ok = r.status_code == 200 and (is_feed(body) if want == "feed" else True)
        return {"url": url, "status": r.status_code, "ok": ok, "items": count_items(body) if want == "feed" else 0, "final": r.url}
    except Exception as e:
        return {"url": url, "status": 0, "ok": False, "items": 0, "err": str(e)[:120]}

def autodiscover(homepage):
    """مسیر ۲ — <link rel=alternate type=application/rss+xml> از HTML"""
    try:
        r = requests.get(homepage, headers=HEADERS, timeout=12, allow_redirects=True)
        html = r.text[:500_000]
        found = []
        for m in re.finditer(r"<link[^>]+rel=[\"']alternate[\"'][^>]*>", html, re.I):
            tag = m.group(0)
            t = re.search(r"type=[\"'](application/(?:rss|atom)\+xml)[\"']", tag, re.I)
            h = re.search(r"href=[\"']([^\"']+)[\"']", tag)
            if t and h:
                found.append(urljoin(r.url, h.group(1)))
        return found[:4], r.status_code
    except Exception:
        return [], 0

def google_proxy(domain, lang):
    hl, gl, ceid = LANG_MAP.get(lang, ("en", "US", "US:en"))
    return f"https://news.google.com/rss/search?q=site:{domain}+when:7d&hl={hl}&gl={gl}&ceid={ceid}"

def probe_source(src):
    """همهٔ مسیرها برای یک منبع → بهترین فید"""
    name = src["name"]
    out = {"name": name, "region": src.get("region", ""), "platform": src.get("platform"), "tried": [], "choice": None, "method": None, "items": 0}
    if src.get("platform") == "telegram":
        ch = src["identifier"]
        t = fetch(f"https://t.me/s/{ch}", want="html")
        out["tried"].append({"path": "telegram-web", **t, "ok": t["status"] == 200})
        out["choice"], out["method"] = src["identifier"], "telegram"
        return out
    cur = src.get("identifier", "")
    domain = norm_domain(src.get("url") or cur)
    cur_is_google = "news.google.com" in cur
    # ۱) فید فعلی
    r_cur = fetch(cur)
    out["tried"].append({"path": "current", **r_cur})
    direct = []
    if r_cur["ok"] and not cur_is_google:
        direct.append((r_cur["items"], "current", cur, r_cur["final"]))
    # ۲) autodiscovery
    auto_list, hp_status = ([], 0)
    if src.get("url"):
        auto_list, hp_status = autodiscover(src["url"])
    for a in auto_list:
        if a == cur: continue
        ra = fetch(a)
        out["tried"].append({"path": "autodiscovery", **ra})
        if ra["ok"]:
            direct.append((ra["items"], "autodiscovery", a, ra["final"]))
    # ۳) مسیرهای رایج — فقط اگر هنوز فید مستقیم کافی نداریم (>=۳ آیتم)
    if max([d[0] for d in direct], default=0) < 3:
        cands = []
        if domain in MANUAL_HINTS: cands += MANUAL_HINTS[domain]
        for p in GUESS_PATHS:
            cands.append(f"https://{domain}{p}" if domain else None)
        for c in (c for c in cands if c and c not in cur):
            rg = fetch(c, timeout=10)
            out["tried"].append({"path": "guess", **rg})
            if rg["ok"]:
                direct.append((rg["items"], "guess", c, rg["final"]))
                if rg["items"] >= 3: break
    # انتخاب: مستقیم با بیشترین آیتم؛ بعد پروکسی گوگل؛ بعد حفظ فعلی
    if direct:
        direct.sort(key=lambda d: -d[0])
        items, method, url, final = direct[0]
        if url == cur: method = "current-verified"
        out.update(choice=url, method=method, items=items, final=final)
    else:
        gp = google_proxy(domain, src.get("language", "en"))
        rgp = fetch(gp)
        out["tried"].append({"path": "google-fallback", **rgp})
        if rgp["ok"]:
            out.update(choice=(cur if cur_is_google else gp), method=("google-current" if cur_is_google else "google-fallback"), items=rgp["items"])
        else:
            out.update(choice=cur, method="FAILED", items=0)
    return out

def main():
    with open(SOURCES_FILE, encoding="utf-8") as f:
        sources = json.load(f)
    print(f"منابع: {len(sources)} — شروع کاوش چندمسیری…", flush=True)
    results = []
    with cf.ThreadPoolExecutor(max_workers=12) as ex:
        futs = {ex.submit(probe_source, s): s for s in sources}
        done = 0
        for fut in cf.as_completed(futs):
            try:
                r = fut.result()
            except Exception as e:
                r = {"name": futs[fut]["name"], "error": str(e)[:150], "choice": futs[fut].get("identifier"), "method": "ERROR"}
            results.append(r)
            done += 1
            flag = "OK " if (r.get("method") or "").startswith(("current", "autodiscovery", "guess", "google-current")) else ("FB " if (r.get("method") or "").startswith("google-fallback") else "!! ")
            print(f"[{done:>2}/{len(sources)}] {flag}{r['name'][:38]:<38} → {r.get('method')} items={r.get('items', 0)}", flush=True)
    results.sort(key=lambda r: r["name"])
    with open(OUT_MATRIX, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=1)
    print(f"\nذخیره شد: {OUT_MATRIX}")

if __name__ == "__main__":
    main()
