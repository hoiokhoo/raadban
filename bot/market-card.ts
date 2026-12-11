/**
 * کارت تصویری گزارش بازار خودرو — بازطراحی ۲۴ نوامبر ۲۰۲۶ (خواستهٔ کاربر):
 * «بخش قیمت ماشینها خیلی دراز شد، اولا ستون چهارم رو با ستون دوم ادغام کن، یعنی اول
 *  قیمت بازار کنارش داخل پرانتز در صد تغییر نسبت به قیمت ۲۴ ساعت گذشته. دوما تعداد
 *  ستونها رو بکن ۶ تا در بخش ماشین، نصف بقیه ماشینها رو در همون سه ستون بعدی قرار
 *  بده که در نتیجه ارتفاع عکس کمتر بشه».
 *
 *  → کارت خودرو: فقط خودرو (طلا/ارز/تورم به کارت مجزای دارایی‌ها رفت — bot/assets-card.ts)؛
 *  → شش ستون = دو بلوکِ سه‌ستونی کنار هم: ستون‌های ۱-۳ (راست) نیمهٔ ارزان‌ترِ فهرستِ
 *    مرتب‌شده، ستون‌های ۴-۶ (چپ) نیمهٔ گران‌تر — ارتفاع عکس تقریباً نصف می‌شود؛
 *  → ستون «بازار» = قیمت بازار + درصد تغییر ۲۴ساعته داخل پرانتز (ادغام ستون چهارم)؛
 *  → ستون «کارخانه» = قیمت کارخانه/نمایندگی باما + خط ریز اختلاف با بازار (مبلغ و درصد).
 *
 * همان معماری پیشین: SVG راست‌به‌چپ با فونت وزیرمتن → PNG با sharp. شکست رندر → null و
 * فراخواننده پیام متنی کامل می‌فرستد — هیچ کارت نیمه‌ساختگی.
 *
 * خواستهٔ کاربر ۳ دسامبر ۲۰۲۶ (بستهٔ دوم): «کیفیت عکس قیمت ماشینها خیلی کمه زیادش کن» —
 * کیفیتِ ادراکی = متنِ درشت‌تر روی همان تراکم ۳×: همهٔ فونت‌های جدول ~۳۰٪ بزرگ‌تر شدند
 * (نام/بازار ۲۱→۲۸، کارخانه ۱۸→۲۳، اختلاف ۱۴→۱۸، سرستون ۲۰→۲۴)، ردیف بلندتر (۷۸→۹۴)
 * و سقف خودرو هر کارت ۴۰→۳۰ (۱۵ ردیف در هر بلوک) — کارت کوتاه‌تر + متن درشت‌تر =
 * خواناتر در هر زوم؛ رندر همچنان ۳× (۳۲۴۰px عرض) زیر سقف ابعاد بله.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { faDigits } from './daily';
import { SQUARE, squarePageHeight } from './square-fit';
import { type TripleDate } from './calendar';
import { renderDensityFor } from './render-scale';
import { compactNum, faGroup, officialDeltaOf, type Quote } from './market';
import { FONT_FA } from './card-font';

// ---------- فونت‌پیکربندی پروژه‌ای — پیش از نخستین رندر sharp ----------
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.FONTCONFIG_FILE) {
  try { mkdirSync(join(PROJECT_ROOT, '.fc-cache'), { recursive: true }); } catch { /* بی‌اهمیت */ }
  process.env.FONTCONFIG_FILE = join(PROJECT_ROOT, '.fontconfig.conf');
}

export interface MarketCardInput {
  date: TripleDate;
  /** برچسب اسلات — «گزارش روزانه (ساعت ۱۵)» | «گزارش فوری» */
  slotLabel: string;
  /** اقلام با درصد تغییر اعمال‌شده (applyDeltas) — کارت فقط خودروها را می‌کشد */
  quotes: Quote[];
  /** شمارهٔ صفحه در حالت چندصفحه‌ای مربعی (خواستهٔ ۱۱ دسامبر) — رندر سرصفحه */
  part?: { no: number; of: number };
  /** «+N مدل دیگر» واقعی کل فهرست — در حالت چندصفحه‌ای carTableBlocks فقط صفحه را می‌بیند */
  moreHint?: number;
}

export interface CardPng {
  png: Buffer;
  width: number;
  height: number;
}

// ---------- هندسهٔ کارت — جدول شش‌ستونی (دو بلوک سه‌ستونی) ----------

