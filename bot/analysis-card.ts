/**
 * 🎨 پوستر اینفوگرافیک مربعی تحلیل‌ها — خواستهٔ کاربر ۱۰ دسامبر ۲۰۲۶ (هفتم):
 * «الآن تحلیلهای صبح و ظهر و ... فقط متن هستند، میخوام در قالب یه عکس با کیفیت و
 *  اینفوگرافیک بشه نه متن خالی — یعنی خلاصه برداری هوشمندانه، دسته بندی ساخت عکس»
 * + تکمیل ۱۱ دسامبر: «تحلیلها متنشون خوبه اما اینفوگرافیک نمیشه حسابشون کرد؛
 *  اینفوگرافیک باید مجموعه از متن و عکس و ... باشه مثه پوستر» + «ابعاد عکسها … تا حد
 *  ممکن مربعی باشه که بدون باز کردن هم محتواش معلوم باشد».
 *
 * یعنی هر تحلیل (سحرگاهی ۰۵ / صبحگاهی ۰۹ / ظهرگاهی ۱۳ / عصرگاهی ۱۷ / شامگاهی ۲۱)
 * به‌جای «کارت متنی»، «پوستر مربعی ۱۰۸۰×۱۰۸۰» می‌گیرد — مثل پوستر چاپی:
 *  • سربرگ پوستر: گرادیان + نشان قطبنما + سیلوئت نقشهٔ ایران (از IRAN_RINGS) + حلقه‌های رادار؛
 *  • چیپ طلایی «عنوان یک‌خطی» (خط 🧭 مدل) مثل تیتر پوستر؛
 *  • «کاشی‌های آماری» اینفوگرافیک — شمار بخش‌ها/بندها/منابع با ارقام درشت فارسی؛
 *  • هر بخش: روبان رنگی + نشان برداری (روزنامه/ذره‌بین/چشم/نمودار/کره) + شماره‌گذاری فارسی؛
 *  • روبان «منابع» فشرده پایین پوستر (بخش 🗞 منابع دیگر بخش متنی نمی‌گیرد)؛
 *  • دسته‌بندی رنگی (SECTION_ACCENTS) و خلاصه‌برداری در مرز جمله (smartTrimFa).
 *
 * مربع‌بودن (۱۱ دسامبر): صفحه‌بندیِ ارتفاعیِ ردیف‌محور — هر صفحه دقیقاً ۱۰۸۰×۱۰۸۰؛
 * محتوای بیشتر به صفحات بعدی می‌رود (پوستر چندبرگی)؛ نردبان فشردگی maxLines (۸→۳)
 * صفحات را زیر سقف نگه می‌دارد؛ عبور → [] صادقانه و فراخواننده به متن کامل می‌رود.
 * معماری عین بقیهٔ کارت‌ها: SVG راست‌به‌چپ خالص و تست‌پذیر → PNG با sharp در تراکم ۳×
 * (۳۲۴۰×۳۲۴۰ — تیز با زوم؛ کمتر از سقف مجموع ابعاد بله). فونت مشترک bot/card-font.ts.
 */
import { cutAtSentence } from './lang';
import { faDigits } from './daily';
import { wrapFaFull, stripCardEmoji, type CardPng } from './news-card';
import { renderDensityFor, BALE_DIM_SUM_MAX } from './render-scale';
import { SQUARE, squarePageHeight } from './square-fit';
import { FONT_FA } from './card-font';
import { IRAN_RINGS } from './iran-radar';
import { type TripleDate } from './calendar';

// ---------- پارس ساختار تحلیل — خالص و تست‌پذیر (دست‌نخورده از نسخهٔ پیش) ----------

/** یک بلوک تحلیل مدل — سربرگ (ایموجی + عنوان) + بندهای شماره‌دار/گلوله‌ای */
export interface AnalysisSection {
  /** متن سربرگ بدون ایموجی — «تحلیل»، «چشم‌انداز بازهٔ بعد»… */
  header: string;
  /** ایموجی سربرگ مدل — «🔍»، «🔮»… (روی پوستر نشان برداری جایگزین می‌شود) */
  icon?: string;
  /** بندهای بخش */
  items: string[];
}

/** تحلیل پارس‌شده — عنوان یک‌خطی (🧭) + بخش‌ها به ترتیب مدل */
export interface ParsedAnalysis {
  /** خط عنوان یک‌خطی — بی‌مقدار اگر مدل نداد */
  title?: string;
  sections: AnalysisSection[];
}

const EMOJI_LEAD_RE = /^([\u{E000}-\u{F8FF}\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]{1,4})\s*(.*)$/u;
const ITEM_RE = /^(?:[•\-\u2013\u2014*+]|\d{1,2}[.)،]|[۰-۹]{1,2}[.)،])\s*/;
/** سقف طول سربرگ بخش — بلندتر از این، خطِ محتوایی است نه سربرگ */
const HEADER_MAX_CHARS = 45;

