/**
 * کارت تصویری بستهٔ خبری — خواستهٔ کاربر (۱۵ نوامبر ۲۰۲۶):
 * «کارت‌سازی بستهٔ خبری و گزارش بازار — همان زیرساخت امروزِ هواشناسی قابل استفادهٔ مجدد است».
 *
 * خواستهٔ کاربر (۱۹ نوامبر ۲۰۲۶):
 *  ۱) «فقط عکس حاوی اخبار باشه» — کپشن زیر عکس کامل حذف شد (کارت همهٔ اطلاعات را خودش دارد).
 *  ۲) «خبرها ترکیبی اند … میخوام هر دسته از اخبار از جنگ گرفته تا سیاست و علمی و ورزشی ،
 *     تو اون بازه دسته بندی بشن ، اولویت بندی بشن» — بنر دسته (bot/categories.ts) پیش از
 *     نخستین مورد هر دسته در کارت رندر می‌شود؛ ترتیب دسته‌ها اولویت سردبیری.
 *  ۳) توییت‌ها «فقط فارسی روان» — متن اصلی حذف؛ نام فارسی توییت‌کننده + ترجمهٔ کامل و
 *     روان (بدون خلاصه‌سازی، بدون سقف دومخطی) با ارتفاع ردیف متغیر.
 *
 * خواستهٔ کاربر (۲۰ نوامبر ۲۰۲۶ — دومی):
 *  «هنوز بعضی اخبار به شکل ناقص بعد از دوخط با سه نقطه پایان پیدا میکنند … میخوام کل
 *  کامل اون خبر در ۲ـ۳ خط خلاصه بشه با معنی کامل نه ناقص» — ردیف‌های خبر اکنون
 *  هم‌چون کارت توییت ارتفاع متغیر دارند: تا سه خط کامل رندر می‌شود و دیگر خبرِ
 *  سه‌خطی در خط دوم با «…» بریده نمی‌شود؛ «…» فقط سپر آخرِ متن‌های فراتر از سه خط است.
 *
 * خواستهٔ کاربر (۲۰ نوامبر ۲۰۲۶ — سوم): «پس زمینهٔ بستهٔ توییت‌های عادی سبز کم‌رنگ باشه،
 *  تویی‌ها و اخبار فوری قرمز کم‌رنگ» — کارت توییت‌ها به پالت سبز کم‌رنگ روشن رفت و
 *  کارت خبر فوری (renderBreakingCardPng) با پالت قرمز کم‌رنگ ساخته شد (گیف چراغ گردان
 *  هم‌زمان در bot/breaking.ts قرمز کم‌رنگ شد).
 *
 * خواستهٔ کاربر (۲۵ نوامبر ۲۰۲۶):
 *  ۱) «عکسها کیفیتشون کمه … تعداد اخبار یا توییتهای هر عکس رو کمتر کن، تعداد عکسها رو
 *     بیشتر» — کارت خبر ۸ ردیف (۱۲→۸، کارت کوتاه‌تر = تراکم ۳×) و کارت توییت سقف
 *     ارتفاع ۲۱۰۰px (۶۴۰۰→۲۱۰۰ — عملاً ۱× تار می‌شد، حالا ۳×).
 *  ۲) «داخل هر عکس با همون استانداردی که داشتیم کلمه جنگ و ایران اگر بود اون خبر رو
 *     متمایزکن» — هایلایت کهربایی/بولد ردیف حالا با isPriorityRelated (جنگ + ایران).
 *  ۳) «بعضی از اخبار الآن خام ارسال میشن … اونا هم با یه رنگ پس زمینه متفاوت داخل یه
 *     عکس جا بشن» — سرریزهای متن کامل به کارت بنفش مستقل رفتند (bot/fulltext-card.ts).
 *
 * همان معماری کارت هواشناسی (bot/weather-card.ts): ساخت SVG با چیدمان راست‌به‌چپ و فونت
 * وزیرمتن → تبدیل به PNG با sharp (libvips/librsvg) — هیچ وابستگی تازه‌ای.
 * صراحت: تیک ✅ این کارت فقط از نتیجهٔ تطبیق اجباری با منبع می‌آید (bot/grounding.ts) —
 * هر مورد تیک‌دار یعنی خاستگاه در خوشهٔ «≥۲ منبع مستقل». شکست رندر → null و فراخواننده
 * فقط پیام متنی می‌فرستد — هیچ کارت نیمه‌ساختگی.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { faDigits } from './daily';
import { isPriorityRelated } from './iran';
import { SQUARE, squarePageHeight, SQUARE_GAP, SQUARE_MIN_H } from './square-fit';
import { type TripleDate } from './calendar';
import { renderDensityFor, renderGifDensityFor } from './render-scale';
import { FONT_FA } from './card-font';

// ---------- فونت‌پیکربندی پروژه‌ای — پیش از نخستین رندر sharp ----------
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.FONTCONFIG_FILE) {
  try { mkdirSync(join(PROJECT_ROOT, '.fc-cache'), { recursive: true }); } catch { /* بی‌اهمیت */ }
  process.env.FONTCONFIG_FILE = join(PROJECT_ROOT, '.fontconfig.conf');
}

export interface NewsCardItem {
  /** متن مورد (بدون شماره/تیک) — خروجی grounding یا خوشهٔ خام */
  text: string;
  /** تیک قطعی از دادهٔ خوشهٔ منبع (≥۲ منبع مستقل) — نه از مدل */
  tick: boolean;
  /** منبع نمایندهٔ خوشه */
  source: string;
  /** برچسب دستهٔ خبری («⚔️ جنگ و امنیت») — بنر پیش از نخستین موردِ هر دسته (۱۹ نوامبر) */
  section?: string;
}

export interface NewsCardInput {
  date: TripleDate;
  items: NewsCardItem[];
  /** کل رویدادهای بازه پس از تجمیع — برای تراشهٔ «+N رویداد در کارت‌های بعدی» */
  total?: number;
  /** ممیزی ۲۷ نوامبر — شمار «مواردی که پس از «این» صفحه می‌مانند» (درست به‌ازای هر صفحه؛
   *  کلِ total منهای مواردِ نمایش‌داده‌شده تا پایان همین صفحه). نبود → همان محاسبهٔ قدیمی. */
  moreAfter?: number;
  /** برچسب تراشهٔ «+N رویداد …» — پیش‌فرض «دیگر در کارت‌های بعدی»؛ صفحهٔ آخر: «بلندتر در کارت‌های «متن کامل»» */
  moreLabel?: string;
  /** موارد حذف‌شدهٔ بی‌خاستگاه در تطبیق اجباری — شفافیت در کارت */
  dropped?: number;
  /** شمارهٔ صفحه (کارت چندتکه — خواستهٔ ۱۶ نوامبر: همهٔ اخبار در قالب تصویر) */
  part?: { no: number; of: number };
}

export interface CardPng {
  png: Buffer;
  width: number;
  height: number;
}

// ---------- هندسهٔ کارت ----------

const W = 1080;
/** دو خط سربرگ: عنوان + تاریخ (خط سوم آماری و تراشه‌ها حذف شدند — خواستهٔ ۲۰ نوامبر) */
const HEADER_H = 190;
const BANNER_H = 62;
const PAD = 36;
const FOOTER_H = 88;
export const MAX_CHARS_PER_LINE = 56;

/** سقف خطوط هر خبر — دو خط معمول + سطر سوم برای کامل‌بودن معنا (خواستهٔ کاربر ۲۰ نوامبر:
 *  «کل کامل اون خبر در ۲ـ۳ خط خلاصه بشه با معنی کامل نه ناقص») */
export const NEWS_MAX_LINES = 3;
/** فاصلهٔ عمودی میان خطوط متن خبر */
const NEWS_LINE_H = 40;

/** ارتفاع ردیف خبر بر پایهٔ خطوط واقعی متن — ارتفاع متغیر مثل کارت توییت؛
 *  ۱ خط: ۱۱۸ • ۲ خط: ۱۵۸ • ۳ خط: ۱۹۸ — خالص و تست‌پذیر */
export function newsRowHeight(text: string): number {
  const lines = wrapFa(stripCardEmoji(text || ''), MAX_CHARS_PER_LINE, NEWS_MAX_LINES).length;
  if (lines <= 1) return 118;
  if (lines === 2) return 158;
  return 198;
}

/** سقف ردیف هر کارت خبری — سقفِ سختِ نهایی (خواستهٔ ۲۵ نوامبر: «تعداد اخبار … هر عکس
 *  رو کمتر کن»)؛ صفحه‌بندیِ مربعی ۱۱ دسامبر معمولاً کمتر از این می‌گذارد (قدِ واقعی ردیف‌ها
 *  ملاک پرشدن مربع است — paginateNewsItemsForSquare) */
export const NEWS_CARD_ROWS_PER_PAGE = 8;
/** سقف کارت‌های هر بسته — ۸×۱۱ = ۸۸ رویداد در هر بازه (≥ ظرفیت پیشین ۸۴) */
export const NEWS_CARD_MAX_PAGES = 11;

/** صفحه‌بندی خالص — اقلام به قطعه‌های ≤ per قطعه می‌شوند؛ سقف max قطعه (مازاد صادقانه بی‌کارت می‌ماند) */
export function paginateItems<T>(items: T[], per: number, maxPages: number): T[][] {
  if (!items || items.length === 0 || per <= 0) return [];
  const pages: T[][] = [];
  for (let i = 0; i < items.length && pages.length < maxPages; i += per) {
    pages.push(items.slice(i, i + per));
  }
  return pages;
}

// ---------- پالایش ایموجی متنِ روی کارت — خواستهٔ کاربر ۲۰ نوامبر (نهم) ----------
// «یه تیکه پرچم آمریکا افتاده روی توییت!!! اینجور علامتها دیگه نیاد رو عکس» —
// فونت سرور گلیف رنگیِ ایموجی ندارد؛ پرچم 🇺🇸 به قطعهٔ بزرگِ سیاهِ روی‌متن تبدیل می‌شد
// و روی چند خط توییت می‌افتاد. همهٔ ایموجی‌ها و نمادهای تزئینی از «متنِ روی تصویر» حذف
// می‌شوند — پرچم‌ها (Regional Indicator)، صورتک‌ها، نمادها، انتخاب‌گر نمایش (FE0F)،
// ZWJ، کی‌کپ و رنگ پوست. حروف/اعداد/علائم نگارشی فارسی و لاتین دست‌نخورده می‌مانند.
// فقط لایهٔ تصویر — پیام متنی بله ایموجی را سالم نشان می‌دهد و دست نمی‌خورد. خالص و تست‌پذیر.
const CARD_EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}\u{231A}\u{231B}\u{23CF}\u{23E9}-\u{23FA}]/gu;

