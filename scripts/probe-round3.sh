#!/bin/bash
# Round 3: WAFA/ParsToday/SANA direct variants + Google News proxy feeds + WAM telegram
probe() {
  local name="$1" url="$2"
  curl -sL --max-time 15 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125 Safari/537.36" -o /tmp/fp3.tmp -w "%{http_code}|%{content_type}|%{size_download}" "$url" > /tmp/fp3.meta 2>/dev/null
  local meta=$(cat /tmp/fp3.meta)
  local items=$(grep -c '<item>' /tmp/fp3.tmp 2>/dev/null)
  local xmlstart=$(head -c 20 /tmp/fp3.tmp | tr -d '\n')
  echo "$name|$meta|items=$items|start=[$xmlstart]"
}

# WAFA direct variants
probe WAFA-rss "https://english.wafa.ps/rss"
probe WAFA-api "https://english.wafa.ps/api/rss"
probe WAFA-rss2 "https://english.wafa.ps/feed"
probe WAFA-pages "https://english.wafa.ps/Pages/Rss"
# ParsToday variants
probe ParsToday-fa-feed "https://parstoday.com/fa/feed"
probe ParsToday-fa-rss "https://parstoday.com/fa/rss"
probe ParsToday-en-feed "https://parstoday.com/en/feed"
# SANA clean variants
probe SANA-en-feed "https://sana.sy/en/feed"
probe SANA-feed "https://sana.sy/feed"
probe SANA-quest "https://www.sana.sy/?feed=rss2"
# WAM telegram channel web preview
probe WAM-tg "https://t.me/s/wamnews_en"
# Google News proxy feeds (repo pattern)
probe GNews-wam "https://news.google.com/rss/search?q=site:wam.ae+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-spa "https://news.google.com/rss/search?q=site:spa.gov.sa+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-kuna "https://news.google.com/rss/search?q=site:kuna.net.kw+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-petra "https://news.google.com/rss/search?q=site:petra.gov.jo+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-mena "https://news.google.com/rss/search?q=site:mena.org.eg+when:7d&hl=ar&gl=EG&ceid=EG:ar"
probe GNews-wafa "https://news.google.com/rss/search?q=site:english.wafa.ps+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-sana "https://news.google.com/rss/search?q=site:sana.sy+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-ukrinform "https://news.google.com/rss/search?q=site:ukrinform.net+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-pajhwok "https://news.google.com/rss/search?q=site:pajhwok.com+when:7d&hl=en-US&gl=US&ceid=US:en"
probe GNews-azertac "https://news.google.com/rss/search?q=site:azertac.az+when:7d&hl=en-US&gl=US&ceid=US:en"