#!/bin/bash
# شبیه‌سازی سه سناریوی گام «کامیت منابع/گزارش جدید به main» در research.yml
# سناریو ۱: گزارش تازه untracked → دروازه + add + commit + pull --rebase + push
# سناریو ۲: هیچ تغییری → دروازه باید «بدون تغییر» بگوید
# سناریو ۳: ریموت جلو رفته → ربیس باید کامیت را روی main تازه بیاورد
set -u
ROOT=/tmp/gitsim
rm -rf "$ROOT" && mkdir -p "$ROOT/repo/bot" "$ROOT/bare"
git init -q "$ROOT/bare" --bare -b main
git init -q "$ROOT/repo" -b main
cd "$ROOT/repo"
git config user.email t@t; git config user.name t
git remote add origin "$ROOT/bare"
echo '{"sources":[]}' > bot/sources.json
mkdir -p bot/research && echo v1 > bot/research/last-report.md
git add -A && git commit -qm init
git push -q origin main
echo "[$(git rev-parse --short HEAD)] راه‌اندازی: main ریموت ساخته شد ✓"

echo ""
echo "== سناریو ۱: گزارش تازه — دروازه باید بگذرد و کامیت/پوش انجام شود =="
echo v2 > bot/research/last-report.md
GATE=$(git status --porcelain -- bot/sources.json bot/research/)
if [ -z "$GATE" ]; then echo "✗ دروازه تغییر را ندید (باگ)"; exit 1; fi
echo "دروازه: تغییر دیده شد ✓ [$GATE]"
MSG="research: گزارش آزمایشی"
git add bot/sources.json
if [ -f bot/research/last-report.md ]; then git add bot/research/last-report.md; fi
if git diff --cached --quiet; then echo "✗ چیزی stage نشد"; exit 1; fi
git commit -qm "$MSG" && echo "کامیت لوکال شد ✓"
git pull --rebase -q origin main && echo "pull --rebase بدون تغییر ریموت: اوکی ✓"
git push -q origin main && echo "پوش موفق ✓"

echo ""
echo "== سناریو ۲: بدون تغییر — دروازه باید رد کند =="
GATE2=$(git status --porcelain -- bot/sources.json bot/research/)
if [ -n "$GATE2" ]; then echo "✗ دروازه به‌اشتباه گذشت"; exit 1; fi
echo "دروازه: «بدون تغییر» ✓ — exit 0 می‌دهد"

echo ""
echo "== سناریو ۳: ریموت جلو رفته — ربیس باید کار کند =="
cd "$ROOT"
git clone -q -b main bare other
cd other && git config user.email t@t && git config user.name t
echo x > README && git add -A && git commit -qm remote-change
git push -q origin main
cd "$ROOT/repo"
echo v3 > bot/research/last-report.md
git add bot/research/last-report.md
git commit -qm second
git pull --rebase -q origin main || { echo "✗ ربیس شکست خورد"; exit 1; }
git push -q origin main || { echo "✗ پوش شکست خورد"; exit 1; }
echo "ربیس روی main تازه + پوش موفق ✓"
echo ""
echo "همهٔ سناریوها سبز: $0"