/** حذف ایموجی و نمادهای تزئینی از متنِ روی کارت — هم‌یشه پیش از wrapFa/ارتفاع، در هر سه کارت */
export function stripCardEmoji(text: string): string {
  return (text || '')
    .replace(CARD_EMOJI_RE, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** شکستن متن فارسی به خطوط با سقف نویسه — واژه‌محور؛ سرریز → «…» در خط آخر. خالص و تست‌پذیر. */
export function wrapFa(text: string, maxChars: number, maxLines: number): string[] {
  const words = (text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (w.length > maxChars) {
      // واژهٔ فوق‌بلند (مثلاً لینک پاک‌نشده) — شکستن سخت
      if (cur) { lines.push(cur); cur = ''; }
      for (let i = 0; i < w.length; i += maxChars) lines.push(w.slice(i, i + maxChars));
      continue;
    }
    const cand = cur ? `${cur} ${w}` : w;
    if (cand.length <= maxChars) cur = cand;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = kept[maxLines - 1] || '';
  kept[maxLines - 1] = last.length >= maxChars ? `${last.slice(0, maxChars - 1)}…` : `${last}…`;
  return kept;
}

/** شکستن کامل بدون هیچ بریدگی — برای کارت فوری (خواستهٔ کاربر ۲۰ نوامبر هشتم:
 *  «توییتهای فوری شامل ایران یا جنگ رو اصلا خلاصه نکن … کامل باشه فقط فارسی روان و کامل» —
 *  توییت ترامپ با «…» در خط آخر رسید چون wrapFa در سقف خط می‌برید). همان الگوریتم واژه‌محور،
 *  اما بی‌سقف خط: هر متن فارسی، هر چقدر بلند، «همه» خطوطش برمی‌گردد و ارتفاع کارت با همان
 *  شمارش رشد می‌کند. خروجی با متن ورودیِ نرمال‌شده رشته‌به‌رشته برابر است. خالص و تست‌پذیر. */
export function wrapFaFull(text: string, maxChars: number): string[] {
  const words = (text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (w.length > maxChars) {
      // واژهٔ فوق‌بلند (مثلاً لینک پاک‌نشده) — شکستن سخت
      if (cur) { lines.push(cur); cur = ''; }
      for (let i = 0; i < w.length; i += maxChars) lines.push(w.slice(i, i + maxChars));
      continue;
    }
    const cand = cur ? `${cur} ${w}` : w;
    if (cand.length <= maxChars) cur = cand;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- نهایی‌ساز متن کارت خبر — ریشه‌کن «…» (خواستهٔ کاربر ۲۰ نوامبر سوم) ----------
// «بعضی اخبار بسته‌های خبری ناقص و با … ادامش اومدن — کل هر متن خبر رو هوش مصنوعی بخونه
//  و خلاصه کنه و در حداکثر سه خط با پایان‌بندی و متن روان ارسال کنه» — دو نشتِ «…»:
//  ۱) متنِ حتی ≤۱۶۵ نویسه که به‌خاطر مرز واژه در شکستن خط به خط چهارم می‌رسد (wrapFa
//     سپرِ «…» می‌زد)؛ ۲) مسیر خام. نهایی‌ساز: متنِ جا‌شونده در ۳ خطِ ۵۶نویسه‌ای ← عیناً؛
//  وگرنه بلندترین پیشوندِ «جملهٔ کامل» (پایان با . ! ؟ …) که در ۳ خط جا شود؛ نبود ← null
//  (مورد به پیام متنی جداگانه می‌رود — متن کامل، هرگز بریده). تابع خالص و تست‌پذیر. */

const SENT_END_RE = /[.!؟…]/;

/** پایان‌جمله بودن نویسهٔ i — بعدش فاصله/پایان متن؛ یا حرفِ فارسی (نقطه‌چین بی‌فاصلهٔ
 *  فارسی «داد.جزئیات»)؛ رقم دو طرف («۱۲.۵») هرگز پایان جمله نیست. */
function isSentBoundary(flat: string, i: number): boolean {
  const next = flat[i + 1] || '';
  if (next === '' || /\s/.test(next)) return true;
  const digit = /[\d۰-۹٠-٩]/;
  if (digit.test(flat[i - 1] || '') || digit.test(next)) return false;
  return /\p{L}/u.test(next);
}

/** جا شدن متن در سقف خطوط کارت خبر — با همان منطق wrapFa (مرز واژه) */
export function fitsNewsLines(text: string, maxLines = NEWS_MAX_LINES): boolean {
  return wrapFa(text || '', MAX_CHARS_PER_LINE, maxLines + 1).length <= maxLines;
}

/** نهایی‌ساز متن ردیف کارت خبر — «جملهٔ کامل در ≤۳ خط» یا null (سرریز → پیام متنی).
 *  خروجی هیچ‌گاه با «…» تمام نمی‌شود. تابع خالص و تست‌پذیر. */
export function finalizeNewsCardText(text: string, maxLines = NEWS_MAX_LINES): string | null {
  const flat = (text || '').replace(/\s+/g, ' ').trim();
  if (!flat) return null;
  if (fitsNewsLines(flat, maxLines)) return flat;
  // بلندترین پیشوند جملهٔ کامل که در maxLines خط بگنجد
  let best: string | null = null;
  let from = 0;
  while (from < flat.length) {
    const rel = flat.slice(from).search(SENT_END_RE);
    if (rel < 0) break;
    const idx = from + rel;
    if (isSentBoundary(flat, idx)) {
      const cand = flat.slice(0, idx + 1).trim();
      if (cand.length >= 40 && fitsNewsLines(cand, maxLines)) best = cand; // کامل‌ترین جاشونده
    }
    from = idx + 1;
  }
  return best;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** جهت‌نمای راست‌به‌چپ صریح — همان کارت هواشناسی */
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

/** نشان تیک برداری — دایرهٔ سبز + خط تیک سفید (بدون فونت ایموجی). ممیزی ۲۷ نوامبر:
 *  شعاع قابل‌تنظیم (۱۴ ردیف کارت / ۱۰ پانوشت) — ✅ U+2705 در هیچ‌کدام از فونت‌های سرور
 *  نیست و روی کارت به مربع سیاه تبدیل می‌شد (نمونهٔ همان بیماری پرچم 🇺🇸). */
function tickBadgeSvg(cx: number, cy: number, r = 14): string {
  const s = r / 14;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#16a34a"/><path d="M ${cx - 6 * s} ${cy} L ${cx - 1.5 * s} ${cy + 5 * s} L ${cx + 6.5 * s} ${cy - 5 * s}" fill="none" stroke="#ffffff" stroke-width="${3}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------- ساخت SVG — خالص و تست‌پذیر (بدون sharp) ----------

export function makeNewsCardSvg(input: NewsCardInput): string {
  const { date, items } = input;
  if (!items || items.length === 0) return '';
  const total = input.total ?? items.length;
  // ممیزی ۲۷ نوامبر — شمارِ «بعد از این صفحه» درست شد: پیش‌تر هر صفحه «total − طولِ خودش»
  //  می‌گفت؛ در صفحهٔ ۲ از ۴، مواردِ صفحهٔ ۱ هم دوباره شمرده می‌شد و صفحهٔ آخر وعدهٔ
  //  «کارت‌های بعدی» می‌داد که وجود نداشتند (سرریزها به کارت‌های «متن کامل» می‌روند).
  const more = Math.max(0, input.moreAfter ?? total - items.length);
  // بنر دسته — پیش از نخستین موردِ هر دسته در این صفحه (اولین مورد صفحه همیشه بنر دارد)
  const banners = new Map<number, string>();
  let lastSection = '';
  items.forEach((it, i) => {
    const sec = (it.section || '').trim();
    if (sec && sec !== lastSection) { banners.set(i, sec); lastSection = sec; }
  });
  const bannersH = banners.size * BANNER_H;
  const moreH = more > 0 ? 64 : 0;
  // ارتفاع متغیر ردیف‌ها — خبر سه‌خطی بلندتر از دخطی رندر می‌شود (خواستهٔ ۲۰ نوامبر)
  const heights = items.map((it) => newsRowHeight(it.text || ''));
  const rowsH = heights.reduce((a, b) => a + b, 0);
  // مربع ۱۰۸۰ (خواستهٔ ۱۱ دسامبر) — قد طبیعی کوتاه‌تر کش می‌آید (فاصله‌ها)، بلندتر قد خودش را می‌گیرد
  const H0 = HEADER_H + rowsH + bannersH + 26 + moreH + FOOTER_H;
  const H = squarePageHeight(H0, NEWS_SQUARE_TARGET);
  const gapExtra = H > H0 ? (H - H0) / (banners.size + items.length + 1) : 0;

  // سربرگ — عنوان + تاریخ؛ سربرگ‌های آماریِ دیباگ حذف شدند (خواستهٔ کاربر ۲۰ نوامبر:
  // «عناوین خبرها که برای دیباگ برنامست … و مثه اینها رو حذف کن»)
  const partLabel = input.part && input.part.of > 1 ? ` — بخش ${faDigits(String(input.part.no))} از ${faDigits(String(input.part.of))}` : '';
  const header = `
  <rect width="${W}" height="${HEADER_H}" fill="url(#hdr)"/>
  <text x="${W - PAD}" y="86" font-size="42" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('بستهٔ خبری رصدبان')}</text>
  <text x="${W - PAD}" y="140" font-size="26" fill="#9fc3e8" text-anchor="end">${rtl(`${date.weekdayFa} ${date.shamsi} • ${date.miladi}${partLabel}`)}</text>`;

  // چیدمان انباشته — هر بنر دقیقاً پیش از ردیف خودش می‌نشیند؛ شکاف‌ها با gapExtra کش می‌آیند
  // تا کارت دقیقاً مربع تمام شود (خواستهٔ ۱۱ دسامبر — پوستر نفس می‌کشد، نه نوار خالی)
  let rowY = HEADER_H + 14 + gapExtra;
  const pieces: string[] = [];
  items.forEach((it, i) => {
    const banner = banners.get(i)
      ? `
  <rect x="${PAD}" y="${rowY}" width="${W - PAD * 2}" height="${BANNER_H - 10}" rx="12" fill="#16405f"/>
  <rect x="${W - PAD - 8}" y="${rowY + 6}" width="4" height="${BANNER_H - 22}" rx="2" fill="#ffd75e"/>
  <text x="${W - PAD - 26}" y="${rowY + 38}" font-size="26" font-weight="700" fill="#ffd75e" text-anchor="end">${rtl(esc(stripCardEmoji(banners.get(i)!)))}</text>`
      : '';
    if (banners.get(i)) rowY += BANNER_H + gapExtra;
    const yTop = rowY;
    const rh = heights[i]!;
    rowY += rh + gapExtra;
    // مورد ایران/جنگ‌مرتبط — خواستهٔ کاربر ۲۰ نوامبر (دوم): «اخبار مرتبط با ایران به رنگ متفاوت و
    // کمی بولدتر»؛ خواستهٔ ۲۵ نوامبر: «کلمه جنگ و ایران اگر بود اون خبر رو متمایزکن» —
    // متن کهربایی + وزن بولد + نوار لبهٔ کهربایی و زمینهٔ کمی گرم‌تر ردیف
    const hot = isPriorityRelated(it.text || '');
    const bg = hot
      ? (i % 2 === 0 ? '#1b3350' : '#162b45')
      : i % 2 === 0 ? '#102941' : '#0d2135';
    // تا سه خط کامل — دیگر خبر سه‌خطی با «…» در خط دوم بریده نمی‌شود (۲۰ نوامبر)
    // متن روی کارت بدون ایموجی — پرچم/نماد هرگز روی خطوط نمی‌افتد (۲۰ نوامبر نهم)
    const lines = wrapFa(stripCardEmoji(it.text || ''), MAX_CHARS_PER_LINE, NEWS_MAX_LINES);
    const cy = yTop + (rh - 12) / 2;
    const numCx = W - PAD - 34;
    const textRight = W - PAD - 110;
    const src = it.source ? `<text x="${textRight}" y="${yTop + rh - 30}" font-size="19" fill="${hot ? '#d9b96a' : '#7fa8c9'}" text-anchor="end">${rtl(`منبع: ${esc(it.source)}`)}</text>` : '';
    const bodySvg = lines
      .map((ln, j) => `<text x="${textRight}" y="${yTop + 52 + j * NEWS_LINE_H}" font-size="27"${hot ? ' font-weight="700"' : ''} fill="${hot ? '#ffd75e' : '#e8f1fa'}" text-anchor="end">${rtl(esc(ln))}</text>`)
      .join('\n');
    pieces.push(`${banner}
  <rect x="${PAD}" y="${yTop}" width="${W - PAD * 2}" height="${rh - 12}" rx="14" fill="${bg}"/>
  ${hot ? `<rect x="${PAD + 8}" y="${yTop + 10}" width="5" height="${rh - 32}" rx="2.5" fill="#ffd75e"/>` : ''}
  <circle cx="${numCx}" cy="${cy - 8}" r="24" fill="${hot ? '#3d4a1e' : '#16405f'}" stroke="${hot ? '#ffd75e' : '#2c6ea5'}" stroke-width="1.5"/>
  <text x="${numCx}" y="${cy}" font-size="25" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(faDigits(String(i + 1)))}</text>
  ${it.tick ? tickBadgeSvg(numCx - 46, cy - 8) : ''}
  ${bodySvg}
  ${src}`);
  });
  const rowsSvg = pieces.join('\n');

  const moreSvg =
    more > 0
      ? `<text x="${W / 2}" y="${rowY + 40}" font-size="24" fill="#9fc3e8" text-anchor="middle">${rtl(`+ ${faDigits(String(more))} رویداد ${input.moreLabel || 'دیگر در کارت‌های بعدی'}`)}</text>`
      : '';

  const footerY = H - 34;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#6f93b4" text-anchor="end">${rtl('رصدبان')}</text>
  ${tickBadgeSvg(PAD + 10, footerY - 7, 10)}
  <text x="${PAD + 28}" y="${footerY}" font-size="20" fill="#6f93b4" text-anchor="start">${rtl(`تیک = پوشش حداقل دو منبع مستقل${input.dropped ? ` • ${faDigits(String(input.dropped))} مورد بی‌خاستگاه حذف شد` : ''}`)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b2239"/><stop offset="1" stop-color="#164a75"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#0a1c30"/>
  ${header}
  ${rowsSvg}
  ${moreSvg}
  ${footer}
</svg>`;
}

// ---------- رندر PNG ----------

/** ابعاد width/height رشتهٔ SVG رندرشونده — برای انتخاب تراکم. خالص. */
function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** رندر کارت به PNG — شکست هر مرحله → null (هیچ کارت خراب ارسال نمی‌شود).
 *  تراکم ۲× در حد سقف ابعاد بله — خواستهٔ کاربر ۲۴ نوامبر: «کیفیت عکسها بیشتر بشه که
 *  تار نشه با زوم کردن»؛ کارت خیلی بلند به همان ۱× برمی‌گردد تا بله ردش نکند. */
export async function renderNewsCardPng(input: NewsCardInput): Promise<CardPng | null> {
  try {
    if (!input.items || input.items.length === 0) return null;
    const svg = makeNewsCardSvg(input);
    if (!svg) return null;
    const sharp = (await import('sharp')).default;
    const d = svgDimsOf(svg);
    const png = await sharp(Buffer.from(svg), { density: d ? renderDensityFor(d.w, d.h) : 72 }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

// ---------- کارت چندصفحه‌ای — همهٔ اخبار در قالب تصویر (خواستهٔ کاربر ۱۶ نوامبر) ----------

/** هدف قد مربع کارت‌های بستهٔ خبری — خواستهٔ ۱۱ دسامبر: بدون باز کردن هم محتوا معلوم */
export const NEWS_SQUARE_TARGET = SQUARE;

/** قد طبیعی صفحه‌ای از بستهٔ خبری — همان منطق چیدمان makeNewsCardSvg (بنر دسته پیش از
 *  نخستین مورد هر دسته در همین صفحه؛ تراشهٔ «+N» همیشه حساب می‌شود — محافظه‌کارانه). خالص. */
export function newsPageHeightOf(items: NewsCardItem[]): number {
  let bannersH = 0;
  let rowsH = 0;
  let lastSection = '';
  for (const it of items || []) {
    const sec = (it.section || '').trim();
    if (sec && sec !== lastSection) { bannersH += BANNER_H; lastSection = sec; }
    rowsH += newsRowHeight(it.text || '');
  }
  return HEADER_H + rowsH + bannersH + 26 + 64 + FOOTER_H;
}

/** صفحه‌بندی ارتفاع‌آگاه بستهٔ خبری — هر صفحه در «مربع ۱۰۸۰» جا می‌شود (خواستهٔ ۱۱ دسامبر:
 *  عکس داخل کادر پیش‌نمایش بی‌برش جا شود). همان قاعدهٔ بنرِ makeNewsCardSvg — نخستین مورد
 *  هر دسته در صفحه بنر می‌گیرد؛ ردیفِ تنها که از مربع بلندتر شد (نمی‌شود — سقف ۳خط) صفحهٔ خودش را
 *  می‌گیرد. خروجی ≤ maxPages — مازاد صادقانه بی‌کارت می‌ماند (همان قرارداد paginateItems). خالص. */
export function paginateNewsItemsForSquare<T extends NewsCardItem>(items: T[], maxPages: number = NEWS_CARD_MAX_PAGES, target: number = NEWS_SQUARE_TARGET): T[][] {
  if (!items || items.length === 0) return [];
  const pages: T[][] = [];
  let cur: T[] = [];
  for (const it of items) {
    if (cur.length > 0 && newsPageHeightOf([...cur, it]) > target) {
      pages.push(cur);
      cur = [it];
      if (pages.length >= maxPages) return pages;
    } else {
      cur = [...cur, it];
    }
  }
  if (cur.length > 0) pages.push(cur);
  return pages;
}

/** صفحه‌بندی + رندر همهٔ موارد در چند کارت پیاپی — خروجی خالی یعنی شکست/بی‌مورد (فراخواننده به متن برمی‌گردد).
 *  ممیزی ۲۷ نوامبر — تراشهٔ «+N رویداد» درست به‌ازای هر صفحه: پیش‌تر «total منهای طولِ
 *  همان صفحه» بود و در صفحه‌های میانی بیش‌شماری می‌کرد؛ حالا «باقی‌ماندهٔ واقعی پس از این
 *  صفحه» و صفحهٔ آخر به‌جای وعدهٔ کارت بعدی (که نیست) به کارت‌های «متن کامل» ارجاع می‌دهد. */
export async function renderNewsCardPages(input: NewsCardInput, opts: { maxPages?: number } = {}): Promise<CardPng[]> {
  const maxPages = opts.maxPages ?? NEWS_CARD_MAX_PAGES;
  // صفحه‌بندی مربعی ارتفاع‌آگاه — خواستهٔ ۱۱ دسامبر (به‌جای شمار ثابت ردیف)
  const pages = paginateNewsItemsForSquare(input.items || [], maxPages);
  const totalAll = input.total ?? (input.items || []).length;
  const out: CardPng[] = [];
  let shown = 0;
  for (let p = 0; p < pages.length; p++) {
    const part = { no: p + 1, of: pages.length };
    const isLast = p === pages.length - 1;
    shown += pages[p]!.length;
    const card = await renderNewsCardPng({
      ...input,
      items: pages[p]!,
      part,
      total: totalAll,
      moreAfter: Math.max(0, totalAll - shown),
      moreLabel: isLast ? 'بلندتر در کارت‌های «متن کامل»' : 'دیگر در کارت‌های بعدی',
    });
    if (card) out.push(card);
  }
  return out;
}

// ---------- کارت توییت‌ها — فارسی روان، کامل + آواتار راست + فونت درشت (۲۷ دسامبر) ----------

export interface TweetCardItem {
  /** برچسب منبع با نشانگر پلتفرم — «𝕏 Donald Trump» یا «🅣 Donald Trump (تروث‌سوشال)» */
  source: string;
  /** ترجمهٔ فارسی روان و کامل — تنها متن نمایشی (متن اصلی حذف — خواستهٔ ۱۹ نوامبر) */
  fa: string;
  /** نام فارسی توییت‌کننده + مسئولیت — خط عنوان ردیف */
  faName?: string;
  /** توییت دومانبعی/تأییدشده (بازتاب هم‌موضوع) */
  verified?: boolean;
  /** آواتار توییت‌زننده (data URI، image/png|jpeg;base64) — «سمت راستِ خبر» (خواستهٔ ۲۷
   *  دسامبر)؛ نبود → نگهدارندهٔ برداری با حرف اول نام */
  avatarDataUri?: string;
}

export interface TweetCardInput {
  date: TripleDate;
  items: TweetCardItem[];
  part?: { no: number; of: number };
}

/**
 * هندسهٔ ردیف توییت — بازطراحی ۲۷ دسامبر ۲۰۲۶ (اسکرین‌شات کاربر از بله):
 * «با اینکه جای خالی زیادی داره اما کادر بندی عکس مناسب نیست و حتما لازمه عکس رو
 *  باز کنم تا توییت رو بخونم؛ در ضمن توییت‌های عادی الآن فاقد عکس هستند؛ به اینها هم
 *  سمت راست خبر عکس شخص توییت‌زننده رو اضافه کن». سه تغییر:
 *  ۱) فونت متن ۲۶→۴۲ (خط ۶۲px، ۳۸ نویسه/خط) — توییت در پیش‌نمایش «بدون باز کردن» خواناست؛
 *  ۲) آواتار توییت‌زننده در سمت راست هر ردیف (هم‌چیدمان توییترِ راست‌به‌چپ): آواتار
 *     بزرگ + نام/نام‌کاربری کنارش + متن کامل زیر آن؛
 *  ۳) جای خالیِ کف ۶۴۰ با «درشت‌شدن فونت کل ردیف» (تا ۱٫۵×) پر می‌شود — نه نوار خالی.
 */
const TW_HEAD_H = 146;
const TW_LINE_H = 62;
const TW_PAD_BOTTOM = 54;
/** فونت پایهٔ متن توییت — «حتما لازمه عکس رو باز کنم تا توییت رو بخونم» → ۲۶→۴۲ */
const TW_FONT = 42;
const TW_CHARS_PER_LINE = 38;
const TW_NAME_FONT = 34;
const TW_SOURCE_FONT = 26;
/** شعاع آواتار توییت‌زننده — «سمت راست خبر» (خواستهٔ ۲۷ دسامبر) */
const TW_AVATAR_R = 64;
/** پله‌های بزرگ‌شدن فونت ردیف برای پُرکردن جای خالی کف ۶۴۰ — از درشت‌ترین، اولین که جا شود */
const TW_FONT_SCALE_STEPS = [1.5, 1.4, 1.3, 1.2, 1.1, 1];
/** سقف خطوط ترجمه هر توییت در بستهٔ عادی — توییت‌های عادی (≤۲۸۰ نویسه) ~۴-۸ خط؛
 *  پست‌های بلند تروث‌سوشال تا ~۱۹۸۰ نویسه ÷ ۳۸ → سقف ۳۲ خط (۲۰ نوامبر هشتم: بالاتر رفت از ۱۶ —
 *  هیچ ترجمهٔ کامل توییت دیگر با «…» بریده نمی‌شود؛ ردیف بلندتر، صفحه‌بندی ارتفاعی جای آن می‌دهد) */
export const TW_MAX_LINES = 32;
/** سقف ارتفاع هر کارت توییت (px) — صفحه‌بندی بر پایهٔ ارتفاع واقعی ردیف‌ها.
 *  خواستهٔ ۲۵ نوامبر: «تعداد اخبار یا توییتهای هر عکس رو کمتر کن، تعداد عکسها رو بیشتر»
 *  (۶۴۰۰→۲۱۰۰)؛ خواستهٔ ۱۱ دسامبر: «تا حد ممکن مربعی باشه که بدون باز کردن هم محتواش
 *  معلوم باشد» — حالا هدف قد هر صفحه خودِ مربع ۱۰۸۰ است (کارت کوتاه‌تر با کشش فاصله‌ها
 *  دقیقاً مربع می‌شود)؛ با فونت ۴۲ و آواتار، هر کارت ~۱-۲ توییت کامل را خوانا می‌گیرد. */
export const TW_PAGE_MAX_HEIGHT = SQUARE;

/** ارتفاع ردیف یک توییت در مقیاس s — نویسه/خط هم مقیاس می‌شود (درشت‌تر ← خط بیشتر).
 *  خالص و تست‌پذیر (صفحه‌بندی و رشدِ جای‌خالی بر پایهٔ آن) — متن بدون ایموجی */
function tweetRowHeightScaled(fa: string, s: number): number {
  const chars = Math.max(14, Math.floor(TW_CHARS_PER_LINE / s));
  const lines = wrapFa(stripCardEmoji(fa || ''), chars, TW_MAX_LINES).length;
  return Math.round(TW_HEAD_H * s) + Math.max(1, lines) * Math.round(TW_LINE_H * s) + Math.round(TW_PAD_BOTTOM * s);
}

/** ارتفاع ردیف یک توییت (مقیاس ۱×) — خالص و تست‌پذیر (صفحه‌بندی بر پایهٔ آن) — متن بدون ایموجی */
export function tweetRowHeight(fa: string): number {
  return tweetRowHeightScaled(fa, 1);
}

/** چیدمان کارت توییت: قد کارت سیاست پیشین (کف ۶۴۰، قد تابع محتوا) + بزرگ‌ترین مقیاس
 *  فونت که در همان قد جا شود — محتوای کوتاه‌تر از کف با متنِ درشت‌تر پر می‌شود
 *  («جای خالی → فونت»، نه نوار خالی). خالص و تست‌پذیر. */
export function tweetCardLayout(items: TweetCardItem[]): { scale: number; heights: number[]; H: number; H0: number; rowGrow: number } {
  const n = Math.max(1, items.length);
  const gapCount = n + 1;
  const baseHeights = items.map((it) => tweetRowHeight(it.fa));
  const H0base = HEADER_H + 14 + baseHeights.reduce((a, b) => a + b, 0) + FOOTER_H;
  const H = Math.max(SQUARE_MIN_H, H0base + SQUARE_GAP * gapCount);
  let scale = 1;
  let heights = baseHeights;
  let H0 = H0base;
  for (const s of TW_FONT_SCALE_STEPS) {
    const hs = items.map((it) => tweetRowHeightScaled(it.fa, s));
    const h0 = HEADER_H + 14 + hs.reduce((a, b) => a + b, 0) + FOOTER_H;
    if (h0 + SQUARE_GAP * gapCount <= H) {
      scale = s;
      heights = hs;
      H0 = h0;
      break;
    }
  }
  const rowGrow = Math.max(0, (H - (H0 + SQUARE_GAP * gapCount)) / n);
  return { scale, heights, H, H0, rowGrow };
}

/** آواتار دایره‌ای توییت‌زننده — عکس (clipPath داده‌شده در defs فراخواننده) یا
 *  نگهدارندهٔ برداری «حرف اول نام» روی زمینهٔ سبز؛ حلقهٔ سفید + قاب هم‌رنگ پالت. خالص. */
function tweetAvatarSvg(cx: number, cy: number, r: number, dataUri: string | undefined, name: string, clipId: string): string {
  const initial = (name || '؟').trim().charAt(0) || '؟';
  const inner = dataUri
    ? `<image x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" href="${esc(dataUri)}" xlink:href="${esc(dataUri)}" clip-path="url(#${clipId})"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2e7d4f"/>`
      + `<text x="${cx}" y="${cy + Math.round(r * 0.38)}" font-size="${Math.round(r * 1.05)}" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(esc(initial))}</text>`;
  return `<circle cx="${cx}" cy="${cy}" r="${Math.round(r * 1.05)}" fill="#ffffff" opacity="0.85"/>`
    + inner
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#4e7d61" stroke-width="4"/>`;
}

/** صفحه‌بندی توییت‌ها بر پایهٔ ارتفاع واقعی — ردیف تا جایی که مجموع ارتفاع از سقف نگذرد؛
 *  مازاد فراتر از maxPages صادقانه در «overflow» برمی‌گردد تا فراخواننده متن کاملش را
 *  در پیام متنی جداگانه بفرستد (نقد سخت‌گیرانهٔ ۲۱ نوامبر: پیش‌تر بی‌صدا حذف و «ارسال‌شده»
 *  علامت می‌خورد — نقض «خبری از قلم نمی‌افتد») */
export function splitTweetItemsForCards(items: TweetCardItem[], maxHeight: number = TW_PAGE_MAX_HEIGHT, maxPages = 10): { paged: TweetCardItem[][]; overflow: TweetCardItem[] } {
  if (!items || items.length === 0) return { paged: [], overflow: [] };
  const pages: TweetCardItem[][] = [];
  let cur: TweetCardItem[] = [];
  let h = HEADER_H + FOOTER_H + 26;
  for (let k = 0; k < items.length; k++) {
    const it = items[k]!;
    const rh = tweetRowHeight(it.fa);
    if (cur.length > 0 && h + rh > maxHeight) {
      pages.push(cur);
      cur = [];
      h = HEADER_H + FOOTER_H + 26;
      if (pages.length >= maxPages) return { paged: pages, overflow: items.slice(k) };
    }
    cur.push(it);
    h += rh;
  }
  if (cur.length > 0) pages.push(cur);
  return { paged: pages, overflow: [] };
}

/** صفحه‌بندی توییت‌ها — پوشش سازگاری روی splitTweetItemsForCards (تست‌های موجود) */
export function paginateTweetItems(items: TweetCardItem[], maxHeight: number = TW_PAGE_MAX_HEIGHT, maxPages = 10): TweetCardItem[][] {
  return splitTweetItemsForCards(items, maxHeight, maxPages).paged;
}

/** تفکیک توییت‌های جاشونده در کارت از سرریزهای خطی — نقد سخت‌گیرانهٔ ۲۱ نوامبر:
 *  wrapFa در سقف TW_MAX_LINES (۳۲×۶۲ ≈ ۱۹۸۴ نویسه) ترجمهٔ بلندتر را با «…» می‌بُرید و
 *  توییت‌ها برخلاف اخبار «پیام نجات متن کامل» نداشتند — ترجمهٔ بلندتر از سقف حالا
 *  کلاً به سرریز می‌رود و متن «کامل» در پیام متنی جداگانه می‌آید (هرگز بریده).
 *  هم‌الگوی سپر سرریز کارت خبر (finalizeNewsCardText + overflowTexts). خالص. */
export function splitTweetItemsByLineCap(items: TweetCardItem[]): { card: TweetCardItem[]; overflow: TweetCardItem[] } {
  const card: TweetCardItem[] = [];
  const overflow: TweetCardItem[] = [];
  for (const it of items || []) {
    const lines = wrapFaFull(stripCardEmoji(it.fa || ''), TW_CHARS_PER_LINE).length;
    if (lines > TW_MAX_LINES) overflow.push(it);
    else card.push(it);
  }
  return { card, overflow };
}

/** ساخت SVG کارت توییت — خالص و تست‌پذیر؛ سربرگ فقط عنوان + تاریخ (خط آماری
 *  «N پست این بازه • N بازتاب چندمنبعی» و تراشه‌های پلتفرم/ترجمه حذف شدند —
 *  خواستهٔ کاربر ۲۰ نوامبر: «عناوین … که برای دیباگ برنامست … حذف کن») */
export function makeTweetCardSvg(input: TweetCardInput): string {
  const { date, items } = input;
  if (!items || items.length === 0) return '';
  const partLabel = input.part && input.part.of > 1 ? ` — بخش ${faDigits(String(input.part.no))} از ${faDigits(String(input.part.of))}` : '';
  // ۲۷ دسامبر — چیدمان با مقیاس فونت: جای خالی کف ۶۴۰ با فونتِ درشت‌تر پر می‌شود؛
  // قد کارت همان سیاست ۱۴ دسامبر (کف ۶۴۰، قد تابع محتوا، فاصلهٔ ثابت ۲۶px).
  const { scale: s, heights, H, rowGrow } = tweetCardLayout(items);
  const gapExtra = SQUARE_GAP;
  const headerH = Math.round(TW_HEAD_H * s);
  const avatarR = Math.round(TW_AVATAR_R * s);
  const lineH = Math.round(TW_LINE_H * s);
  const fontText = Math.round(TW_FONT * s);
  const fontName = Math.round(TW_NAME_FONT * s);
  const fontSource = Math.round(TW_SOURCE_FONT * s);
  const chars = Math.max(14, Math.floor(TW_CHARS_PER_LINE / s));

  const header = `
  <rect width="${W}" height="${HEADER_H}" fill="url(#hdr)"/>
  <text x="${W - PAD}" y="86" font-size="42" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('توییت‌های مقامات تأثیرگذار')}</text>
  <text x="${W - PAD}" y="140" font-size="26" fill="#d3ead9" text-anchor="end">${rtl(`${date.weekdayFa} ${date.shamsi} • ${date.miladi}${partLabel}`)}</text>`;

  const clipDefs: string[] = [];
  const textRight = W - PAD - 28;
  let y = HEADER_H + 14 + gapExtra;
  const rowsSvg = items
    .map((it, i) => {
      const yTop = y;
      y += heights[i]! + gapExtra + rowGrow;
      // پالت «سبز کم‌رنگ» — خواستهٔ کاربر ۲۰ نوامبر (سوم): پس‌زمینهٔ بستهٔ توییت‌های عادی؛
      // توییت ایران‌مرتبط همان تمایز کهربایی را روی زمینهٔ روشن حفظ می‌کند (ردیف کهرباییِ کم‌رنگ)
      // توییت ایران/جنگ‌مرتبط — همان تمایز کهربایی روی زمینهٔ روشن (گسترش ۲۵ نوامبر: جنگ هم)
      const hot = isPriorityRelated(`${it.faName || ''} ${it.fa || ''}`);
      const bg = hot
        ? (i % 2 === 0 ? '#faf2da' : '#f6ecd0')
        : i % 2 === 0 ? '#e7f3e9' : '#def0e2';
      // نام فارسی توییت‌کننده — کنار آواتار؛ نبود آن → «ترجمه فارسی» (سازگاری با دادهٔ قدیمی)
      const nameLine = (it.faName || 'ترجمه فارسی').replace(/\s+/g, ' ').trim();
      const nameFirst = wrapFa(nameLine, 38, 1)[0] || nameLine;
      const dy = rowGrow / 2; // کف قد — محتوای ردیف بزرگ‌شده را وسط عمودی نگه می‌دارد
      // آواتار توییت‌زننده — «سمت راست خبر» (خواستهٔ ۲۷ دسامبر)؛ نام/نام‌کاربری سمت چپِ آن
      const cx = W - PAD - 26 - avatarR;
      const cy = yTop + dy + Math.round(headerH / 2);
      const cid = `avt${i}`;
      clipDefs.push(`<clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${avatarR}"/></clipPath>`);
      const avatar = tweetAvatarSvg(cx, cy, avatarR, it.avatarDataUri, nameLine, cid);
      const nameX = cx - avatarR - Math.round(24 * s);
      const nameY = cy - Math.round(10 * s);
      const srcY = nameY + Math.round(38 * s);
      const faLines = wrapFa(stripCardEmoji(it.fa || ''), chars, TW_MAX_LINES);
      const firstTextY = yTop + dy + headerH + Math.round(50 * s);
      const faSvg = faLines
        .map((ln, j) => `<text x="${textRight}" y="${firstTextY + j * lineH}" font-size="${fontText}"${hot ? ' font-weight="700"' : ''} fill="${hot ? '#8a5a12' : '#22432f'}" text-anchor="end">${rtl(esc(ln))}</text>`)
        .join('\n');
      return `
  <rect x="${PAD}" y="${yTop}" width="${W - PAD * 2}" height="${heights[i]! - 12 + rowGrow}" rx="14" fill="${bg}"/>
  ${hot ? `<rect x="${PAD + 8}" y="${yTop + 10}" width="5" height="${heights[i]! - 32 + rowGrow}" rx="2.5" fill="#d9a441"/>` : ''}
  ${avatar}
  <text x="${nameX}" y="${nameY}" font-size="${fontName}" font-weight="700" fill="${hot ? '#8a5a12' : '#1c5f38'}" text-anchor="end">${rtl(esc(nameFirst))}</text>
  <text x="${nameX}" y="${srcY}" font-size="${fontSource}" font-weight="700" fill="${hot ? '#a1762a' : '#4e7d61'}" text-anchor="end">${'\u202B'}${esc(it.source)}${it.verified ? '<tspan fill="#16a34a" font-weight="700"> ✓</tspan>' : ''}${'\u202C'}</text>
  ${faSvg}`;
    })
    .join('');

  const footerY = H - 34;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#3f6b52" text-anchor="end">${rtl('رصدبان • توییت/تروث‌سوشال مقامات تأثیرگذار')}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#14532d"/><stop offset="1" stop-color="#227a44"/>
    </linearGradient>
    ${clipDefs.join('')}
  </defs>
  <rect width="${W}" height="${H}" fill="#eef6ee"/>
  ${header}
  ${rowsSvg}
  ${footer}
</svg>`;
}

/** رندر کارت توییت به PNG — شکست هر مرحله → null؛ تراکم ۲× در حد بله (خواستهٔ ۲۴ نوامبر) */
export async function renderTweetCardPng(input: TweetCardInput): Promise<CardPng | null> {
  try {
    if (!input.items || input.items.length === 0) return null;
    const svg = makeTweetCardSvg(input);
    if (!svg) return null;
    const sharp = (await import('sharp')).default;
    const d = svgDimsOf(svg);
    const png = await sharp(Buffer.from(svg), { density: d ? renderDensityFor(d.w, d.h) : 72 }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

/** همهٔ توییت‌ها در چند کارت پیاپی — خروجی خالی → فراخواننده به بستهٔ متنی برمی‌گردد */
export async function renderTweetCardPages(input: TweetCardInput): Promise<CardPng[]> {
  const pages = paginateTweetItems(input.items || []);
  const out: CardPng[] = [];
  for (let p = 0; p < pages.length; p++) {
    const card = await renderTweetCardPng({ ...input, items: pages[p]!, part: { no: p + 1, of: pages.length } });
    if (card) out.push(card);
  }
  return out;
}

// ---------- کارت خبر/توییت «فوری» — پالت قرمز کم‌رنگ (خواستهٔ کاربر ۲۰ نوامبر سوم) ----------
// «تویی‌ها و اخبار فوری قرمز کم‌رنگ» — پس‌زمینهٔ قرمز کم‌رنگ روشن + سربرگ سرخِ اشباع با
// گنبد چراغ گردان برداری (نسخهٔ متحرک همان گنبد در bot/breaking.ts). تک‌موردی: منبع +
// (نام فارسی) + متن کامل — هیچ خلاصه‌سازی؛ متن در ≤۱۶ خطِ ۶۲نویسه‌ای کامل می‌آید.

export interface BreakingCardInput {
  /** منبع — «𝕏 Donald Trump» یا «خبرگزاری تسنیم» یا نام کانال */
  source: string;
  /** متن فارسی کامل مورد فوری */
  text: string;
  /** نام فارسی توییت‌کننده + مسئولیت (توییت‌ها) — خط عنوان */
  faName?: string;
  /** تاریخ سه‌گانه — خط دوم سربرگ؛ اختیاری (فوری می‌تواند بی‌تاریخ باشد) */
  date?: TripleDate;
}

const BR_HEADER_H = 170;
const BR_SOURCE_H = 56;
const BR_NAME_H = 46;
const BR_LINE_H = 42;
const BR_PAD_BOTTOM = 54;
const BR_CHARS_PER_LINE = 60;
/** (منسوخ — نگه‌داشته برای سازگاری) کارت فوری دیگر سقف خط ندارد — wrapFaFull همهٔ متن را کامل نمایش می‌دهد */
export const BR_MAX_LINES = 16;
/** فریم‌های گیف کارت فوری — چراغ گردان سربرگ یک دور کامل می‌چرخد (کارت متحرک) */
export const BREAKING_CARD_GIF_FRAMES = 12;
export const BREAKING_CARD_GIF_DELAY_MS = 110;

/** ارتفاع کارت فوری — با شمارش کامل wrapFaFull؛ هر متن بلند، کارت بلندتر می‌سازد و هیچ‌گاه
 *  با «…» بریده نمی‌شود (خواستهٔ کاربر ۲۰ نوامبر هشتم). خالص و تست‌پذیر. */
export function breakingCardHeight(text: string, hasName: boolean): number {
  const lines = wrapFaFull(stripCardEmoji(text || ''), BR_CHARS_PER_LINE).length;
  return BR_HEADER_H + 14 + BR_SOURCE_H + (hasName ? BR_NAME_H : 0) + Math.max(1, lines) * BR_LINE_H + BR_PAD_BOTTOM + FOOTER_H;
}

/** گنبد چراغ گردان برداری سربرگ — قرمز اشباع + پرتوهای نور چرخان.
 *  phase = ۰..۱ (اختیاری): زاویهٔ چرخش پرتو + تپش گنبد/هاله — برای کارت فوری «متحرک»
 *  (خواستهٔ کاربر ۲۰ نوامبر پنجم: «چراغ گردون رو داخل همون خبر بزار متحرک نه پیام جدا»). */
function sirenSvg(cx: number, cy: number, phase = 0): string {
  const r = 34;
  const domeCy = cy - 8;
  const rot = phase * 360; // چرخش پرتو — یک دور کامل در هر لوپ
  const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2); // تپش گنبد
  // پرتو دو بازوی روبه‌رو — هم‌الگوی گیف مستقل (bot/breaking.ts) جمع‌شده برای سربرگ کارت
  const beam = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    const spread = 0.22; // نیم‌زاویهٔ بازشدگی
    const r0 = r * 1.02;
    const len = 58;
    const pt = (ang: number, rad: number) => `${(cx + Math.cos(ang) * rad).toFixed(1)} ${(domeCy + Math.sin(ang) * rad).toFixed(1)}`;
    return `<path d="M ${pt(a - spread, r0)} L ${pt(a - spread, len)} L ${pt(a + spread, len)} L ${pt(a + spread, r0)} Z" fill="#ff4438" opacity="${(0.32 + 0.16 * pulse).toFixed(2)}"/>`;
  };
  const ringPhase = phase;
  const ringR = r * (1.12 + ringPhase * 0.72);
  const ringOp = 0.42 * (1 - ringPhase);
  return `
  ${beam(rot)}${beam(rot + 180)}
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.55).toFixed(1)}" fill="#ff3b30" opacity="${(0.05 + 0.07 * pulse).toFixed(2)}"/>
  <circle cx="${cx}" cy="${domeCy}" r="${ringR.toFixed(1)}" fill="none" stroke="#ff6b6b" stroke-width="3" opacity="${ringOp.toFixed(2)}"/>
  <ellipse cx="${cx}" cy="${cy + 16}" rx="${r * 1.25}" ry="7" fill="#e3b0aa"/>
  <rect x="${cx - r * 0.9}" y="${cy + 8}" width="${r * 1.8}" height="16" rx="6" fill="#f3d2cc" stroke="#d0968d" stroke-width="2"/>
  <radialGradient id="dome2" cx="0.5" cy="0.35" r="0.9">
    <stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#ff3b30"/><stop offset="1" stop-color="#a01015"/>
  </radialGradient>
  <circle cx="${cx}" cy="${domeCy}" r="${r}" fill="url(#dome2)" opacity="${(0.85 + 0.15 * pulse).toFixed(2)}"/>
  <ellipse cx="${cx - 10}" cy="${cy - 18}" rx="9" ry="5" fill="#ffe3e0" opacity="0.75"/>`;
}

/** ساخت SVG کارت فوری — خالص و تست‌پذیر.
 *  animFrame (اختیاری): شمارهٔ فریم ۰..BREAKING_CARD_GIF_FRAMES−۱ → چراغ گردان سربرگ
 *  می‌چرخد/می‌تپد (کارت متحرک). بدون آن → چراغ در حالت ساکن (فاز صفر). */
export function makeBreakingCardSvg(input: BreakingCardInput, animFrame?: number): string {
  // متن روی کارت بدون ایموجی — پرچم/نماد هرگز روی خطوط نمی‌افتد (خواستهٔ ۲۰ نوامبر نهم)
  const text = stripCardEmoji((input.text || '').replace(/\s+/g, ' ').trim());
  if (!text) return '';
  const hasName = Boolean((input.faName || '').trim());
  const H0 = breakingCardHeight(text, hasName);
  // مربع ۱۰۸۰ (خواستهٔ ۱۱ دسامبر) — متن کوتاه در جعبهٔ وسط‌چین‌شده نفس می‌کشد (پوستر،
  // نه نوار خالی زیر متن)؛ متن بلندتر از مربع قد خودش را می‌گیرد («تا حد ممکن»)
  const H = squarePageHeight(H0, SQUARE);
  const bodyH = H - BR_HEADER_H - 14 - FOOTER_H;
  const faLinesCount = wrapFaFull(text, BR_CHARS_PER_LINE).length;
  const textBlockH = BR_SOURCE_H + (hasName ? BR_NAME_H : 0) + Math.max(1, faLinesCount) * BR_LINE_H + 44;
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';
  const sirenCx = W - PAD - 50; // حاشیهٔ راحت از لبهٔ کارت + بدون تصادم با عنوان «فوری»
  const sirenCy = 82;
  const phase = animFrame === undefined ? 0 : ((animFrame % BREAKING_CARD_GIF_FRAMES) + BREAKING_CARD_GIF_FRAMES) % BREAKING_CARD_GIF_FRAMES / BREAKING_CARD_GIF_FRAMES;

  const header = `
  <rect width="${W}" height="${BR_HEADER_H}" fill="url(#hdr)"/>
  <text x="${W - PAD - 132}" y="76" font-size="46" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('فوری')}</text>
  <text x="${W - PAD - 132}" y="124" font-size="24" fill="#ffd9d5" text-anchor="end">${rtl(dateLine || 'رصدبان — خبر فوری')}</text>
  ${sirenSvg(sirenCx, sirenCy, phase)}`;

  const textRight = W - PAD - 28;
  // جعبهٔ هنگار — متن کوتاه: جعبه متن را آغوش می‌کند و در میانهٔ بدنهٔ مربع شناور
  // می‌شود (نقد بصری ۱۱ دسامبر: جعبهٔ کشیده با متن یک‌سومی)؛ متن بلند: جعبه = کل بدنه
  const boxH = Math.min(bodyH - 12, textBlockH + 48);
  const y = BR_HEADER_H + 14 + Math.max(0, (bodyH - 12 - boxH) / 2);
  const nameLine = (input.faName || '').replace(/\s+/g, ' ').trim();
  const nameLines = hasName ? wrapFa(nameLine, 60, 1) : [];
  // متن کامل بدون هیچ بریدگی — wrapFaFull همهٔ خطوط را می‌دهد؛ ارتفاع کارت از همین شمارش است
  // (خواستهٔ کاربر ۲۰ نوامبر هشتم: توییت فوری «کامل باشه فقط فارسی روان و کامل»)
  const faLines = wrapFaFull(text, BR_CHARS_PER_LINE);
  const nameY = y + BR_SOURCE_H + 34;
  const faSvg = faLines
    .map((ln, j) => `<text x="${textRight}" y="${nameY + (hasName ? 38 : 6) + (j + 1) * BR_LINE_H}" font-size="27" fill="#571416" text-anchor="end">${rtl(esc(ln))}</text>`)
    .join('\n');
  const rowsSvg = `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${boxH}" rx="14" fill="#fbdedb"/>
  <rect x="${PAD + 8}" y="${y + 10}" width="5" height="${boxH - 20}" rx="2.5" fill="#e5484d"/>
  <text x="${textRight}" y="${y + 40}" font-size="24" font-weight="700" fill="#a75d55" text-anchor="end">${rtl(esc(input.source || 'منبع ناشناس'))}</text>
  ${hasName ? `<text x="${textRight}" y="${nameY}" font-size="27" font-weight="700" fill="#8f1420" text-anchor="end">${rtl(esc(nameLines[0] || nameLine))}</text>` : ''}
  ${faSvg}`;

  const footerY = H - 34;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#8a5148" text-anchor="end">${rtl('رصدبان • ارسال فوری بدون وقفه')}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f1420"/><stop offset="1" stop-color="#c62b3a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf1f0"/>
  ${header}
  ${rowsSvg}
  ${footer}
</svg>`;
}

/** رندر کارت فوری به PNG — شکست هر مرحله → null (فراخواننده به گیف+کپشن برمی‌گردد) */
export async function renderBreakingCardPng(input: BreakingCardInput): Promise<CardPng | null> {
  try {
    const svg = makeBreakingCardSvg(input);
    if (!svg) return null;
    // سقف ارتفاع PNG — بلندتر از این بله رد می‌کند؛ متن کامل از مسیر گیف/متن می‌رود (نقد ۲۱ نوامبر)
    if (breakingPngTooTall(input.text || '', Boolean((input.faName || '').trim()))) return null;
    const sharp = (await import('sharp')).default;
    const png = await sharp(Buffer.from(svg), { density: renderDensityFor(W, breakingCardHeight(input.text || '', Boolean((input.faName || '').trim()))) }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

// ---------- بستهٔ فوری — همهٔ توییت‌های فوری چرخه در «یک» کارت/یک پیام ----------
// خواستهٔ کاربر (۱ دسامبر ۲۰۲۶ / ۱۰ آذر ۱۴۰۵): «الان چرا توییتهای اشخاص مهم جداجدا ارسال
// میشه؟ همرو تو یه پیام بفرست» — فوری‌های یک چرخه دیگر تک‌تک کارت جدا نمی‌گیرند؛ همهٔ
// مورد‌ها در یک کارت فوریِ چندموردی (همان پالت قرمز کم‌رنگ + چراغ گردان سربرگ) روی‌هم
// می‌آیند و «یک» پیام ارسال می‌شود. متن هر مورد کامل است (wrapFaFull — هیچ «…»).

/** یک مورد بستهٔ فوری — همان فیلدهای BreakingCardInput بدون تاریخ */
export interface BreakingBatchItem {
  /** منبع — «𝕏 Donald Trump» یا «🅣 Donald Trump (تروث‌سوشال)» */
  source: string;
  /** متن فارسی کامل مورد فوری */
  text: string;
  /** نام فارسی توییت‌کننده + مسئولیت — خط عنوان مورد */
  faName?: string;
}

export interface BreakingBatchInput {
  items: BreakingBatchItem[];
  /** تاریخ سه‌گانه — خط دوم سربرگ؛ اختیاری */
  date?: TripleDate;
}

/** بالشتک داخل جعبهٔ هر مورد (بالای خط منبع / زیر آخرین خط متن) */
const BR_ITEM_PAD_TOP = 14;
const BR_ITEM_PAD_BOTTOM = 30;
/** فاصلهٔ عمودی میان جعبه‌های موارد */
const BR_ITEM_GAP = 18;

/** ارتفاع جعبهٔ یک مورد بستهٔ فوری — منبع + (نام فارسی) + همهٔ خطوط متن کامل.
 *  خالص و تست‌پذیر؛ عین منطق تک‌کارت (breakingCardHeight) به‌اضافهٔ بالشتک جعبه. */
export function breakingBatchItemHeight(item: BreakingBatchItem): number {
  const text = stripCardEmoji((item.text || '').replace(/\s+/g, ' ').trim());
  const lines = text ? wrapFaFull(text, BR_CHARS_PER_LINE).length : 0;
  const hasName = Boolean((item.faName || '').trim());
  return BR_ITEM_PAD_TOP + BR_SOURCE_H + (hasName ? BR_NAME_H : 0) + Math.max(1, lines) * BR_LINE_H + BR_ITEM_PAD_BOTTOM;
}

/** ارتفاع کارت بستهٔ فوری — سربرگ + همهٔ جعبه‌ها + فاصله‌ها + پانوشت. خالص و تست‌پذیر.
 *  مورد تهی (متن خالی) نادیده گرفته می‌شود؛ صفر مورد → ۰ (کارت ساخته نمی‌شود). */
export function breakingBatchCardHeight(items: BreakingBatchItem[]): number {
  const clean = (items || []).filter((i) => (i.text || '').replace(/\s+/g, ' ').trim());
  if (clean.length === 0) return 0;
  return BR_HEADER_H + 14
    + clean.reduce((s, i) => s + breakingBatchItemHeight(i), 0)
    + (clean.length - 1) * BR_ITEM_GAP
    + BR_PAD_BOTTOM + FOOTER_H;
}

/** بستهٔ فوری برای PNG بیش از حد بلند است؟ — خالص و تست‌پذیر (همان سقف تک‌کارت بله) */
export function breakingBatchPngTooTall(items: BreakingBatchItem[]): boolean {
  return breakingBatchCardHeight(items) > BREAKING_PNG_MAX_HEIGHT;
}

/** ساخت SVG کارت بستهٔ فوری — خالص و تست‌پذیر.
 *  animFrame (اختیاری): شمارهٔ فریم ۰..BREAKING_CARD_GIF_FRAMES−۱ → چراغ گردان سربرگ
 *  می‌چرخد/می‌تپد (کارت متحرک). بدون آن → چراغ ساکن (فاز صفر). */
export function makeBreakingBatchSvg(input: BreakingBatchInput, animFrame?: number): string {
  const clean = (input.items || [])
    .map((i) => ({
      source: (i.source || '').replace(/\s+/g, ' ').trim() || 'منبع ناشناس',
      text: stripCardEmoji((i.text || '').replace(/\s+/g, ' ').trim()),
      faName: (i.faName || '').replace(/\s+/g, ' ').trim(),
    }))
    .filter((i) => i.text);
  if (clean.length === 0) return '';
  const H0 = breakingBatchCardHeight(input.items || []);
  // مربع ۱۰۸۰ (خواستهٔ ۱۱ دسامبر) — جعبه‌های کمتر با فاصلهٔ کشیده مربع را پر می‌کنند؛
  // بستهٔ بلندتر از مربع قد خودش را می‌گیرد («تا حد ممکن»)
  const H = squarePageHeight(H0, SQUARE);
  const gapExtra = H > H0 ? (H - H0) / (clean.length + 1) : 0;
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';
  const sirenCx = W - PAD - 50;
  const sirenCy = 82;
  const phase = animFrame === undefined ? 0 : ((animFrame % BREAKING_CARD_GIF_FRAMES) + BREAKING_CARD_GIF_FRAMES) % BREAKING_CARD_GIF_FRAMES / BREAKING_CARD_GIF_FRAMES;

  const header = `
  <rect width="${W}" height="${BR_HEADER_H}" fill="url(#hdr)"/>
  <text x="${W - PAD - 110}" y="76" font-size="46" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('فوری')}</text>
  <text x="${W - PAD - 110}" y="124" font-size="24" fill="#ffd9d5" text-anchor="end">${rtl(dateLine || 'رصدبان — خبر فوری')}</text>
  ${sirenSvg(sirenCx, sirenCy, phase)}`;

  const textRight = W - PAD - 28;
  let y = BR_HEADER_H + 14 + gapExtra / 2;
  const boxes = clean.map((it) => {
    const hasName = Boolean(it.faName);
    const boxH = breakingBatchItemHeight(it);
    const nameY = y + BR_ITEM_PAD_TOP + BR_SOURCE_H + 34;
    const faLines = wrapFaFull(it.text, BR_CHARS_PER_LINE);
    const faSvg = faLines
      .map((ln, j) => `<text x="${textRight}" y="${nameY + (hasName ? 38 : 6) + (j + 1) * BR_LINE_H}" font-size="27" fill="#571416" text-anchor="end">${rtl(esc(ln))}</text>`)
      .join('\n');
    const box = `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${boxH}" rx="14" fill="#fbdedb"/>
  <rect x="${PAD + 8}" y="${y + 10}" width="5" height="${boxH - 20}" rx="2.5" fill="#e5484d"/>
  <text x="${textRight}" y="${y + BR_ITEM_PAD_TOP + 40}" font-size="24" font-weight="700" fill="#a75d55" text-anchor="end">${rtl(esc(it.source))}</text>
  ${hasName ? `<text x="${textRight}" y="${nameY}" font-size="27" font-weight="700" fill="#8f1420" text-anchor="end">${rtl(esc(it.faName!))}</text>` : ''}
  ${faSvg}`;
    y += boxH + BR_ITEM_GAP + gapExtra;
    return box;
  }).join('\n');

  const footerY = H - 34;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#8a5148" text-anchor="end">${rtl(`رصدبان • ${faDigits(String(clean.length))} پیام فوری در یک بسته`)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f1420"/><stop offset="1" stop-color="#c62b3a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf1f0"/>
  ${header}
  ${boxes}
  ${footer}
</svg>`;
}

/** رندر کارت بستهٔ فوری به PNG — هم‌الگوی تک‌کارت؛ بلندتر از سقف بله → null صادقانه
 *  (فراخواننده به گیف مستقل + کپشن کامل و سپس متن کامل می‌رود — هیچ فوری‌ای گم نمی‌شود) */
export async function renderBreakingBatchCardPng(input: BreakingBatchInput): Promise<CardPng | null> {
  try {
    const svg = makeBreakingBatchSvg(input);
    if (!svg) return null;
    if (breakingBatchPngTooTall(input.items || [])) return null;
    const sharp = (await import('sharp')).default;
    const h = breakingBatchCardHeight(input.items || []);
    const png = await sharp(Buffer.from(svg), { density: renderDensityFor(W, h) }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

// ---------- کارت فوری متحرک — چراغ گردان «داخل خودِ خبر» (تک‌پیام) ----------

/** سقف حجم گیف کارت — بزرگ‌تر از این → null (فراخواننده به PNG ثابت برمی‌گردد) */
export const BREAKING_CARD_GIF_MAX_BYTES = 8_000_000;

/** سقف ارتفاع کارت برای نسخهٔ گیف متحرک — کارت بلندتر از این به PNG ثابت می‌رود
 *  (انکود گیف ۱۲فریمی از کارت خیلی بلند، سنگین و پُرحجم است؛ PNG همان متن کامل را در یک پیام می‌دهد) */
export const BREAKING_GIF_MAX_HEIGHT = 6000;

/** سقف ارتفاع PNG کارت فوری — نقد سخت‌گیرانهٔ ۲۱ نوامبر + تصحیح ممیزی ۲۷ نوامبر: سقف
 *  مجموع عرض+ارتفاع عکس بله (BALE_DIM_SUM_MAX = ۹۸۰۰px — نه ~۱۰٬۰۰۰ حدس‌زده‌شده) یعنی
 *  کارت ۱۰۸۰پیکسلی حداکثر ۹۸۰۰−۱۰۸۰ = ۸۷۲۰px ارتفاع دارد؛ پیش‌تر ۸۸۰۰ گذاشته بودیم و
 *  بلندترین PNG «پذیرفته‌شده» هنوز از سقف واقعی بله بالاتر بود و آپلودش می‌سوخت. بلندتر از
 *  این → null → فراخواننده به گیف مستقل + کپشن کامل و سپس متن کامل می‌رود — هیچ متنی گم نمی‌شود. */
export const BREAKING_PNG_MAX_HEIGHT = 8720;

/** کارت PNG فوری برای این متن بیش از حد بلند است؟ — خالص و تست‌پذیر */
export function breakingPngTooTall(text: string, hasName: boolean): boolean {
  return breakingCardHeight(text || '', hasName) > BREAKING_PNG_MAX_HEIGHT;
}

/** رندر کارت فوری به GIF متحرک — خود کارت (متن + سربرگ قرمز کم‌رنگ + چراغ گردان چرخان)
 *  در «یک» پیام ارسال می‌شود؛ دیگر گیفِ جدا + کارتِ جدا نیست (خواستهٔ کاربر ۲۰ نوامبر پنجم).
 *  هم‌الگوی renderBreakingGif (sharp خام + gifenc). شکست هر مرحله → null صادقانه.
 *  کارت خیلی بلند (متن کامل تروث‌سوشال چندصفحه‌ای) → null سریع → فراخواننده به PNG ثابت می‌رود. */
export async function renderBreakingCardGif(input: BreakingCardInput): Promise<CardPng | null> {
  try {
    const svg0 = makeBreakingCardSvg(input);
    if (!svg0) return null;
    const hasName = Boolean((input.faName || '').trim());
    if (breakingCardHeight(input.text || '', hasName) > BREAKING_GIF_MAX_HEIGHT) return null;
    const sharp = (await import('sharp')).default;
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const h0 = breakingCardHeight(input.text || '', hasName);
    // فریم‌های گیف سقف ۲× دارند (renderGifDensityFor) — ۳× فقط برای PNG؛ فریم ۳×ِ ۱۲گانه
    // حجم گیف را از سقف ۸MB می‌گذراند و متحرک‌بودن قربانی می‌شود (کیفیت ۲۵ نوامبر بدون
    // قربانی گیف)؛ کارت بلند → همان ۱×
    // ممیزی ۲۷ نوامبر — نردبان تطبیقی (هم‌الگوی radar/forecast-gif): پیش‌تر فقط یک تلاش
    // بود و گیفِ >۸MB کل مسیر متحرک را برای همیشه به PNG می‌کشت؛ حالا ۲×→۱٫۵×→۱× دوباره
    // انکود می‌شود و فقط از سقف واقعی عبور کند متحرک رها می‌شود.
    const { DENSITY_15X, DENSITY_1X } = await import('./render-scale');
    const ladder = [renderGifDensityFor(W, h0), DENSITY_15X, DENSITY_1X].filter((d, i, a) => a.indexOf(d) === i);
    for (const density of ladder) {
      const meta = await sharp(Buffer.from(svg0), { density }).metadata();
      if (!meta.width || !meta.height) return null;
      const encoder = GIFEncoder();
      for (let i = 0; i < BREAKING_CARD_GIF_FRAMES; i++) {
        const svg = makeBreakingCardSvg(input, i);
        const { data } = await sharp(Buffer.from(svg), { density }).raw().toBuffer({ resolveWithObject: true });
        const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        const palette = quantize(u8, 128);
        const index = applyPalette(u8, palette);
        encoder.writeFrame(index, meta.width, meta.height, { palette, delay: BREAKING_CARD_GIF_DELAY_MS });
      }
      encoder.finish();
      const gif = Buffer.from(encoder.bytes());
      if (gif.slice(0, 3).toString('latin1') !== 'GIF') continue;
      if (gif.length < 5000 || gif.length > BREAKING_CARD_GIF_MAX_BYTES) continue; // نردبان: تراکم پایین‌تر
      if (density !== ladder[0]) console.log(`🎞 گیف فوری در تراکم ${density} بازانکود شد (نسخهٔ ${ladder[0]} از سقف ${BREAKING_CARD_GIF_MAX_BYTES} گذشت)`);
      return { png: gif, width: meta.width, height: meta.height };
    }
    return null; // هر سه پله از سقف حجم گذشت — فراخواننده به PNG ثابت می‌رود (مسیر موجود)
  } catch {
    return null;
  }
}

/** رندر کارت بستهٔ فوری (چندموردی) به GIF متحرک — عین نردبان تک‌کارت؛
 *  کارت بلندتر از سقف گیف یا بیش از ۸MB → null (فراخواننده به PNG ثابت می‌رود). */
export async function renderBreakingBatchCardGif(input: BreakingBatchInput): Promise<CardPng | null> {
  try {
    const svg0 = makeBreakingBatchSvg(input);
    if (!svg0) return null;
    if (breakingBatchCardHeight(input.items || []) > BREAKING_GIF_MAX_HEIGHT) return null;
    const sharp = (await import('sharp')).default;
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const h0 = breakingBatchCardHeight(input.items || []);
    const { DENSITY_15X, DENSITY_1X } = await import('./render-scale');
    const ladder = [renderGifDensityFor(W, h0), DENSITY_15X, DENSITY_1X].filter((d, i, a) => a.indexOf(d) === i);
    for (const density of ladder) {
      const meta = await sharp(Buffer.from(svg0), { density }).metadata();
      if (!meta.width || !meta.height) return null;
      const encoder = GIFEncoder();
      for (let i = 0; i < BREAKING_CARD_GIF_FRAMES; i++) {
        const svg = makeBreakingBatchSvg(input, i);
        const { data } = await sharp(Buffer.from(svg), { density }).raw().toBuffer({ resolveWithObject: true });
        const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        const palette = quantize(u8, 128);
        const index = applyPalette(u8, palette);
        encoder.writeFrame(index, meta.width, meta.height, { palette, delay: BREAKING_CARD_GIF_DELAY_MS });
      }
      encoder.finish();
      const gif = Buffer.from(encoder.bytes());
      if (gif.slice(0, 3).toString('latin1') !== 'GIF') continue;
      if (gif.length < 5000 || gif.length > BREAKING_CARD_GIF_MAX_BYTES) continue; // نردبان: تراکم پایین‌تر
      if (density !== ladder[0]) console.log(`🎞 گیف بستهٔ فوری در تراکم ${density} بازانکود شد (نسخهٔ ${ladder[0]} از سقف ${BREAKING_CARD_GIF_MAX_BYTES} گذشت)`);
      return { png: gif, width: meta.width, height: meta.height };
    }
    return null; // هر سه پله از سقف حجم گذشت — فراخواننده به PNG ثابت می‌رود (مسیر موجود)
  } catch {
    return null;
  }
}

// ---------- بستهٔ «اخبار فوری شبانگاهی» — آلارم قرمز «ثابت» + زمینهٔ قرمز کم‌رنگ (۳ دسامبر؛
//             تغییر عنوان و دامنهٔ سه‌گانه — ۷ دسامبر ۲۰۲۶) ----------
// «عنوان این بخش به‌جای اخبار خاص: اخبار فوری شبانگاهی … بدون آلارم متحرک و به شکل آلارم
//  قرمر ثابت با پس زمینه قرمز کمرنگ» — هم‌هندسهٔ کامل کارت بستهٔ فوری (breakingBatchCardHeight /
//  breakingBatchPngTooTall مشترک‌اند؛ فقط عنوان «اخبار فوری شبانگاهی» و آلارم قرمز «ایستا» فرق
//  دارند — بدون پرتو چرخان و بدون تپش). نسخهٔ GIF متحرک به‌کلی حذف شد — کارت فقط PNG ثابت است.

/** آلارم قرمز ثابت سربرگ — هم‌الگوی گنبد sirenSvg اما «ایستا»: گنبد قرمز + قاعده + دو
 *  حلقهٔ هشدار ثابت دور گنبد؛ بدون پرتو چرخان، بدون تپش (خواستهٔ ۳ دسامبر: «بدون آلارم متحرک»). */
function sirenRedStaticSvg(cx: number, cy: number): string {
  const r = 34;
  const domeCy = cy - 8;
  return `
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.55).toFixed(1)}" fill="#e5484d" opacity="0.10"/>
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.32).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="3" opacity="0.35"/>
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.12).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="2.5" opacity="0.55"/>
  <ellipse cx="${cx}" cy="${cy + 16}" rx="${r * 1.25}" ry="7" fill="#ecc2bc"/>
  <rect x="${cx - r * 0.9}" y="${cy + 8}" width="${r * 1.8}" height="16" rx="6" fill="#f6d5cf" stroke="#c98d84" stroke-width="2"/>
  <radialGradient id="warDome" cx="0.5" cy="0.35" r="0.9">
    <stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#e5484d"/><stop offset="1" stop-color="#8f1420"/>
  </radialGradient>
  <circle cx="${cx}" cy="${domeCy}" r="${r}" fill="url(#warDome)"/>
  <ellipse cx="${cx - 10}" cy="${domeCy - 10}" rx="9" ry="5" fill="#ffe3e0" opacity="0.75"/>`;
}

/** ساخت SVG کارت بستهٔ «اخبار فوری شبانگاهی» (قرمز ثابت) — خالص و تست‌پذیر؛ هم‌هندسهٔ
 *  makeBreakingBatchSvg. آلارم ایستاست — هیچ پارامتر فریم/حرکتی ندارد. */
export function makeWarBatchSvg(input: BreakingBatchInput): string {
  const clean = (input.items || [])
    .map((i) => ({
      source: (i.source || '').replace(/\s+/g, ' ').trim() || 'منبع ناشناس',
      text: stripCardEmoji((i.text || '').replace(/\s+/g, ' ').trim()),
      faName: (i.faName || '').replace(/\s+/g, ' ').trim(),
    }))
    .filter((i) => i.text);
  if (clean.length === 0) return '';
  const H0 = breakingBatchCardHeight(input.items || []);
  // مربع ۱۰۸۰ (خواستهٔ ۱۱ دسامبر) — هم‌هندسهٔ بستهٔ فوری: فاصلهٔ کشیده تا مربع؛ بلندتر قد خودش
  const H = squarePageHeight(H0, SQUARE);
  const gapExtra = H > H0 ? (H - H0) / (clean.length + 1) : 0;
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';
  const sirenCx = W - PAD - 50;
  const sirenCy = 82;

  const header = `
  <rect width="${W}" height="${BR_HEADER_H}" fill="url(#warHdr)"/>
  <text x="${W - PAD - 110}" y="72" font-size="38" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('اخبار فوری شبانگاهی')}</text>
  <text x="${W - PAD - 110}" y="122" font-size="22" fill="#ffd9d5" text-anchor="end">${rtl(dateLine || 'رصدبان — اخبار فوری شبانگاهی')}</text>
  ${sirenRedStaticSvg(sirenCx, sirenCy)}`;

  const textRight = W - PAD - 28;
  let y = BR_HEADER_H + 14 + gapExtra / 2;
  const boxes = clean.map((it) => {
    const hasName = Boolean(it.faName);
    const boxH = breakingBatchItemHeight(it);
    const nameY = y + BR_ITEM_PAD_TOP + BR_SOURCE_H + 34;
    const faLines = wrapFaFull(it.text, BR_CHARS_PER_LINE);
    const faSvg = faLines
      .map((ln, j) => `<text x="${textRight}" y="${nameY + (hasName ? 38 : 6) + (j + 1) * BR_LINE_H}" font-size="27" fill="#571416" text-anchor="end">${rtl(esc(ln))}</text>`)
      .join('\n');
    const box = `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${boxH}" rx="14" fill="#fbdedb"/>
  <rect x="${PAD + 8}" y="${y + 10}" width="5" height="${boxH - 20}" rx="2.5" fill="#e5484d"/>
  <text x="${textRight}" y="${y + BR_ITEM_PAD_TOP + 40}" font-size="24" font-weight="700" fill="#a75d55" text-anchor="end">${rtl(esc(it.source))}</text>
  ${hasName ? `<text x="${textRight}" y="${nameY}" font-size="27" font-weight="700" fill="#8f1420" text-anchor="end">${rtl(esc(it.faName!))}</text>` : ''}
  ${faSvg}`;
    y += boxH + BR_ITEM_GAP + gapExtra;
    return box;
  }).join('\n');

  const footerY = H - 34;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#8a5148" text-anchor="end">${rtl(`رصدبان • ${faDigits(String(clean.length))} خبر فوری شبانگاهی در یک بسته`)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="warHdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f1420"/><stop offset="1" stop-color="#c62b3a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf1f0"/>
  ${header}
  ${boxes}
  ${footer}
</svg>`;
}

/** رندر کارت بستهٔ «اخبار فوری شبانگاهی» به PNG ثابت — هم‌نردبان فوری؛ بلندتر از سقف
 *  بله → null صادقانه (فراخواننده به آلارم ثابت مستقل + کپشن کامل و سپس متن کامل می‌رود —
 *  هیچ خبری گم نمی‌شود). */
export async function renderWarBatchCardPng(input: BreakingBatchInput): Promise<CardPng | null> {
  try {
    const svg = makeWarBatchSvg(input);
    if (!svg) return null;
    if (breakingBatchPngTooTall(input.items || [])) return null;
    const sharp = (await import('sharp')).default;
    const h = breakingBatchCardHeight(input.items || []);
    const png = await sharp(Buffer.from(svg), { density: renderDensityFor(W, h) }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}
