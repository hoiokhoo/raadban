/**
 * 🎨 کارت اینفوگرافیک تحلیل‌ها — خواستهٔ کاربر ۱۰ دسامبر ۲۰۲۶ (هفتم):
 * «الآن تحلیلهای صبح و ظهر و ... فقط متن هستند، میخوام در قالب یه عکس با کیفیت و
 *  اینفوگرافیک بشه نه متن خالی — یعنی خلاصه برداری هوشمندانه، دسته بندی ساخت عکس».
 *
 * یعنی: پنج بخش تحلیلی (سحرگاهی ۰۵ / صبحگاهی ۰۹ / ظهرگاهی ۱۳ / عصرگاهی ۱۷ / شامگاهی ۲۱)
 * به‌جای پیام متنی خام، «یک تصویر اینفوگرافیک راست‌به‌چپ» با کیفیت بالا می‌گیرند:
 *  • سربرگ گرادیانی + عنوان یک‌خطیِ تحلیل (خط 🧭 مدل) + تاریخ سه‌گانه؛
 *  • «دسته‌بندی» — هر بخش متن مدل (📌 رویدادها، 🔍 تحلیل، 🔮 چشم‌انداز، 📈 روندها…) یک
 *    بلوک رنگی مستقل با شماره‌گذاری فارسی و نوار کناری اختصاصی؛
 *  • «خلاصه‌برداری هوشمندانه» — بندهای بلندتر از سقف، در مرز جمله (cutAtSentence) کوتاه
 *    می‌شوند — هرگز میان‌واژه؛ و صفحه‌بندی ارتفاعی (سقف ۲۱۰۰px هر صفحه) — هیچ بریدگیِ بی‌صدا؛
 *  • پانوشت 🧷 (حافظهٔ بازهٔ بعد) از پیش جدا شده و هرگز روی کارت نمی‌آید.
 *
 * معماری عین بقیهٔ کارت‌ها: SVG راست‌به‌چپ خالص و تست‌پذیر → PNG با sharp در تراکم ۳×
 * (bot/render-scale.ts)؛ شکست رندر → [] صادقانه و فراخواننده به پیام متنی پیشین
 * برمی‌گردد — هیچ تحلیلی گم نمی‌شود. فونت مشترک bot/card-font.ts.
 */
import { cutAtSentence } from './lang';
import { faDigits } from './daily';
import { wrapFaFull, stripCardEmoji, type CardPng } from './news-card';
import { renderDensityFor, BALE_DIM_SUM_MAX } from './render-scale';
import { FONT_FA } from './card-font';
import { type TripleDate } from './calendar';

// ---------- پارس ساختار تحلیل — خالص و تست‌پذیر ----------

/** یک بلوک تحلیل مدل — سربرگ (ایموجی + عنوان) + بندهای شماره‌دار/گلوله‌ای */
export interface AnalysisSection {
  /** متن سربرگ بدون ایموجی — «تحلیل»، «چشم‌انداز بازهٔ بعد»… */
  header: string;
  /** ایموجی سربرگ مدل — «🔍»، «🔮»… */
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

// ---------- هندسه کارت ----------

const W = 1080;
export const ANALYSIS_HEADER_H = 208;
const FOOTER_H = 84;
const PAD = 36;
const SEC_PAD_X = 24;
const SEC_PAD_TOP = 18;
const SEC_PAD_BOTTOM = 20;
const ITEM_GAP = 12;
const TITLE_CHIP_BASE = 74;
const BANNER_H = 56;
export const ANALYSIS_LINE_H = 41;
export const ANALYSIS_CHARS_PER_LINE = 52;
const NUM_W = 56;
/** سقف ارتفاع هر صفحه کارت تحلیل — مثل کارت متن کامل (۲۱۰۰px در تراکم ۳× جا می‌شود) */
export const ANALYSIS_PAGE_MAX_HEIGHT = 2100;
/** سقف صفحات هر تحلیل — عبور از آن → رندر بازگشت خالی و فراخواننده به متن کامل می‌رود */
export const ANALYSIS_MAX_PAGES = 3;

/** آکارد پالت — هر بخش یک رنگ اختصاصی (دسته‌بندی دیداری خواستهٔ کاربر) */
const SECTION_ACCENTS = ['#4356b8', '#0f8a5f', '#b8860b', '#8a2d8a', '#c2452d', '#2d7f8a'] as const;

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
  /** عنوان یک‌خطی تحلیل (خط 🧭 مدل) — چیپ زیر سربرگ */
  analysisTitle?: string;
  /** بنر «📖 در جریان: … (قسمت ۳)» — زیر سربرگ */
  banner?: string;
  sections: AnalysisCardSection[];
  part?: { no: number; of: number };
}