/** پارس متن تحلیل مدل به عنوان + بخش‌ها — تابع خالص و تست‌پذیر.
 *  خطوط «•»، «۱.»، «1)»، «-» آغازگر بند؛ خط بدون نشان = پیوست به بند آخر.
 *  خط با ایموجیِ آغازینِ کوتاه (≤۴۵ نویسه) = سربرگ بخش؛ «🧭 …» = عنوان یک‌خطی؛
 *  «🗞 منابع: …» = بخش تک‌بندیِ منابع. */
export function parseAnalysisSections(text: string): ParsedAnalysis {
  const out: ParsedAnalysis = { sections: [] };
  const lines = (text || '').replace(/\r/g, '').split('\n');
  let cur: AnalysisSection | null = null;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const em = EMOJI_LEAD_RE.exec(line);
    const icon = em?.[1] || undefined;
    const rest = em ? (em[2] || '').trim() : '';
    if (icon && /^[🧭\u{1F9ED}]/u.test(icon)) {
      if (rest) out.title = rest;
      continue;
    }
    // «🗞 منابع: الف، ب» — بخش تک‌بندیِ منابع (پرامپت سحرگاهی)
    if (icon && /^منابع/.test(rest)) {
      cur = { header: 'منابع', icon, items: [rest.replace(/^منابع[:،\s]*/, '').trim()].filter(Boolean) };
      out.sections.push(cur);
      continue;
    }
    if (icon && rest && rest.length <= HEADER_MAX_CHARS && !ITEM_RE.test(rest)) {
      cur = { header: rest, icon, items: [] };
      out.sections.push(cur);
      continue;
    }
    if (ITEM_RE.test(line)) {
      const body = line.replace(ITEM_RE, '').trim();
      if (!body) continue;
      if (cur) cur.items.push(body);
      else { cur = { header: '', items: [body] }; out.sections.push(cur); }
      continue;
    }
    // ادامهٔ بند/سربرگ قبلی — بدون نشان
    if (cur && cur.items.length > 0) cur.items[cur.items.length - 1] += ` ${line}`;
    else if (cur && cur.header) cur.header = `${cur.header} ${line}`.slice(0, HEADER_MAX_CHARS + 12);
    else { cur = { header: '', items: [line] }; out.sections.push(cur); }
  }
  return out;
}

// ---------- خلاصه‌برداری هوشمندانه — مرز جمله، هرگز میان‌واژه ----------

/** بند را تا سقف نویسه در «مرز جمله» کوتاه می‌کند؛ کوتاه‌شدن را برمی‌گرداند. خالص. */
export function smartTrimFa(text: string, maxChars: number): { text: string; trimmed: boolean } {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (!t) return { text: '', trimmed: false };
  if (t.length <= maxChars) return { text: t, trimmed: false };
  const cut = cutAtSentence(t, maxChars).trim().replace(/[،؛:\s]+$/, '');
  if (cut.length >= t.length) return { text: t, trimmed: false };
  return { text: `${cut}…`, trimmed: true };
}

// ---------- هندسهٔ پوستر مربعی (۱۰۸۰×۱۰۸۰) — همه خالص و تست‌پذیر ----------

const W = SQUARE;
const PAGE_H = SQUARE;
/** سربرگ پوستر (صفحهٔ اول) — تیتر + تاریخ + نقشهٔ ایران */
const MAST_H = 198;
/** سربرگ نازک صفحات ادامه */
const MAST_LITE_H = 116;
const BODY_TOP = 12;
const PAD = 36;
const FOOTER_H = 62;
/** چیپ عنوان — پایه ۱خطی؛ هر خط اضافه ۴۴px */
const TITLE_BASE = 82;
const TITLE_LH = 44;
const TITLE_CHARS = 56;
const BANNER_H = 52;
/** نوار کاشی‌های آماری — عنصر اینفوگرافیک پوستر */
const STATS_H = 104;
const STATS_GAP = 12;
/** روبان منابع — پایه ۱خطی؛ هر خط اضافه ۴۰px */
const SRC_BASE = 58;
const SRC_LH = 40;
const SRC_CHARS = 62;
/** روبان سربرگ هر بخش + نشانهٔ برداری */
const RIBBON_H = 56;
const RIBBON_GAP = 8;
const SEC_PAD_T = 12;
const SEC_PAD_B = 16;
const SEC_GAP = 16;
/** ردیف بند — ارتفاع متغیر با خطوط واقعی */
export const ANALYSIS_LINE_H = 42;
export const ANALYSIS_CHARS_PER_LINE = 52;
const ROW_PAD = 24;
const ITEM_GAP = 10;

/** سقف صفحات هر پوستر — نردبان فشردگی نگهش می‌دارد؛ عبور → متن کامل صادقانه */
export const ANALYSIS_MAX_PAGES = 4;
/** پلهٔ کمینهٔ نردبان فشردگی — کمتر از این خوانایی قربانی مربع نمی‌شود */
const MIN_LINES_PER_ITEM = 3;

/** آکارد پالت — هر بخش یک رنگ اختصاصی (دسته‌بندی دیداری) */
const SECTION_ACCENTS = ['#5b74e0', '#22b586', '#e0a83a', '#c65fc0', '#e0684e', '#3ab0c6'] as const;

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

