#!/bin/bash
# Probe candidate RSS feeds for new first-hand sources (HTTP status + content sniff)
# Each line: NAME|URL
cands=$(cat <<'EOF'
Mizan-fa|https://www.mizanonline.ir/fa/rss
Mizan-en|https://www.mizanonline.ir/en/rss
ANA-fa|https://www.ana.ir/fa/rss
IQNA-fa|https://iqna.ir/fa/rss
IQNA-en|https://iqna.ir/en/rss
Bultan-fa|https://bultannews.ir/fa/rss
Bultan-old|http://bultannews.ir/rss
SimaNews-fa|https://www.simanews.ir/fa/rss
Kayhan-fa|https://kayhan.ir/rss
Kayhan-fa2|https://www.kayhan.ir/fa/rss
KhanehMellat|https://khorsheednews.ir/fa/rss
IranPress-en|https://iranpress.com/rss
ParsToday-fa|https://parstoday.com/fa/rss
ParsToday-en|https://parstoday.com/en/rss
Alalam-ar|https://www.alalam.ir/rss
Wafa-en|https://english.wafa.ps/rss
Wafa-en2|https://www.wafa.ps/en/rss
SANA-en|https://www.sana.sy/en/rss
SANA-ar|https://www.sana.sy/rss
SABA-ar|https://sabanews.net/rss
SPA-en|https://www.spa.gov.sa/en/rss
KUNA-en|https://www.kuna.net.kw/en/rss
QNA-ar|https://www.qna.org.qa/rss
WAM-en|https://www.wam.ae/en/rss
Petra-en|https://www.petra.gov.jo/rss
MENA-ar|https://www.mena.org.eg/rss
INA-ar|https://www.ina-iraq.com/rss
Pajhwok-en|https://www.pajhwok.com/rss
Ukrinform-en|https://www.ukrinform.net/block-lastnews-rss
UNNews-en|https://news.un.org/feed/
IAEA-en|https://www.iaea.org/rss
Azertac-en|https://azertac.az/en/rss
Rudaw-en|https://www.rudaw.net/rss
K24-en|https://www.kurdistan24.net/rss
Tasnim-fa|https://www.tasnimnews.com/fa/rss
Tasnim-en|https://www.tasnimnews.com/en/rss
EOF
)
while IFS='|' read -r name url; do
  [ -z "$name" ] && continue
  out=$(curl -sL --max-time 12 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125 Safari/537.36" -o /tmp/feedprobe.tmp -w "%{http_code}|%{content_type}|%{size_download}" "$url" 2>/dev/null)
  head=$(head -c 60 /tmp/feedprobe.tmp 2>/dev/null | tr -d '\n' | cut -c1-40)
  echo "$name|$out|$head"
done <<< "$cands"