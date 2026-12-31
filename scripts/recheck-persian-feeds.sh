#!/bin/bash
# Re-verify the 4 Persian direct RSS feeds (one at a time, HTTP/1.1)
declare -A feeds=(
  [Mizan]="https://www.mizanonline.ir/fa/rss/allnews"
  [ANA]="https://www.ana.ir/fa/rss/allnews"
  [IQNA]="https://iqna.ir/fa/rss/allnews"
  [Kayhan]="https://www.kayhan.ir/fa/rss/allnews"
)
order=(Mizan ANA IQNA Kayhan)
for name in "${order[@]}"; do
  url="${feeds[$name]}"
  curl -s --http1.1 --max-time 45 -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36" \
    -o "/tmp/fc-${name}.xml" -w "http=%{http_code} size=%{size_download} t=%{time_total}s" "$url" > "/tmp/fc-${name}.meta" 2>/dev/null
  meta=$(cat "/tmp/fc-${name}.meta")
  items=$(grep -o '<item>' "/tmp/fc-${name}.xml" 2>/dev/null | wc -l)
  xmlok=$(python3 -c "import xml.etree.ElementTree as ET; ET.parse('/tmp/fc-${name}.xml')" 2>/dev/null && echo XML-OK || echo XML-BAD)
  title=$(grep -o '<title>[^<]*' "/tmp/fc-${name}.xml" 2>/dev/null | head -1 | sed 's/<title>//')
  echo "$name: $meta items=$items $xmlok title=$title"
  sleep 2
done
