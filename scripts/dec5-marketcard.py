#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dec 5 audit — market-card.ts: no-overlap six-column row layout."""
import sys

P = '/home/z/my-project/bot/market-card.ts'
src = open(P, encoding='utf-8').read()

# ── 1. geometry constants + estimation helpers ──
old = """/** عرض هر بلوک سه‌ستونی */
const BLOCK_W = Math.floor((W - PAD * 2 - BLOCK_GAP) / 2); // ۴۹۵"""
new = """/** عرض هر بلوک سه‌ستونی */
const BLOCK_W = Math.floor((W - PAD * 2 - BLOCK_GAP) / 2); // ۴۹۵

// ---------- جااندن متن در بودجهٔ ستون (ممیزی ۵ دسامبر — ریشهٔ «چاپ روی هم») ----------
// نقد ممیزی با سنجش واقعی رندر: فونت‌های درشتِ ۳ دسامبر (۲۸/۲۳/۱۸) روی بودجه‌های
// فونت‌ریزِ نسل قبل (۱۵۲/۱۹۶/۱۳۹px) نشستند: نامِ ۱۳نویسه‌ای = ۲۷۲px، «۲٫۶۱۵ میلیارد
// (+۱٫۲٪)» = ۲۶۲px، «اختلاف ۱٫۴۲۵ میلیارد (۱۱۹٫۷٪)» = ۲۲۶px — همه روی ستونِ بعدی
// می‌ریختند. راه‌حل: هر سلول فقط در بودجهٔ خودش (تخمین عرض + برش) و سلول‌های بلند
// «دوخطی» می‌شوند (ردیف ۹۴px دو خط را راحت می‌گیرد — ستون کارخانه از قبل دوخطی بود).

/** تخمین عرض رندر متن وزیرمتن — ~۰٫۷×اندازه به‌ازای هر نویسه (سنجش ممیزی: ۰٫۵-۰٫۷۵)
 *  + ۸٪ حاشیه. خالص تست‌پذیر. */
export function estTextWidthPx(s: string, fontSize: number): number {
  return Math.ceil((s || '').length * fontSize * 0.756);
}

/** تک‌خط در بودجه — برش در مرز واژه تا جای ممکن + «…». خالص تست‌پذیر. */
export function fitCellLine(s: string, budgetPx: number, fontSize: number): string {
  const t = (s || '').trim();
  if (!t || estTextWidthPx(t, fontSize) <= budgetPx) return t;
  const perChar = fontSize * 0.756;
  const maxChars = Math.max(4, Math.floor(budgetPx / perChar));
  const cut = t.slice(0, Math.max(4, maxChars - 1));
  const sp = cut.lastIndexOf(' ');
  return `${(sp > maxChars * 0.4 ? cut.slice(0, sp) : cut).trim()}…`;
}

/** دوخطیِ واژه‌شکسته در بودجه — نام کامل تا جای ممکن روی دو خط. خالص تست‌پذیر. */
export function fitCellTwoLines(s: string, budgetPx: number, fontSize: number): [string, string] {
  const t = (s || '').trim();
  if (!t) return ['', ''];
  if (estTextWidthPx(t, fontSize) <= budgetPx) return [t, ''];
  const maxChars = Math.max(4, Math.floor(budgetPx / (fontSize * 0.756)));
  const words = t.split(/\\s+/);
  const l1: string[] = [];
  let w = 0;
  for (const word of words) {
    const add = (l1.length ? 1 : 0) + word.length;
    if (l1.length > 0 && w + add > maxChars) break;
    l1.push(word);
    w += add;
  }
  if (l1.length === 0) l1.push(words[0]!);
  const rest = words.slice(l1.length).join(' ');
  return [
    fitCellLine(l1.join(' '), budgetPx, fontSize),
    rest ? fitCellLine(rest, budgetPx, fontSize) : '',
  ];
}"""
assert old in src, 'BLOCK_W anchor missing'
src = src.replace(old, new, 1)