const W = 1080;
const HEADER_H = 150;
/** سطر عنوان ستون‌ها — «خودرو | بازار (۲۴ ساعت) | کارخانه» × دو بلوک */
const COLHDR_H = 58;
const SECTION_H = 54;
/** سطر خودرو — تک‌خط در نام/بازار؛ کارخانه دو خط (قیمت + اختلاف ریز)؛
 *  ۷۸→۹۴ (۳ دسامبر): فونت‌های درشت‌تر جا بگیرند — متن خواناتر = کیفیت ادراکی بالاتر */
const ROW_H = 94;
const PAD = 32;
/** فاصلهٔ میان دو بلوک سه‌ستونی */
const BLOCK_GAP = 26;
const FOOTER_H = 78;
/** سقف ردیف خودرو روی کارت — ۴۰→۳۰ (۳ دسامبر): کارت کوتاه‌تر = متن درشت‌تر و خواناتر؛
 *  مازاد همان‌جا «+N مدل دیگر» می‌شود و در گزارش متنی می‌آید */
const MAX_CARS = 30;
/** عرض هر بلوک سه‌ستونی */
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
  const words = t.split(/\s+/);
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
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

// ---------- ردیف خودرو — خالص و تست‌پذیر ----------

export interface MarketRow {
  title: string;
  /** قیمت بازار فشرده — «۲٫۶۱۵ میلیارد» (قالب‌بندی‌شده) */
  value: string;
  /** درصد تغییر نسبت به روز قبل — null یعنی «—» (بی‌داده) */
  pct: number | null;
  /** قیمت کارخانه/نمایندگی فشرده — null یعنی «—» */
  official: string | null;
  /** اختلاف بازار از کارخانه — مبلغ فشرده؛ null یعنی بی‌معنا */
  gapAbs: string | null;
  /** درصد همان اختلاف — «۱۱۹٫۹٪» */
  gapPct: string | null;
  /** جهت اختلاف: true = بازار بالاتر از کارخانه؛ null = بی‌معنا */
  gapUp: boolean | null;
}

/** قیمت رسمی یک قلم — کارخانه (خودرو، باما) یا دولتی؛ قالب فشردهٔ کارت */
export function officialCompactOf(q: Quote): string | null {
  const v = q.officialToman ?? q.factoryToman;
  if (v !== undefined && Number.isFinite(v) && v > 0) return compactNum(v, 'toman');
  return null;
}

/** ردیف خودرو از یک Quote — قالب‌بندی فشردهٔ کارت شش‌ستونی. خالص. */
export function carRowOf(q: Quote): MarketRow {
  const pct = typeof q.changePct === 'number' && Number.isFinite(q.changePct) ? q.changePct : null;
  const gap = officialDeltaOf(q);
  const gapMeaningful = gap !== null && Math.abs(gap.diff) >= 1;
  return {
    title: q.title,
    value: compactNum(q.value, 'toman'),
    pct,
    official: officialCompactOf(q),
    gapAbs: gapMeaningful ? compactNum(gap.diff, 'toman') : null,
    gapPct: gapMeaningful ? `${faGroup(Math.abs(gap.pct), 0)}٪` : null,
    gapUp: gapMeaningful ? gap.diff > 0 : null,
  };
}

/** دو بلوک سه‌ستونی خودرو — نیمهٔ ارزان‌تر (راست) و نیمهٔ گران‌تر (چپ).
 *  ورودی از پیش صعودی مرتب است (mergeCarQuotes — خواستهٔ ۲۳ نوامبر)؛ دوباره صعودی
 *  مرتب می‌کنیم تا هیچ وابستگی ترتیبی به فراخواننده نماند. خالص و تست‌پذیر. */
export function carTableBlocks(quotes: Quote[]): { right: MarketRow[]; left: MarketRow[]; more: number } {
  const cars = quotes
    .filter((q) => q.key.startsWith('car:'))
    .slice()
    .sort((a, b) => a.value - b.value);
  const shown = cars.slice(0, MAX_CARS).map(carRowOf);
  const half = Math.ceil(shown.length / 2);
  return { right: shown.slice(0, half), left: shown.slice(half), more: Math.max(0, cars.length - MAX_CARS) };
}

/** فلش برداری صعود/نزول — بدون فونت */
function arrowSvg(x: number, y: number, up: boolean, color: string): string {
  const d = up
    ? `M ${x + 2} ${y + 4} L ${x + 12} ${y + 4} L ${x + 7} ${y - 7} Z`
    : `M ${x + 2} ${y - 7} L ${x + 12} ${y - 7} L ${x + 7} ${y + 4} Z`;
  return `<path d="${d}" fill="${color}"/>`;
}

// ---------- ساخت SVG — خالص و تست‌پذیر (بدون sharp) ----------