/** شمار خطوط یک بند پس از wrap کامل و برش هوشمند در مرز جمله. خالص. */
export function analysisItemLines(text: string, maxLinesPerItem: number): string[] {
  const trimmed = smartTrimFa(text, maxLinesPerItem * ANALYSIS_CHARS_PER_LINE);
  return wrapFaFull(stripCardEmoji(trimmed.text), ANALYSIS_CHARS_PER_LINE).slice(0, maxLinesPerItem);
}

/** ارتفاع بدنهٔ یک بخش — سربرگ + بندها (پس از شمارش wrap کامل). خالص. */
export function analysisSectionHeight(sec: AnalysisCardSection, maxLinesPerItem: number): number {
  if (sec.items.length === 0) return 0;
  let h = SEC_PAD_TOP + 44 + SEC_PAD_BOTTOM;
  for (const it of sec.items) {
    const lines = Math.max(1, analysisItemLines(it.text || '', maxLinesPerItem).length);
    h += lines * ANALYSIS_LINE_H + 22 + ITEM_GAP;
  }
  return h;
}

/** سربار ثابت صفحه — idx=۰ چیپ/بنر هم دارد. خالص. */
export function analysisPageFixed(input: AnalysisCardInput, idx: number): number {
  let f = ANALYSIS_HEADER_H + 18 + FOOTER_H;
  if (idx === 0) f += (input.analysisTitle ? TITLE_CHIP_BASE + 10 : 0) + (input.banner ? BANNER_H + 10 : 0);
  return f;
}

/** صفحه‌بندی بخش‌ها — بخشِ بلندتر از صفحهٔ کامل با سربرگ «(ادامه)» شکسته می‌شود؛
 *  بخش‌ها حریصانه در صفحات می‌نشینند. خالص و تست‌پذیر. */
export function paginateAnalysisSections(
  input: AnalysisCardInput,
  maxLinesPerItem: number,
  maxHeight: number = ANALYSIS_PAGE_MAX_HEIGHT,
  maxPages: number = ANALYSIS_MAX_PAGES,
): AnalysisCardInput[] {
  const itemHOf = (it: AnalysisCardItem): number => Math.max(1, analysisItemLines(it.text || '', maxLinesPerItem).length) * ANALYSIS_LINE_H + 22 + ITEM_GAP;
  const secHOf = (items: AnalysisCardItem[]): number => SEC_PAD_TOP + 44 + SEC_PAD_BOTTOM + items.reduce((a, it) => a + itemHOf(it), 0);

  // ۱) بخش‌های بلندتر از صفحهٔ کامل → چند تکه با سربرگ «(ادامه)»
  const expanded: AnalysisCardSection[] = [];
  for (const sec of input.sections) {
    if (sec.items.length === 0) continue;
    const room0 = maxHeight - analysisPageFixed(input, 0);
    if (secHOf(sec.items) <= room0) { expanded.push(sec); continue; }
    let rest = [...sec.items];
    let k = 0;
    while (rest.length > 0) {
      let h = SEC_PAD_TOP + 44 + SEC_PAD_BOTTOM;
      const take: AnalysisCardItem[] = [];
      for (const it of rest) {
        const ih = itemHOf(it);
        if (h + ih > room0 && take.length > 0) break;
        take.push(it);
        h += ih;
      }
      if (take.length === 0) { take.push(rest.shift()!); } else { rest = rest.slice(take.length); }
      expanded.push({ header: k === 0 ? sec.header : `${sec.header} (ادامه)`, icon: k === 0 ? sec.icon : undefined, items: take });
      k++;
    }
  }

  // ۲) بسته‌بندی حریصانهٔ بخش‌های کامل در صفحات
  const pages: AnalysisCardSection[][] = [];
  let cur: AnalysisCardSection[] = [];
  let used = 0;
  for (const sec of expanded) {
    const sh = secHOf(sec.items);
    if (cur.length > 0 && used + sh > maxHeight - analysisPageFixed(input, pages.length)) {
      pages.push(cur);
      cur = [];
      used = 0;
    }
    const room = maxHeight - analysisPageFixed(input, pages.length);
    if (cur.length === 0 && sh > room) {
      // تک‌بخشی که حتی در صفحهٔ تازه جا نمی‌شود — اجباری می‌آید (پارس برش صفحه‌ای کرده)
      pages.push([sec]);
      continue;
    }
    cur.push(sec);
    used += sh;
  }
  if (cur.length > 0) pages.push(cur);

  const of = pages.length;
  if (of === 0) return [];
  return pages.map((sections, i) => ({
    ...input,
    sections,
    part: of > 1 ? { no: i + 1, of } : undefined,
    analysisTitle: i === 0 ? input.analysisTitle : undefined,
    banner: i === 0 ? input.banner : undefined,
  }));
}