export interface AnalysisCardItem {
  text: string;
  /** شمارهٔ فارسی داخل چیپ — خالی = بند گلوله‌ای ساده */
  num?: string;
}

export interface AnalysisCardSection {
  header: string;
  icon?: string;
  items: AnalysisCardItem[];
}

export interface AnalysisCardInput {
  /** عنوان بخش — «تحلیل جامع صبحگاهی رصدبان» یا «خلاصه اخبار سحرگاهی» */
  headline: string;
  /** تاریخ سه‌گانه — خط دوم سربرگ */
  date?: TripleDate;
  /** عنوان یک‌خطی تحلیل (خط 🧭 مدل) — چیپ طلایی زیر سربرگ (تیتر پوستر) */
  analysisTitle?: string;
  /** بنر «📖 در جریان: … (قسمت ۳)» — روبان زیر چیپ عنوان */
  banner?: string;
  sections: AnalysisCardSection[];
  part?: { no: number; of: number };
  /** روبان منابع — توسط صفحه‌بندی از بخش «منابع» جدا می‌شود؛ سازندهٔ SVG هم خودش می‌شناسد */
  sourcesLine?: string;
}

// ---------- بلوک‌های سازنده — خالص ----------

/** شمار خطوط یک بند پس از wrap کامل و برش هوشمند در مرز جمله. خالص. */
export function analysisItemLines(text: string, maxLinesPerItem: number): string[] {
  const trimmed = smartTrimFa(text, maxLinesPerItem * ANALYSIS_CHARS_PER_LINE);
  return wrapFaFull(stripCardEmoji(trimmed.text), ANALYSIS_CHARS_PER_LINE).slice(0, maxLinesPerItem);
}

/** ارتفاع ردیف یک بند — خطوط واقعی + بالشتک درون‌ردیف. خالص. */
function analysisRowHeight(text: string, maxLinesPerItem: number): number {
  const lines = Math.max(1, analysisItemLines(text || '', maxLinesPerItem).length);
  return lines * ANALYSIS_LINE_H + ROW_PAD;
}