/** بودجه‌های ستون (px) — ممیزی ۵ دسامبر: سازگار با فونت‌های ۳ دسامبر و برشِ تطبیقی.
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
}

function blockRowsSvg(rows: MarketRow[], blockRight: number, yStart: number, rowGap = 0): string {
  const a = blockAnchors(blockRight);
  const out: string[] = [];
  rows.forEach((r, i) => {
    const ry = yStart + i * (ROW_H + rowGap);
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
  return out.join('\n');
}

// ---------- صفحه‌بندی مربعی (خواستهٔ ۱۱ دسامبر: عکس داخل کادر پیش‌نمایش بی‌برص) ----------

/** سقف ردیف هر بلوک در کارت مربعی ۱۰۸۰ — ثابت‌ها همان است؛ فقط سقف جدید برای مربع */
export const MARKET_SQUARE_ROWS_PER_BLOCK = Math.max(2, Math.floor((SQUARE - (HEADER_H + COLHDR_H + SECTION_H + 18 + 48 + FOOTER_H)) / ROW_H));
/** سقف صفحات کارت خودرو — ۷×۲×۴ = ۵۶ ≥ سقف MAX_CARS */
export const MARKET_SQUARE_MAX_PAGES = 4;

/** خودروهای مرتب‌شدهٔ صعودی (کل) — مرتب‌سازی هم‌الگوی carTableBlocks. خالص. */
function sortedCarsOf(quotes: Quote[]): Quote[] {
  return (quotes || []).filter((q) => q.key.startsWith('car:')).slice().sort((a, b) => a.value - b.value);
}

/** صفحه‌بندی خودروها به صفحات مربعی «موزون» — ۳۰ خودرو → ۳ صفحهٔ ۱۰تایی (۵ ردیف در هر
 *  بلوک، هر صفحه ۱۰۸۰×۱۰۸۰) به‌جای یک کارت ۱۸۰۰پیکسلی که در کادر پیش‌نمایش بریده
 *  می‌شد؛ سهم هر صفحه یکسان تا هیچ صفحه‌ای خلوت نماند. خالص و تست‌پذیر. */
export function paginateCarsForSquare(quotes: Quote[], maxPages: number = MARKET_SQUARE_MAX_PAGES): Quote[][] {
  const shown = sortedCarsOf(quotes).slice(0, MAX_CARS);
  if (shown.length === 0) return [];
  const per = MARKET_SQUARE_ROWS_PER_BLOCK * 2;
  const pagesCount = Math.max(1, Math.min(maxPages, Math.ceil(shown.length / per)));
  const perBalanced = Math.ceil(shown.length / pagesCount);
  const pages: Quote[][] = [];
  for (let i = 0; i < shown.length; i += perBalanced) pages.push(shown.slice(i, i + perBalanced));
  return pages;
}