# ── 2. blockAnchors: rebalanced budgets (8+150+150+187 = 495) ──
old = """/** لنگرهای افقی یک بلوک (راست→چپ): خودرو | بازار (۲۴ساعت) | کارخانه — خالص */
export function blockAnchors(blockRight: number): { nameR: number; mktR: number; offR: number; blockL: number } {
  const nameR = blockRight - 8; // لبهٔ راست ستون نام
  const mktR = nameR - 152; // لبهٔ راست ستون بازار (قیمت + پرانتز درصد)
  const offR = mktR - 196; // لبهٔ راست ستون کارخانه
  return { nameR, mktR, offR, blockL: blockRight - BLOCK_W };
}"""
new = """/** بودجه‌های ستون (px) — ممیزی ۵ دسامبر: سازگار با فونت‌های ۳ دسامبر و برشِ تطبیقی.
 *  نام دوخطی می‌شود (fitCellTwoLines)؛ بازار = قیمت + درصد دوخطی؛ کارخانه همان دوخطی. */
export const NAME_BUDGET_PX = 150;
export const MKT_BUDGET_PX = 150;
export const OFF_BUDGET_PX = BLOCK_W - 8 - NAME_BUDGET_PX - MKT_BUDGET_PX; // ۱۸۷

/** لنگرهای افقی یک بلوک (راست→چپ): خودرو | بازار (۲۴ساعت) | کارخانه — خالص */
export function blockAnchors(blockRight: number): {
  nameR: number; mktR: number; offR: number; blockL: number;
  nameBudget: number; mktBudget: number; offBudget: number;
} {
  const nameR = blockRight - 8; // لبهٔ راست ستون نام
  const mktR = nameR - NAME_BUDGET_PX; // لبهٔ راست ستون بازار (قیمت | درصد دوخطی)
  const offR = mktR - MKT_BUDGET_PX; // لبهٔ راست ستون کارخانه (قیمت | اختلاف دوخطی)
  return { nameR, mktR, offR, blockL: blockRight - BLOCK_W, nameBudget: NAME_BUDGET_PX, mktBudget: MKT_BUDGET_PX, offBudget: OFF_BUDGET_PX };
}"""
assert old in src, 'blockAnchors anchor missing'
src = src.replace(old, new, 1)

# ── 3. blockRowsSvg: two-line cells, every string fitted to its budget ──
old = """function blockRowsSvg(rows: MarketRow[], blockRight: number, yStart: number): string {
  const a = blockAnchors(blockRight);
  const out: string[] = [];
  rows.forEach((r, i) => {
    const ry = yStart + i * ROW_H;
    const bg = i % 2 === 0 ? '#102941' : '#0d2135';
    const cy = ry + 54; // خط تک‌متن نام/بازار — ۴۷→۵۴ با ردیف بلندتر ۹۴px (۳ دسامبر)
    const title = r.title.length > TITLE_MAX_CHARS ? `${r.title.slice(0, TITLE_MAX_CHARS - 1)}…` : r.title;
    // درصد ۲۴ساعته — داخل پرانتز کنار قیمت بازار (ادغام ستون چهارم — خواستهٔ ۲۴ نوامبر)؛
    // علامت +/− داخل پرانتز + رنگ سبز/قرمز جهت را می‌رساند (فلش برداری در این تنگا جا ندارد)
    const hasPct = r.pct !== null && Math.abs(r.pct as number) >= 0.05;
    const pctColor = !hasPct ? '#7fa8c6' : (r.pct as number) > 0 ? '#4ade80' : '#f87171';
    const pctInner = hasPct ? `${(r.pct as number) > 0 ? '+' : '−'}${faGroup(Math.abs(r.pct as number), 1)}٪` : '—';
    // اختلاف بازار از کارخانه — کهربایی (بازار گران‌تر) / سبز (ارزان‌تر)
    const gapColor = r.gapUp === null || r.gapUp ? '#fbbf24' : '#4ade80';
    out.push(`
  <rect x="${a.blockL}" y="${ry}" width="${BLOCK_W}" height="${ROW_H - 12}" rx="12" fill="${bg}"/>
  <text x="${a.nameR}" y="${cy}" font-size="28" font-weight="600" fill="#e8f1fa" text-anchor="end">${rtl(esc(title))}</text>
  <text x="${a.mktR}" y="${cy}" font-size="28" font-weight="700" fill="#ffffff" text-anchor="end">${'\\u202B'}${esc(r.value)} <tspan font-size="21" font-weight="400" fill="${pctColor}">(${pctInner})</tspan>${'\\u202C'}</text>
  ${r.official
    ? `<text x="${a.offR}" y="${ry + 36}" font-size="23" font-weight="600" fill="#9fc3e8" text-anchor="end">${rtl(esc(r.official))}</text>${r.gapAbs && r.gapPct && r.gapUp !== null ? `<text x="${a.offR}" y="${ry + 68}" font-size="18" fill="${gapColor}" text-anchor="end">${rtl(`اختلاف ${esc(r.gapAbs)} (${esc(r.gapPct)})`)}</text>` : ''}`
    : `<text x="${a.offR}" y="${cy}" font-size="28" fill="#7fa8c6" text-anchor="end">${rtl('—')}</text>`}`);
  });
  return out.join('\\n');
}"""
new = """function blockRowsSvg(rows: MarketRow[], blockRight: number, yStart: number): string {
  const a = blockAnchors(blockRight);
  const out: string[] = [];
  rows.forEach((r, i) => {
    const ry = yStart + i * ROW_H;
    const bg = i % 2 === 0 ? '#102941' : '#0d2135';
    // ── نام: دوخطیِ واژه‌شکسته در بودجهٔ نام — نام کامل تا جای ممکن (ممیزی ۵ دسامبر)
    const [nameL1, nameL2] = fitCellTwoLines(r.title, a.nameBudget - 6, 22);
    // ── بازار: قیمت (خط۱) + درصد ۲۴ساعته (خط۲، سبز/قرمز؛ ادغام ستون چهارم — ۲۴ نوامبر)
    const hasPct = r.pct !== null && Math.abs(r.pct as number) >= 0.05;
    const pctColor = !hasPct ? '#7fa8c6' : (r.pct as number) > 0 ? '#4ade80' : '#f87171';
    const pctInner = hasPct ? `(${(r.pct as number) > 0 ? '+' : '−'}${faGroup(Math.abs(r.pct as number), 1)}٪)` : '(—)';
    const valueL = fitCellLine(r.value, a.mktBudget - 6, 22);
    // ── کارخانه: قیمت (خط۱) + اختلاف (خط۲، کهربایی=بازار گران‌تر / سبز=ارزان‌تر)
    const gapColor = r.gapUp === null || r.gapUp ? '#fbbf24' : '#4ade80';
    const offL1 = r.official ? fitCellLine(r.official, a.offBudget - 6, 19) : null;
    const offL2 = r.official && r.gapAbs && r.gapPct && r.gapUp !== null
      ? fitCellLine(`اختلاف ${r.gapAbs} (${r.gapPct})`, a.offBudget - 6, 15)
      : null;
    out.push(`
  <rect x="${a.blockL}" y="${ry}" width="${BLOCK_W}" height="${ROW_H - 12}" rx="12" fill="${bg}"/>
  <text x="${a.nameR}" y="${ry + 38}" font-size="22" font-weight="600" fill="#e8f1fa" text-anchor="end">${rtl(esc(nameL1))}</text>
  ${nameL2 ? `<text x="${a.nameR}" y="${ry + 70}" font-size="22" font-weight="600" fill="#e8f1fa" text-anchor="end">${rtl(esc(nameL2))}</text>` : ''}
  <text x="${a.mktR}" y="${ry + 38}" font-size="22" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(valueL))}</text>
  <text x="${a.mktR}" y="${ry + 70}" font-size="18" font-weight="500" fill="${pctColor}" text-anchor="end">${rtl(esc(pctInner))}</text>
  ${offL1
    ? `<text x="${a.offR}" y="${ry + 36}" font-size="19" font-weight="600" fill="#9fc3e8" text-anchor="end">${rtl(esc(offL1))}</text>${offL2 ? `<text x="${a.offR}" y="${ry + 68}" font-size="15" fill="${gapColor}" text-anchor="end">${rtl(esc(offL2))}</text>` : ''}`
    : `<text x="${a.offR}" y="${ry + 54}" font-size="19" fill="#7fa8c6" text-anchor="end">${rtl('—')}</text>`}`);
  });
  return out.join('\\n');
}"""
assert old in src, 'blockRowsSvg anchor missing'
src = src.replace(old, new, 1)

