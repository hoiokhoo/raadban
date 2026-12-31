#!/bin/bash
# Extract RSS/Atom feed URLs from homepage <link rel="alternate"> tags
sites=$(cat <<'EOF'
Mizan|https://www.mizanonline.ir
ANA|https://www.ana.ir
IQNA|https://iqna.ir
Kayhan|https://www.kayhan.ir
Alalam|https://www.alalam.ir
SPA|https://www.spa.gov.sa/en
KUNA|https://www.kuna.net.kw/en
WAM|https://www.wam.ae/en
Petra|https://www.petra.gov.jo/en
MENA|https://www.mena.org.eg
Rudaw|https://www.rudaw.net/english
K24|https://www.kurdistan24.net/en
ParsToday-fa|https://parstoday.com/fa
ParsToday-en|https://parstoday.com/en
HispanTV|https://www.hispantv.com
IranPress|https://www.iranpress.com
IranPress-fa|https://www.iranpress.com/fa
Bultan|https://www.bultannews.ir
SimaNews|https://www.simanews.ir
KhanehMellat|https://khaneh-mellat.ir
Khorsheed|https://www.khorsheednews.ir
UNNews|https://news.un.org/en/
EOF
)
while IFS='|' read -r name url; do
  [ -z "$name" ] && continue
  html=$(curl -sL --max-time 15 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125 Safari/537.36" "$url" 2>/dev/null | head -c 300000)
  feeds=$(echo "$html" | grep -oE '<link[^>]*type="application/(rss|atom)+xml"[^>]*>' | grep -oE 'href="[^"]+"' | head -6 | tr '\n' ' ')
  if [ -z "$feeds" ]; then
    # try alternate attribute order
    feeds=$(echo "$html" | grep -oE '<link[^>]*rel="alternate"[^>]*>' | grep -oE 'href="[^"]+"' | head -6 | tr '\n' ' ')
  fi
  echo "$name => ${feeds:-NO-FEED-LINK}"
done <<< "$sites"