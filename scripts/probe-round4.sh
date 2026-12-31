#!/bin/bash
# Count actual items in Google News proxy feeds + check WAM telegram channel title
count_items() {
  local name="$1" url="$2"
  curl -sL --max-time 15 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125 Safari/537.36" -o /tmp/fp4.tmp "$url" 2>/dev/null
  local n=$(grep -o '<item>' /tmp/fp4.tmp 2>/dev/null | wc -l)
  local titles=$(grep -o '<title>[^<]*' /tmp/fp4.tmp 2>/dev/null | head -3 | sed 's/<title>//' | tr '\n' ' ; ')
  echo "$name items=$n | $titles"
}
count_items "wafa-en-3d" "https://news.google.com/rss/search?q=site:english.wafa.ps+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "sana-en-3d" "https://news.google.com/rss/search?q=site:sana.sy+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "ukrinform-3d" "https://news.google.com/rss/search?q=site:ukrinform.net+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "spa-3d" "https://news.google.com/rss/search?q=site:spa.gov.sa+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "kuna-3d" "https://news.google.com/rss/search?q=site:kuna.net.kw+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "petra-3d" "https://news.google.com/rss/search?q=site:petra.gov.jo+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "iranpress-3d" "https://news.google.com/rss/search?q=site:iranpress.com+when:3d&hl=en-US&gl=US&ceid=US:en"
count_items "bultan-3d" "https://news.google.com/rss/search?q=site:bultannews.ir+when:3d&hl=fa&gl=IR&ceid=IR:fa"
count_items "simanews-3d" "https://news.google.com/rss/search?q=site:simanews.ir+when:3d&hl=fa&gl=IR&ceid=IR:fa"
count_items "khanemellat-3d" "https://news.google.com/rss/search?q=site:khaneh-mellat.ir+when:3d&hl=fa&gl=IR&ceid=IR:fa"
echo "--- WAM telegram channel identity ---"
curl -sL --max-time 15 -A "Mozilla/5.0" "https://t.me/s/wamnews_en" 2>/dev/null | grep -oE '<meta property="og:(title|description|url)" content="[^"]*"' | head -5