/** خط «منابع» از بخش‌های منبع مدل — نخستین بخش منابع؛ خالص. */
export function sourcesLineOf(sections: AnalysisCardSection[]): string {
  for (const s of sections || []) {
    if ((s.header || '').trim() === 'منابع' && s.items.length > 0) {
      return s.items.map((i) => stripCardEmoji(i.text || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('، ');
    }
  }
  return '';
}

/** بخش‌های بدنه — بخش «منابع» جدا می‌شود (روبان پایانی). خالص. */
export function bodySectionsOf(sections: AnalysisCardSection[]): AnalysisCardSection[] {
  return (sections || []).filter((s) => (s.header || '').trim() !== 'منابع' && s.items.length > 0);
}

/** ارتفاع چیپ عنوان — تا دو خط. خالص. */
function titleChipHeight(analysisTitle?: string): number {
  const lines = analysisTitle ? wrapFaFull(stripCardEmoji(analysisTitle), TITLE_CHARS).slice(0, 2) : [];
  return lines.length > 0 ? TITLE_BASE + (lines.length - 1) * TITLE_LH : 0;
}

/** ارتفاع روبان منابع — تا دو خط. خالص. */
function sourcesRibbonHeight(line?: string): number {
  if (!line) return 0;
  const lines = wrapFaFull(stripCardEmoji(line), SRC_CHARS).slice(0, 2);
  return lines.length > 0 ? SRC_BASE + (lines.length - 1) * SRC_LH : 0;
}

/** سربار ثابت هر صفحه — idx=۰ سربرگ پوستر + چیپ عنوان + بنر + کاشی‌های آماری دارد.
 *  خالص و تست‌پذیر. */
export function analysisPageFixed(input: AnalysisCardInput, idx: number): number {
  let f = (idx === 0 ? MAST_H : MAST_LITE_H) + BODY_TOP + FOOTER_H;
  if (idx === 0) {
    f += (input.analysisTitle ? titleChipHeight(input.analysisTitle) + RIBBON_GAP : 0)
      + (input.banner ? BANNER_H + RIBBON_GAP : 0)
      + STATS_H + STATS_GAP;
  }
  f += sourcesRibbonHeight(sourcesLineOf(input.sections)) > 0 || input.sourcesLine
    ? sourcesRibbonHeight(input.sourcesLine || sourcesLineOf(input.sections)) + RIBBON_GAP
    : 0;
  return f;
}

/** ظرفیت محتوایی هر صفحه — مربع منهای سربار ثابت همان صفحه. خالص. */
function analysisPageRoom(input: AnalysisCardInput, idx: number): number {
  return PAGE_H - analysisPageFixed(input, idx);
}

// ---------- صفحه‌بندی ردیف‌محور — هر صفحه دقیقاً مربع (خواستهٔ ۱۱ دسامبر) ----------

/** صفحه‌بندی بخش‌ها به صفحات مربعی — ردیف‌محور و «موزون» (خواستهٔ ۱۱ دسامبر: پوسترِ
 *  بدون‌بازکردن هم قابل‌فهم — هیچ صفحهٔ نیمه‌خالی یا لبه‌له‌شده):
 *  گذر ۱ همان پرکردنِ حداکثری است و «کمینهٔ شمار صفحات» (P) را می‌یابد؛
 *  گذر ۲ بار دیگر همان ردیف‌ها را با سقفِ «میانگین پرشدگی» می‌چیند تا همهٔ صفحات
 *  هم‌قد و پُر دیده شوند (صفحهٔ آخرِ خلوت ممنوع). سرریز صفحات → [] → نردبان فشردگی.
 *  روبان بخش در صفحهٔ ادامه با «(ادامه)» تکرار می‌شود؛ چیپ/بنر/کاشی‌ها فقط صفحهٔ اول.
 *  خروجی خالی یعنی بدون بخشِ بدنه — فراخواننده به متن کامل می‌رود. خالص و تست‌پذیر. */
export function paginateAnalysisSections(
  input: AnalysisCardInput,
  maxLinesPerItem: number,
  _maxHeight?: number,
  maxPages: number = ANALYSIS_MAX_PAGES,
): AnalysisCardInput[] {
  const body = bodySectionsOf(input.sections);
  if (body.length === 0) return [];
  const sourcesLine = sourcesLineOf(input.sections) || input.sourcesLine || '';
  const RIBBON = SEC_PAD_T + RIBBON_H + RIBBON_GAP;
  const roomOf = (idx: number) => analysisPageRoom({ ...input, sourcesLine }, Math.max(0, idx));

  // ردیف‌های تختِ کل بدنه — ترتیب حفظ می‌شود؛ «si» بخشِ مالک
  interface FlatRow { si: number; item: AnalysisCardItem; rowH: number }
  const flat: FlatRow[] = [];
  body.forEach((sec, si) => sec.items.forEach((item) => {
    flat.push({ si, item, rowH: analysisRowHeight(item.text || '', maxLinesPerItem) + ITEM_GAP });
  }));
  if (flat.length === 0) return [];

  /** استفادهٔ واقعی یک صفحه (ردیف‌ها + روبان‌های لازم در همین صفحه) — سنجهٔ توازن گذر ۲. خالص. */
  const usedOf = (rows: number[]): number => {
    let u = 0;
    let lastSi = -1;
    for (const r of rows) {
      const fr = flat[r]!;
      u += fr.rowH + (fr.si !== lastSi ? RIBBON : 0);
      lastSi = fr.si;
    }
    return u;
  };

  /** چیدن ردیف‌ها تا سقفِ استفادهٔ مجاز هر صفحه → صفحاتِ فهرستِ اندیس‌ها؛
   *  سرریز از maxPages → null. نخستین ردیف هر صفحه بی‌چون‌وچرا جا می‌شود. */
  const pack = (capOf: (pageIdx: number) => number): number[][] | null => {
    const pages: number[][] = [];
    let used = 0;
    let lastSi = -1;
    for (let r = 0; r < flat.length; r++) {
      const fr = flat[r]!;
      const cost = fr.rowH + (fr.si !== lastSi ? RIBBON : 0);
      const pageIdx = pages.length - 1;
      if (pages.length === 0 || used + cost > capOf(Math.max(0, pageIdx))) {
        if (pages.length >= maxPages) return null;
        pages.push([r]);
        used = fr.rowH + RIBBON; // ردیف نخستِ صفحهٔ تازه همیشه روبان دارد («(ادامه)» یا تازه)
        lastSi = fr.si;
        continue;
      }
      pages[pages.length - 1]!.push(r);
      used += cost;
      lastSi = fr.si;
    }
    return pages;
  };

  const finalize = (pages: number[][]): AnalysisCardInput[] => {
    const startedHeaders = new Set<string>();
    const of = pages.length;
    return pages.map((rows, i) => {
      const sections: AnalysisCardSection[] = [];
      let lastSi = -1;
      for (const r of rows) {
        const fr = flat[r]!;
        if (fr.si !== lastSi) {
          const sec = body[fr.si]!;
          const cont = startedHeaders.has(sec.header);
          sections.push({ header: cont ? `${sec.header} (ادامه)` : sec.header, icon: cont ? undefined : sec.icon, items: [fr.item] });
          if (!cont) startedHeaders.add(sec.header);
          lastSi = fr.si;
        } else {
          sections[sections.length - 1]!.items.push(fr.item);
        }
      }
      return {
        ...input,
        sections,
        part: of > 1 ? { no: i + 1, of } : undefined,
        analysisTitle: i === 0 ? input.analysisTitle : undefined,
        banner: i === 0 ? input.banner : undefined,
        sourcesLine: sourcesLine || undefined,
      };
    });
  };

  // گذر ۱ — سقف = ظرفیت واقعی هر صفحه → کمینهٔ شمار صفحات
  const full = pack((i) => roomOf(i));
  if (!full || full.length === 0) return [];
  if (full.length < 2) return finalize(full);

  // گذر ۲ — جست‌وجوی دودویی: «کوچک‌ترین سقفی» که همچنان ≤ P صفحه می‌ماند = موزون‌ترین
  // چیدمان (سقفِ ثابتِ میانگین می‌توانست با روبان‌های تکراریِ «(ادامه)» صفحات را زیاد کند).
  const roomMax = Math.max(roomOf(0), roomOf(1));
  let lo = roomMax * 0.4;
  let hi = roomMax;
  let bestPages = full;
  for (let k = 0; k < 8; k++) {
    const mid = (lo + hi) / 2;
    const pages = pack((i) => Math.min(roomOf(i), mid));
    if (pages && pages.length <= full.length) { bestPages = pages; hi = mid; }
    else lo = mid;
  }
  return finalize(bestPages);
}

// ---------- نشان‌های برداری بخش‌ها — بدون وابستگی به گلیف ایموجی سرور ----------

type GlyphKind = 'news' | 'search' | 'eye' | 'bars' | 'globe' | 'compass';

/** گونهٔ نشان بخش از سربرگ آن — خالص. */
export function sectionGlyphKind(header: string): GlyphKind {
  const h = (header || '').trim();
  if (/رویداد|خبر|گزارش/.test(h)) return 'news';
  if (/تحلیل|پیامد|بررس/.test(h)) return 'search';
  if (/چشم|آینده|سناریو|_outlook|پییش/.test(h) || /چشم‌?انداز/.test(h)) return 'eye';
  if (/روند|شاخص|نمودار/.test(h)) return 'bars';
  if (/منبع/.test(h)) return 'globe';
  return 'compass';
}

/** نشان برداری داخل دایرهٔ سفید — خط‌های هندسی با رنگ اکسنت. خالص. */
function glyphSvg(cx: number, cy: number, kind: GlyphKind, accent: string): string {
  const s = `stroke="${accent}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
  switch (kind) {
    case 'news':
      return `<rect x="${cx - 15}" y="${cy - 19}" width="30" height="38" rx="4" fill="#ffffff"/>`
        + `<line x1="${cx - 8}" y1="${cy - 9}" x2="${cx + 8}" y2="${cy - 9}" ${s}/>`
        + `<line x1="${cx - 8}" y1="${cy}" x2="${cx + 8}" y2="${cy}" ${s}/>`
        + `<line x1="${cx - 8}" y1="${cy + 9}" x2="${cx + 2}" y2="${cy + 9}" ${s}/>`;
    case 'search':
      return `<circle cx="${cx - 3}" cy="${cy - 3}" r="12" ${s}/>`
        + `<line x1="${cx + 6}" y1="${cy + 6}" x2="${cx + 15}" y2="${cy + 15}" ${s}/>`;
    case 'eye':
      return `<path d="M ${cx - 17} ${cy} Q ${cx} ${cy - 15} ${cx + 17} ${cy} Q ${cx} ${cy + 15} ${cx - 17} ${cy} Z" ${s}/>`
        + `<circle cx="${cx}" cy="${cy}" r="5.5" fill="${accent}"/>`;
    case 'bars':
      return `<rect x="${cx - 16}" y="${cy + 4}" width="8" height="14" rx="2" fill="${accent}"/>`
        + `<rect x="${cx - 4}" y="${cy - 3}" width="8" height="21" rx="2" fill="${accent}"/>`
        + `<rect x="${cx + 8}" y="${cy - 11}" width="8" height="29" rx="2" fill="${accent}"/>`;
    case 'globe':
      return `<circle cx="${cx}" cy="${cy}" r="15" ${s}/>`
        + `<ellipse cx="${cx}" cy="${cy}" rx="7" ry="15" ${s}/>`
        + `<line x1="${cx - 15}" y1="${cy}" x2="${cx + 15}" y2="${cy}" ${s}/>`;
    default:
      return `<circle cx="${cx}" cy="${cy}" r="16" ${s}/>`
        + `<path d="M ${cx - 9} ${cy + 6} L ${cx + 2} ${cy + 2} L ${cx + 9} ${cy - 7} L ${cx + 4} ${cy - 1} L ${cx - 4} ${cy - 2} Z" fill="${accent}"/>`;
  }
}

/** سیلوئت نقشهٔ ایران — مرز واقعی IRAN_RINGS در جعبهٔ داده‌شده؛ کم‌رنگ پوستری. خالص. */
export function iranSilhouettePaths(x0: number, y0: number, w: number, h: number): string {
  const minLon = 43, maxLon = 64, minLat = 24, maxLat = 41;
  return IRAN_RINGS.map((ring) => {
    const d = ring.map(([lon, lat], i) => {
      const x = x0 + ((lon - minLon) / (maxLon - minLon)) * w;
      const y = y0 + ((maxLat - lat) / (maxLat - minLat)) * h;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
    return `<path d="${d} Z"/>`;
  }).join(' ');
}

/** حلقه‌های رادار تزئینی — پشت سیلوئت. خالص. */
function radarRingsSvg(cx: number, cy: number, rMax: number): string {
  const out: string[] = [];
  for (let k = 1; k <= 3; k++) {
    out.push(`<circle cx="${cx}" cy="${cy}" r="${(rMax * k) / 3}" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="${(0.16 - k * 0.03).toFixed(2)}"/>`);
  }
  out.push(`<line x1="${cx - rMax}" y1="${cy}" x2="${cx + rMax}" y2="${cy}" stroke="#ffffff" stroke-width="1.5" opacity="0.10"/>`);
  out.push(`<line x1="${cx}" y1="${cy - rMax}" x2="${cx}" y2="${cy + rMax}" stroke="#ffffff" stroke-width="1.5" opacity="0.10"/>`);
  return out.join('\n  ');
}

// ---------- ساخت SVG پوستر — خالص و تست‌پذیر (بدون sharp) ----------

/** مقدار و برچسب کاشی آماری */
interface StatTile { value: string; label: string }

/** سه کاشی آماری پوستر — شمار بخش‌ها، شمار بندها و (منابع|صفحه|واژه‌ها). خالص. */
export function analysisStatTiles(input: AnalysisCardInput): StatTile[] {
  const body = bodySectionsOf(input.sections);
  const items = body.reduce((a, s) => a + s.items.length, 0);
  const sources = input.sourcesLine || sourcesLineOf(input.sections);
  let third: StatTile;
  if (sources) {
    third = { value: faDigits(String(sources.split(/[,،؛]/).filter((t) => t.trim()).length)), label: 'منابع' };
  } else if (input.part && input.part.of > 1) {
    third = { value: `${faDigits(String(input.part.no))}/${faDigits(String(input.part.of))}`, label: 'صفحه' };
  } else {
    const words = body.flatMap((s) => s.items).join(' ').split(/\s+/).filter(Boolean).length;
    third = { value: faDigits(String(words)), label: 'واژه‌ها' };
  }
  return [
    { value: faDigits(String(body.length)), label: 'بخش' },
    { value: faDigits(String(items)), label: 'بند' },
    third,
  ];
}

/** ساخت SVG پوستر مربعی تحلیل — ارتفاع دقیقاً ۱۰۸۰ (squarePageHeight). خالص و تست‌پذیر. */
export function makeAnalysisCardSvg(input: AnalysisCardInput, maxLinesPerItem = 8): string {
  const body = bodySectionsOf(input.sections).filter((s) => s.items.length > 0);
  const sourcesLine = (input.sourcesLine || sourcesLineOf(input.sections) || '').trim();
  if (body.length === 0) return '';

  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';
  const partLabel = input.part && input.part.of > 1 ? `بخش ${faDigits(String(input.part.no))} از ${faDigits(String(input.part.of))}` : '';
  const isCover = !(input.part && input.part.no > 1);

  // ---- قد طبیعی + توزیع فاصله برای مربع دقیق ----
  const titleLines = isCover && input.analysisTitle ? wrapFaFull(stripCardEmoji(input.analysisTitle), TITLE_CHARS).slice(0, 2) : [];
  const titleH = titleLines.length > 0 ? TITLE_BASE + (titleLines.length - 1) * TITLE_LH : 0;
  const srcH = sourcesLine ? sourcesRibbonHeight(sourcesLine) : 0;
  const rowsTotal = body.reduce((a, s) => a + s.items.length, 0);
  const secUsed = body.reduce((a, s) => a + SEC_PAD_T + RIBBON_H + RIBBON_GAP + s.items.length * ITEM_GAP + SEC_PAD_B, 0);
  const rowsUsed = body.reduce((acc, s) => acc + s.items.reduce((a, it) => a + analysisRowHeight(it.text || '', maxLinesPerItem), 0), 0);
  const naturalH = (isCover ? MAST_H : MAST_LITE_H) + BODY_TOP
    + (titleH ? titleH + RIBBON_GAP : 0)
    + (isCover && input.banner ? BANNER_H + RIBBON_GAP : 0)
    + (isCover ? STATS_H + STATS_GAP : 0)
    + secUsed + rowsUsed
    + (srcH ? srcH + RIBBON_GAP : 0)
    + FOOTER_H;
  const H = squarePageHeight(naturalH, PAGE_H);
  // فاصلهٔ اضافه — در شکاف‌های ردیف/بخش پخش می‌شود (پوستر نفس می‌کشد، نه نوار خالی).
  // شمار شکاف‌ها باید دقیقاً همان جاهایی باشد که در حلقهٔ رسم gapExtra می‌افزایند —
  // کم‌شمردن، ردیف آخر را از سرریزِ قدِ مربع به زیر روبان منابع می‌راند (نقد بصری ۱۱ دسامبر).
  const slack = H - naturalH;
  const gapSlots = (titleLines.length > 0 ? 1 : 0)
    + (isCover && input.banner ? 1 : 0)
    + (isCover ? 1 : 0)
    + body.reduce((a, s) => a + 1 + s.items.length + 1, 0);
  const gapExtra = slack > 0 ? slack / gapSlots : 0;

  // ---- سربرگ ----
  const mastH = isCover ? MAST_H : MAST_LITE_H;
  let mast = `
  <rect width="${W}" height="${mastH}" fill="url(#mast)"/>
  <circle cx="${W - 118}" cy="${mastH / 2}" r="72" fill="#ffffff" opacity="0.06"/>`;
  if (isCover) {
    mast += `
  ${radarRingsSvg(150, 92, 92)}
  <g opacity="0.9">${iranSilhouettePaths(66, 30, 170, 150).replace(/<path /g, '<path fill="#f7d788" fill-opacity="0.14" stroke="#f7d788" stroke-opacity="0.38" stroke-width="2" ')}</g>
  <circle cx="${W - PAD - 36}" cy="64" r="30" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
  <path d="M ${W - PAD - 36} 40 L ${W - PAD - 24} 58 L ${W - PAD - 36} 62 L ${W - PAD - 48} 58 Z" fill="#f7d788"/>
  <path d="M ${W - PAD - 36} 88 L ${W - PAD - 24} 70 L ${W - PAD - 36} 66 L ${W - PAD - 48} 70 Z" fill="#ffffff" opacity="0.8"/>
  <text x="${W - PAD - 92}" y="74" font-size="41" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(input.headline.slice(0, 42)))}</text>
  <text x="${W - PAD - 92}" y="118" font-size="24" fill="#d8dcf5" text-anchor="end">${rtl(esc(dateLine || 'تحلیل — بدون رویدادسازی'))}</text>
  ${partLabel ? `<rect x="${W - PAD - 180}" y="${mastH - 46}" width="180" height="36" rx="18" fill="#f7d788" opacity="0.16"/><text x="${W - PAD - 90}" y="${mastH - 21}" font-size="22" font-weight="700" fill="#f7d788" text-anchor="middle">${rtl(esc(partLabel))}</text>` : ''}`;
  } else {
    mast += `
  <text x="${W - PAD}" y="52" font-size="30" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(input.headline.slice(0, 44)))}</text>
  <text x="${W - PAD}" y="92" font-size="22" fill="#d8dcf5" text-anchor="end">${rtl(esc([dateLine, partLabel].filter(Boolean).join(' • ')))}</text>`;
  }

  // ---- بدنه ----
  let y = mastH + BODY_TOP;
  let inner = '';

  if (titleLines.length > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${titleH}" rx="16" fill="#0d1740" stroke="#f7d788" stroke-opacity="0.35" stroke-width="1.5"/>
  <rect x="${W - PAD - 12}" y="${y + 12}" width="6" height="${titleH - 24}" rx="3" fill="#f7d788"/>
  ${titleLines.map((ln, j) => `<text x="${W - PAD - 36}" y="${y + 46 + j * TITLE_LH}" font-size="31" font-weight="700" fill="#f7f0d9" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
    y += titleH + RIBBON_GAP + gapExtra;
  }
  if (isCover && input.banner) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${BANNER_H}" rx="12" fill="#fdf3d7"/>
  <text x="${W - PAD - 20}" y="${y + 34}" font-size="25" font-weight="700" fill="#8a5a12" text-anchor="end">${rtl(esc(stripCardEmoji(input.banner).slice(0, 72)))}</text>`;
    y += BANNER_H + RIBBON_GAP + gapExtra;
  }
  if (isCover) {
    const tiles = analysisStatTiles({ ...input, sourcesLine });
    const tileW = (W - PAD * 2 - 2 * 14) / 3;
    inner += `
  ${tiles.map((t, i) => {
    const tx = W - PAD - i * (tileW + 14);
    return `<rect x="${(tx - tileW).toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${STATS_H}" rx="14" fill="#ffffff" opacity="0.07"/>
  <rect x="${(tx - tileW).toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${STATS_H}" rx="14" fill="none" stroke="${SECTION_ACCENTS[i % SECTION_ACCENTS.length]}" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="${(tx - tileW / 2).toFixed(1)}" y="${y + 56}" font-size="44" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(esc(t.value))}</text>
  <text x="${(tx - tileW / 2).toFixed(1)}" y="${y + 88}" font-size="22" fill="#aab6e8" text-anchor="middle">${rtl(esc(t.label))}</text>`;
  }).join('\n  ')}`;
    y += STATS_H + STATS_GAP + gapExtra;
  }

  body.forEach((sec, si) => {
    const accent = SECTION_ACCENTS[si % SECTION_ACCENTS.length]!;
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${RIBBON_H}" rx="14" fill="${accent}"/>
  <circle cx="${W - PAD - 40}" cy="${y + RIBBON_H / 2}" r="26" fill="#ffffff"/>
  ${glyphSvg(W - PAD - 40, y + RIBBON_H / 2, sectionGlyphKind(sec.header), accent)}
  <text x="${W - PAD - 84}" y="${y + RIBBON_H / 2 + 11}" font-size="30" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(stripCardEmoji(sec.header).slice(0, 40)))}</text>
  <rect x="${PAD + 12}" y="${y + RIBBON_H / 2 - 3}" width="${W - PAD * 2 - 84 - 120}" height="6" rx="3" fill="#ffffff" opacity="0.25"/>`;
    y += SEC_PAD_T + RIBBON_H + RIBBON_GAP + gapExtra;
    sec.items.forEach((it, ii) => {
      const lines = analysisItemLines(it.text || '', maxLinesPerItem);
      const rowH = lines.length * ANALYSIS_LINE_H + ROW_PAD;
      inner += `
  <rect x="${PAD + 8}" y="${y}" width="${W - PAD * 2 - 16}" height="${rowH}" rx="12" fill="${ii % 2 === 0 ? '#f6f8ff' : '#eef1fb'}"/>
  <rect x="${W - PAD - 14}" y="${y + 8}" width="5" height="${rowH - 16}" rx="2.5" fill="${accent}" opacity="0.85"/>`;
      if (it.num) {
        inner += `
  <circle cx="${W - PAD - 46}" cy="${y + rowH / 2}" r="21" fill="${accent}" opacity="0.14"/>
  <text x="${W - PAD - 46}" y="${y + rowH / 2 + 9}" font-size="24" font-weight="700" fill="${accent}" text-anchor="middle">${rtl(esc(it.num))}</text>`;
      }
      const textRight = W - PAD - (it.num ? 84 : 40);
      inner += `\n  ${lines.map((ln, j) => `<text x="${textRight}" y="${y + 34 + j * ANALYSIS_LINE_H}" font-size="26" fill="#242c55" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
      y += rowH + ITEM_GAP + gapExtra;
    });
    y += SEC_PAD_B + gapExtra;
  });

  // ---- روبان منابع + پانوشت ----
  let tail = '';
  if (srcH > 0) {
    const srcLines = wrapFaFull(stripCardEmoji(sourcesLine), SRC_CHARS).slice(0, 2);
    const srcY = H - FOOTER_H - srcH - 8;
    tail += `
  <rect x="${PAD}" y="${srcY}" width="${W - PAD * 2}" height="${srcH}" rx="12" fill="#f7d788" opacity="0.10"/>
  <rect x="${PAD}" y="${srcY}" width="${W - PAD * 2}" height="${srcH}" rx="12" fill="none" stroke="#f7d788" stroke-opacity="0.4" stroke-width="1.5"/>
  <circle cx="${W - PAD - 34}" cy="${srcY + srcH / 2}" r="17" fill="#ffffff" opacity="0.9"/>
  ${glyphSvg(W - PAD - 34, srcY + srcH / 2, 'globe', '#8a6a12')}
  ${srcLines.map((ln, j) => `<text x="${W - PAD - 64}" y="${srcY + 37 + j * SRC_LH}" font-size="25" font-weight="700" fill="#f7d788" text-anchor="end">${rtl(esc(`منابع: ${ln}`))}</text>`).join('\n  ')}`;
  }
  tail += `
  <text x="${W - PAD}" y="${H - 22}" font-size="20" fill="#8f9bd0" text-anchor="end">${rtl('رصدبان • تحلیل در قالب اینفوگرافیک')}</text>
  <text x="${PAD}" y="${H - 22}" font-size="20" fill="#8f9bd0" text-anchor="start">${rtl(input.headline.slice(0, 34))}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="mast" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101c4a"/><stop offset="1" stop-color="#4356b8"/>
    </linearGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a1128"/><stop offset="1" stop-color="#16204d"/>
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill="#ffffff" opacity="0.05"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  ${mast}
  ${inner}
  ${tail}
</svg>`;
}

