#!/usr/bin/env bash
# کاوش محلی فیدهای نامزد بذر — فقط دامنه‌های دردسترس از سندباکس؛ بقیه روی رانر گیت‌هاب آزموده می‌شوند
UA="Mozilla/5.0 (compatible; raadban-research/1.0)"
probe() {
  local name="$1" url="$2"
  local code body
  code=$(curl -sL -o /tmp/seedfeed.out -w "%{http_code}" -m 10 -H "User-Agent: $UA" -H "Accept: application/rss+xml,application/xml,*/*" "$url" 2>/dev/null)
  if [ "$code" = "200" ]; then
    body=$(head -c 20000 /tmp/seedfeed.out | tr '\n' ' ')
    if echo "$body" | rg -qi "<item[\s>]|<entry[\s>]" && echo "$body" | rg -qi "<(rss|feed)[\s>]|<channel"; then
      echo "OK   $name -> $url"
      return
    fi
  fi
  echo "FAIL $name ($code) -> $url"
}
probe "tasnim"      "https://www.tasnimnews.com/fa/rss"
probe "tabnak"      "https://www.tabnak.ir/fa/rss"
probe "iribnews"    "https://www.iribnews.ir/fa/rss"
probe "jamaran"     "https://www.jamaran.ir/fa/rss"
probe "fararu"      "https://www.fararu.com/fa/rss"
probe "mizan"       "https://www.mizanonline.ir/fa/rss"
probe "nasim"       "https://www.nasimonline.ir/fa/rss"
probe "eghtesadnews" "https://www.eghtesadnews.com/fa/rss"
probe "bultannews"  "https://www.bultannews.com/fa/rss"
probe "hawzahnews"  "https://www.hawzahnews.com/fa/rss"
probe "khorasannews" "https://www.khorasannews.com/fa/rss"
probe "siasatrooz"  "https://www.siasatrooz.com/fa/rss"
probe "parsine"     "https://www.parsine.com/fa/rss"
probe "mardomsalari" "https://www.mardomsalari.com/fa/rss"
probe "tehrantimes" "https://www.tehrantimes.com/rss"
probe "tehrantimes2" "https://www.tehrantimes.com/rss.xml"
probe "ifp"         "https://www.ifpnews.com/feed"
probe "jpost1"      "https://www.jpost.com/rss/rssfeedsfrontpage"
probe "jpost2"      "https://www.jpost.com/RSS/RSSFeedsHeadlines.aspx"
probe "mee"         "https://www.middleeasteye.net/rss"
probe "lemonde"     "https://www.lemonde.fr/rss/une.xml"
probe "lefigaro"    "https://www.lefigaro.fr/rss/figaro_actualites.xml"
probe "euronews"    "https://www.euronews.com/rss"
probe "spiegel"     "https://www.spiegel.de/international/index.rss"
probe "welt"        "https://www.welt.de/feeds/section/welt.xml"
probe "cnbc"        "https://www.cnbc.com/id/100003114/device/rss/rss.html"
probe "cbsnews"     "https://www.cbsnews.com/latest/rss/main"
probe "abcnews"     "https://abcnews.go.com/abcnews/topstories"
probe "breitbart"   "https://www.breitbart.com/feed/"
probe "newsweek"    "https://www.newsweek.com/rss"
probe "ndtv"        "https://feeds.feedburner.com/ndtvnews-world-news"
probe "cbc"         "https://www.cbc.ca/webfeed/rss/rss-topstories"
probe "abcau"       "https://www.abc.net.au/news/feed/51120/rss.xml"
probe "alalam"      "https://www.alalam.ir/rss"
probe "koreaherald" "https://www.koreaherald.com/rss"
probe "straitstimes" "https://www.straitstimes.com/rss"
