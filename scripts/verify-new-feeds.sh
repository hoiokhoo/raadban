#!/bin/bash
# Verify candidate feeds: HTTP status, content-type, XML sanity, item count
feeds=$(cat <<'EOF'
ANA|https://www.ana.ir/fa/rss/allnews
IQNA-fa|https://iqna.ir/fa/rss/allnews
IQNA-en|https://iqna.ir/en/rss/allnews
Kayhan-fa|https://www.kayhan.ir/fa/rss/allnews
Mizan-fa|https://www.mizanonline.ir/fa/rss/allnews
Mizan-en|https://www.mizanonline.ir/en/rss/allnews
Mizan-fa2|https://www.mizanonline.ir/fa/rss
Alalam-ar|https://www.alalam.ir/rss
ParsToday-fa|https://parstoday.com/feed/
SANA-en|https://www.sana.sy/en/rss
SANA-ar|https://www.sana.sy/rss
Bultan-fa|https://www.bultannews.ir/fa/rss/allnews
SimaNews-fa|https://www.simanews.ir/fa/rss/allnews
Khorsheed-fa|https://www.khorsheednews.ir/fa/rss/allnews
IranPress-fa|https://www.iranpress.com/fa/rss/allnews
IranPress-en|https://www.iranpress.com/en/rss/allnews
HispanTV-fa|https://www.hispantv.com/fa/rss/allnews
EOF
)
while IFS='|' read -r name url; do
  [ -z "$name" ] && continue
  curl -sL --max-time 15 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125 Safari/537.36" -o /tmp/fv.tmp -w "%{http_code}|%{content_type}|%{size_download}" "$url" > /tmp/fv.meta 2>/dev/null
  meta=$(cat /tmp/fv.meta)
  items=$(grep -c '<item>' /tmp/fv.tmp 2>/dev/null)
  entries=$(grep -c '<entry>' /tmp/fv.tmp 2>/dev/null)
  rss=$(grep -c '<rss' /tmp/fv.tmp 2>/dev/null)
  atom=$(grep -c '<feed' /tmp/fv.tmp 2>/dev/null)
  first=$(head -c 200 /tmp/fv.tmp | tr '\n' ' ' | cut -c1-80)
  echo "$name|$meta|items=$items entries=$entries rss=$rss atom=$atom"
  echo "   ^ $first"
done <<< "$feeds"