// ---------- ساخت SVG — خالص و تست‌پذیر (بدون sharp) ----------

export function makeAnalysisCardSvg(input: AnalysisCardInput, maxLinesPerItem = 8): string {
  const sections = input.sections.filter((s) => s.items.length > 0);
  if (sections.length === 0) return '';
  const H = ANALYSIS_HEADER_H + 18
    + (input.analysisTitle ? TITLE_CHIP_BASE + 10 : 0)
    + (input.banner ? BANNER_H + 10 : 0)
    + sections.reduce((a, s) => a + analysisSectionHeight(s, maxLinesPerItem), 0)
    + FOOTER_H;
  if (H > 3600) return ''; // کارتِ فرافراطی (سقف سخت بله) — فراخواننده به متن کامل می‌رود

  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : 'تحلیل — بدون رویدادسازی';
  const partLabel = input.part && input.part.of > 1 ? ` — بخش ${faDigits(String(input.part.no))} از ${faDigits(String(input.part.of))}` : '';

  const header = `
  <rect width="${W}" height="${ANALYSIS_HEADER_H}" fill="url(#hdr)"/>
  <circle cx="${PAD + 62}" cy="${ANALYSIS_HEADER_H / 2}" r="44" fill="#ffffff" opacity="0.10"/>
  <circle cx="${PAD + 62}" cy="${ANALYSIS_HEADER_H / 2}" r="30" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.55"/>
  <path d="M ${PAD + 62} ${ANALYSIS_HEADER_H / 2 - 22} L ${PAD + 62 + 10} ${ANALYSIS_HEADER_H / 2 - 6} L ${PAD + 62} ${ANALYSIS_HEADER_H / 2 - 1} L ${PAD + 62 - 10} ${ANALYSIS_HEADER_H / 2 - 6} Z" fill="#f7d788"/>
  <path d="M ${PAD + 62} ${ANALYSIS_HEADER_H / 2 + 22} L ${PAD + 62 + 10} ${ANALYSIS_HEADER_H / 2 + 6} L ${PAD + 62} ${ANALYSIS_HEADER_H / 2 + 1} L ${PAD + 62 - 10} ${ANALYSIS_HEADER_H / 2 + 6} Z" fill="#ffffff" opacity="0.85"/>
  <text x="${W - PAD}" y="92" font-size="40" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(input.headline))}</text>
  <text x="${W - PAD}" y="144" font-size="24" fill="#d8dcf5" text-anchor="end">${rtl(esc(`${dateLine}${partLabel}`))}</text>`;

  let y = ANALYSIS_HEADER_H + 18;
  let body = '';

  if (input.analysisTitle) {
    const chipLines = wrapFaFull(stripCardEmoji(input.analysisTitle), 58);
    const chipH = Math.max(TITLE_CHIP_BASE, 34 + chipLines.length * ANALYSIS_LINE_H - 6);
    body += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${chipH}" rx="16" fill="#101c4a"/>
  <rect x="${W - PAD - 10}" y="${y + 10}" width="6" height="${chipH - 20}" rx="3" fill="#f7d788"/>
  ${chipLines.map((ln, j) => `<text x="${W - PAD - 34}" y="${y + 44 + j * ANALYSIS_LINE_H}" font-size="28" font-weight="700" fill="#f7f0d9" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
    y += chipH + 10;
  }
  if (input.banner) {
    body += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${BANNER_H}" rx="12" fill="#fdf3d7"/>
  <text x="${W - PAD - 20}" y="${y + 36}" font-size="25" font-weight="700" fill="#8a5a12" text-anchor="end">${rtl(esc(input.banner.slice(0, 72)))}</text>`;
    y += BANNER_H + 10;
  }

  sections.forEach((sec, si) => {
    const accent = SECTION_ACCENTS[si % SECTION_ACCENTS.length]!;
    const secH = analysisSectionHeight(sec, maxLinesPerItem);
    body += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${secH - 8}" rx="16" fill="#f4f6fd"/>
  <rect x="${W - PAD - 8}" y="${y + 10}" width="6" height="${secH - 28}" rx="3" fill="${accent}"/>
  <text x="${W - PAD - SEC_PAD_X}" y="${y + SEC_PAD_TOP + 30}" font-size="30" font-weight="700" fill="${accent}" text-anchor="end">${rtl(esc(`${sec.icon ? `${sec.icon} ` : ''}${sec.header}`))}</text>`;
    let iy = y + SEC_PAD_TOP + 44;
    sec.items.forEach((it, ii) => {
      const lines = analysisItemLines(it.text || '', maxLinesPerItem);
      const rowH = lines.length * ANALYSIS_LINE_H + 22;
      body += `
  <rect x="${PAD + SEC_PAD_X - 10}" y="${iy}" width="${W - PAD * 2 - SEC_PAD_X * 2 + 20}" height="${rowH}" rx="12" fill="${ii % 2 === 0 ? '#ffffff' : '#f7f8fd'}" stroke="#e3e7f6" stroke-width="1"/>`;
      if (it.num) {
        body += `
  <circle cx="${PAD + SEC_PAD_X + NUM_W / 2 - 10}" cy="${iy + rowH / 2}" r="20" fill="${accent}" opacity="0.14"/>
  <text x="${PAD + SEC_PAD_X + NUM_W / 2 - 10}" y="${iy + rowH / 2 + 9}" font-size="24" font-weight="700" fill="${accent}" text-anchor="middle">${rtl(esc(it.num))}</text>`;
      }
      const textRight = W - PAD - SEC_PAD_X - (it.num ? NUM_W : 0);
      body += `\n  ${lines.map((ln, j) => `<text x="${textRight}" y="${iy + 34 + j * ANALYSIS_LINE_H}" font-size="26" fill="#242c55" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
      iy += rowH + ITEM_GAP;
    });
    y += secH;
  });

  const footerY = H - 30;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#6a74a8" text-anchor="end">${rtl('رصدبان • تحلیل در قالب اینفوگرافیک')}</text>
  <text x="${PAD}" y="${footerY}" font-size="20" fill="#6a74a8" text-anchor="start">${rtl(input.headline.slice(0, 34))}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101c4a"/><stop offset="1" stop-color="#4356b8"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#eef1fb"/>
  ${header}
  ${body}
  ${footer}
</svg>`;
}

// ---------- رندر PNG — شکست هر مرحله → [] (فراخواننده به پیام متنی برمی‌گردد) ----------

function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** یک تحلیل مدل → کارت(های) PNG — صفحه‌بندی درونی؛ خروجی خالی یعنی رندر ناموفق/سرریز صفحات */
export async function renderAnalysisCardPages(input: AnalysisCardInput, opts: { maxLinesPerItem?: number; maxPages?: number } = {}): Promise<CardPng[]> {
  try {
    const maxLines = opts.maxLinesPerItem ?? 8;
    const pages = paginateAnalysisSections(input, maxLines, ANALYSIS_PAGE_MAX_HEIGHT, opts.maxPages ?? ANALYSIS_MAX_PAGES);
    if (pages.length === 0 || pages.length > (opts.maxPages ?? ANALYSIS_MAX_PAGES)) return [];
    const out: CardPng[] = [];
    for (const page of pages) {
      const svg = makeAnalysisCardSvg(page, maxLines);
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