// ---------- رندر PNG — شکست هر مرحله → [] (فراخواننده به پیام متنی برمی‌گردد) ----------

function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** یک تحلیل مدل → پوستر(های) PNG مربعی — نردبان فشردگی (maxLines ۸→۳) صفحات را زیر
 *  سقف نگه می‌دارد؛ عبور یا شکست رندر → [] صادقانه (فراخواننده به متن کامل می‌رود). */
export async function renderAnalysisCardPages(input: AnalysisCardInput, opts: { maxLinesPerItem?: number; maxPages?: number } = {}): Promise<CardPng[]> {
  try {
    const maxPages = opts.maxPages ?? ANALYSIS_MAX_PAGES;
    let lines = opts.maxLinesPerItem ?? 8;
    if (lines < MIN_LINES_PER_ITEM) lines = MIN_LINES_PER_ITEM;
    let pages = paginateAnalysisSections(input, lines, PAGE_H, maxPages);
    while ((pages.length === 0 || pages.length > maxPages) && lines > MIN_LINES_PER_ITEM) {
      lines--;
      pages = paginateAnalysisSections(input, lines, PAGE_H, maxPages);
    }
    if (pages.length === 0 || pages.length > maxPages) return [];
    const out: CardPng[] = [];
    for (const page of pages) {
      const svg = makeAnalysisCardSvg(page, lines);
      if (!svg) continue;
      const d = svgDimsOf(svg);
      if (d && d.w + d.h > BALE_DIM_SUM_MAX) continue;
      const sharp = (await import('sharp')).default;
      const png = await sharp(Buffer.from(svg), { density: d ? renderDensityFor(d.w, d.h) : 72 }).png().toBuffer();
      const meta = await sharp(png).metadata();
      if (!meta.width || !meta.height || png.length < 5000) continue;
      out.push({ png, width: meta.width, height: meta.height });
    }
    return out.length === pages.length ? out : []; // همهٔ صفحات یا هیچ — تحلیل نیم‌کاره نمی‌رود
  } catch {
    return [];
  }
}