/** SVG کامل کارت خودرو — خالص و تست‌پذیر */
export function makeMarketCardSvg(input: MarketCardInput): string {
  const { date, slotLabel, quotes } = input;
  if (!quotes || quotes.length === 0) return '';
  const { right, left, more } = carTableBlocks(quotes);
  if (right.length === 0) return '';

  const rowsMax = Math.max(right.length, left.length);
  // «+N مدل دیگر» فقط روی صفحهٔ آخر — صفحه‌های میانی دنبالهٔ همان فهرست‌اند
  const moreShown = input.part && input.part.of > 1 && input.part.no < input.part.of ? 0 : (input.moreHint ?? more);
  const moreH = moreShown > 0 ? 48 : 0;
  // مربع ۱۰۸۰ (خواستهٔ ۱۱ دسامبر) — ردیف‌های کمتر با فاصلهٔ کشیده مربع را پر می‌کنند
  const H0 = HEADER_H + COLHDR_H + SECTION_H + rowsMax * ROW_H + 18 + moreH + FOOTER_H;
  const H = squarePageHeight(H0, SQUARE);
  const rowGap = H > H0 ? (H - H0) / (rowsMax + 1) : 0;
  const partLabel = input.part && input.part.of > 1 ? ` — بخش ${faDigits(String(input.part.no))} از ${faDigits(String(input.part.of))}` : '';

  // سربرگ — عنوان + تاریخ + اسلات
  const header = `
  <rect width="${W}" height="${HEADER_H}" fill="url(#hdr)"/>
  <text x="${W - PAD}" y="76" font-size="46" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('گزارش بازار خودرو — رصدبان')}</text>
  <text x="${W - PAD}" y="126" font-size="28" fill="#9fc3e8" text-anchor="end">${rtl(`${date.weekdayFa} ${date.shamsi} • ${date.miladi} • ${esc(slotLabel)}${partLabel}`)}</text>`;

  // سطر عنوان ستون‌های هر دو بلوک — «خودرو | بازار (۲۴ ساعت) | کارخانه»
  const rightA = blockAnchors(W - PAD);
  const leftA = blockAnchors(PAD + BLOCK_W);
  const colHdr = (a: { nameR: number; mktR: number; offR: number; blockL: number }) => `
  <rect x="${a.blockL}" y="${HEADER_H + 6}" width="${BLOCK_W}" height="${COLHDR_H - 12}" rx="12" fill="#123a5e"/>
  <text x="${a.nameR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('خودرو')}</text>
  <text x="${a.mktR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('بازار')}</text>
  <text x="${a.offR}" y="${HEADER_H + 40}" font-size="24" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl('کارخانه')}</text>`;

  // سربرگ بخش — سهمگون روی هر دو بلوک
  const secY = HEADER_H + COLHDR_H;
  const section = `
  <rect x="${PAD}" y="${secY}" width="${W - PAD * 2}" height="${SECTION_H - 14}" rx="12" fill="#164a75"/>
  <text x="${W - PAD - 20}" y="${secY + 34}" font-size="28" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('مرتب از ارزان به گران')}</text>
  <text x="${PAD + 20}" y="${secY + 34}" font-size="22" fill="#9fc3e8" text-anchor="start">${rtl('راست: ارزان‌تر • چپ: گران‌تر')}</text>`;

  const rowsStart = secY + SECTION_H;
  const bodySvg = blockRowsSvg(right, W - PAD, rowsStart, rowGap) + '\n' + blockRowsSvg(left, PAD + BLOCK_W, rowsStart, rowGap);

  const rowsEnd = rowsStart + rowsMax * (ROW_H + rowGap);
  const moreSvg =
    moreShown > 0
      ? `<text x="${W / 2}" y="${rowsEnd + 34}" font-size="24" fill="#9fc3e8" text-anchor="middle">${rtl(`+ ${faDigits(String(moreShown))} مدل دیگر در گزارش متنی`)}</text>`
      : '';

  const footerY = H - 30;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="22" fill="#6f93b4" text-anchor="end">${rtl('رصدبان • کارخانه/نمایندگی: باما')}</text>
  <text x="${PAD}" y="${footerY}" font-size="22" fill="#6f93b4" text-anchor="start">${rtl('درصد داخل پرانتز = تغییر نسبت به دیروز ساعت ۱۵')}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b2239"/><stop offset="1" stop-color="#164a75"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#0a1c30"/>
  ${header}
  ${colHdr(rightA)}
  ${colHdr(leftA)}
  ${section}
  ${bodySvg}
  ${moreSvg}
  ${footer}
</svg>`;
}

// ---------- رندر PNG ----------

/** رندر کارت به PNG (۲× در حد سقف ابعاد بله) — شکست هر مرحله → null */
export async function renderMarketCardPng(input: MarketCardInput): Promise<CardPng | null> {
  try {
    if (!input.quotes || input.quotes.length === 0) return null;
    const svg = makeMarketCardSvg(input);
    if (!svg) return null;
    const dims = svg.match(/width="(\d+)" height="(\d+)"/);
    const density = dims ? renderDensityFor(Number(dims[1]), Number(dims[2])) : 72;
    const sharp = (await import('sharp')).default;
    const png = await sharp(Buffer.from(svg), { density }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

// کپشن زیر عکس بازار حذف شد — خواستهٔ کاربر ۲۰ نوامبر ۲۰۲۶ («زیر عکس به شکل
// متنی میاد حذف کن») — کارت جدول کامل قیمت‌ها را دارد؛ عکس بدون کپشن ارسال می‌شود.

/** همهٔ خودروها در چند کارت مربعی پیاپی (خواستهٔ ۱۱ دسامبر) — موزون؛ «+N مدل دیگر»
 *  واقعی روی صفحهٔ آخر. خروجی خالی → فراخواننده به گزارش متنی برمی‌گردد. */
export async function renderMarketCardPages(input: MarketCardInput, opts: { maxPages?: number } = {}): Promise<CardPng[]> {
  const maxPages = opts.maxPages ?? MARKET_SQUARE_MAX_PAGES;
  const pages = paginateCarsForSquare(input.quotes || [], maxPages);
  const totalCars = sortedCarsOf(input.quotes || []).length;
  const of = pages.length;
  const out: CardPng[] = [];
  for (let i = 0; i < of; i++) {
    const card = await renderMarketCardPng({
      ...input,
      quotes: pages[i]!,
      part: of > 1 ? { no: i + 1, of } : undefined,
      moreHint: Math.max(0, totalCars - Math.min(MAX_CARS, totalCars)),
    });
    if (card) out.push(card);
  }
  return out;
}