# ── 4. column headers fitted + section line shortened (pre-existing overlap) ──
old = """  <text x="${a.nameR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('خودرو')}</text>
  <text x="${a.mktR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('بازار (۲۴ ساعت)')}</text>
  <text x="${a.offR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('کارخانه')}</text>`;"""
new = """  <text x="${a.nameR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('خودرو')}</text>
  <text x="${a.mktR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('بازار')}</text>
  <text x="${a.offR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('کارخانه')}</text>`;"""
assert old in src, 'colHdr anchor missing'
src = src.replace(old, new, 1)

old = """  <text x="${W - PAD - 20}" y="${secY + 34}" font-size="28" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('خودرو — بازار آزاد • مرتب از ارزان به گران')}</text>
  <text x="${PAD + 20}" y="${secY + 34}" font-size="22" fill="#9fc3e8" text-anchor="start">${rtl('ستون‌های راست: ارزان‌تر • چپ: گران‌تر')}</text>`;"""
new = """  <text x="${W - PAD - 20}" y="${secY + 34}" font-size="28" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('مرتب از ارزان به گران')}</text>
  <text x="${PAD + 20}" y="${secY + 34}" font-size="22" fill="#9fc3e8" text-anchor="start">${rtl('راست: ارزان‌تر • چپ: گران‌تر')}</text>`;"""
assert old in src, 'section anchor missing'
src = src.replace(old, new, 1)

# ── 5. drop the now-unused TITLE_MAX_CHARS ──
old = """/** بیشینهٔ نویسهٔ نام مدل در ستون باریک بلوک — ۱۶→۱۳ (۳ دسامبر): فونت درشت‌تر */
const TITLE_MAX_CHARS = 13;
"""
assert old in src, 'TITLE_MAX_CHARS anchor missing'
src = src.replace(old, '', 1)

open(P, 'w', encoding='utf-8').write(src)
print('OK: market-card no-overlap layout applied')
