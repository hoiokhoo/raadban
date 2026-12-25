/**
 * کارت تصویری «جمع‌بندی شبانهٔ رصدبان» — یک صفحه — خواستهٔ کاربر (۲۳ دسامبر ۲۰۲۶):
 * «کلا بسته خبری رو حذف کن، بجاش ساعت ده هر شب کل اخبارهای ارسالی اون روز رو در یک صفحه
 * جمع بندی، یکپارچه و تحلیل کن در قالب یه عکس».
 *
 * معماری:
 *  • ورودی: متن «تحلیل جامع شبانهٔ» همان روز (پس از اعتبارسنجی validateNightlyText و تطبیق
 *    اجباری groundAiBundle) — بخش‌های 🧭/📊/🗂/🔗/🧠/📈/🔮/🗞 پارس می‌شوند؛ پانوشت 🧷 حافظه
 *    هرگز روی تصویر نمی‌آید (سوخت شب‌های بعد است).
 *  • خروجی: «یک» صفحهٔ عمودی ۱۰۸۰px (قد تابع متن، سقف فرست‌پذیریِ بله) — سربرگ شبانه +
 *    بخش‌های برچسب‌دار + رویدادهای شماره‌دار با تیک قطعی سبز (همان tickBadgeSvg کارت خبر).
 *  • ایموجی‌ها از «متن روی تصویر» پاک می‌شوند (فونت سرور گلیف رنگی ندارد — همان قرارداد
 *    کارت خبر ۲۰ نوامبر)؛ تیک ✅ پیش از پاک‌شدن تشخیص داده می‌شود و به نشان گرافیکی تبدیل
 *    می‌شود.
 *  • شکست رندر → null صادقانه؛ فراخواننده به پیام متنی پیشین برمی‌گردد (هیچ تحلیلی گم نمی‌شود).
 *
 * همان معماری کارت خبر (bot/news-card.ts): SVG راست‌به‌چپ → PNG با sharp؛ تراکم رندر
 * نردبانی (renderDensityFor) با گارد سقف مجموع ابعاد بله. خالص و تست‌پذیر — بدون شبکه.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type TripleDate } from './calendar';
import { faDigits } from './daily';
import { wrapFaFull, stripCardEmoji, type CardPng } from './news-card';
import { BALE_DIM_SUM_MAX, renderDensityFor } from './render-scale';
import { FONT_FA } from './card-font';

// ---------- فونت‌پیکربندی پروژه‌ای — پیش از نخستین رندر sharp ----------
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.FONTCONFIG_FILE) {
  try { mkdirSync(join(PROJECT_ROOT, '.fc-cache'), { recursive: true }); } catch { /* بی‌اهمیت */ }
  process.env.FONTCONFIG_FILE = join(PROJECT_ROOT, '.fontconfig.conf');
}

// ---------- ساختار داده — پارس خروجی مدل ----------

/** برچسب بخش‌های الزامی پرامپت شبانه — همان بخش‌بندی سوپرپرامپت bot/nightly.ts */
export const NIGHTLY_SECTION_SPECS: ReadonlyArray<{ key: string; emoji: string; label: string }> = [
  { key: 'panorama', emoji: '📊', label: 'پانورامای امروز' },
  { key: 'events', emoji: '🗂', label: 'رویدادهای امروز' },
  { key: 'links', emoji: '🔗', label: 'پیوند رویدادهای امروز' },
  { key: 'analysis', emoji: '🧠', label: 'تحلیل عمیق' },
  { key: 'trends', emoji: '📈', label: 'روندها و ادامهٔ ماجراها' },
  { key: 'conclusion', emoji: '🔮', label: 'نتیجه‌گیری' },
  { key: 'sources', emoji: '🗞', label: 'منابع' },
];

/** یک خط رویداد — شماره + تیک قطعی (پس از تطبیق اجباری) + متن پاک */
export interface NightlyEventLine { num: string; tick: boolean; text: string }

/** یک بخش جمع‌بندی — برچسب + خطوط متن (رویدادها: هر خط یک رویداد) */
export interface NightlySection { key: string; label: string; lines: string[] }

/** خروجی پارس متن تحلیل شبانه — عنوان 🧭 + بخش‌ها؛ پانوشت 🧷 حذف */
export interface NightlyParsed { title: string; sections: NightlySection[] }

const MARKER_LINE_RE = /^\s*(📊|🗂|🔗|🧠|📈|🔮|🗞|🧭|🧷)\s*(.*)$/u;
const EVENT_LINE_RE = /^\s*([۰-۹0-9]+)\s*[.、)\]]?\s*(✅)?\s*(.*)$/u;

/** پاک‌سازی یک خط متن برای تصویر — ایموجی حذف (فونت سرور گلیف ندارد)؛ خالص */
export function cleanNightlyLine(raw: string): string {
  return stripCardEmoji((raw || '').replace(/[✅⚠️]/gu, ' ')).replace(/\s{2,}/g, ' ').trim();
}

/**
 * پارس متن تحلیل شبانه به عنوان + بخش‌های برچسب‌دار — خالص و تست‌پذیر.
 *  • خطوط آغازشونده با نشان بخش (📊/🗂/…) بخش تازه می‌گشایند؛ «منابع:» همان خط می‌ماند.
 *  • خط «🧭» عنوان است؛ متن پیش از نخستین نشان (نبود ساختار) صادقانه در بخش «گزارش» می‌ماند.
 *  • پانوشت 🧷 و هر خط پس از آن حذف می‌شود (حافظهٔ شب‌های بعد — هرگز روی تصویر نمی‌آید).
 *  • بدون هیچ نشان → کل متن یک بخش «گزارش شبانه» (رندر صادقانه، بدون ساخت‌سازی غلط).
 */
export function parseNightlySections(body: string): NightlyParsed {
  const rawLines = (body || '').replace(/\r/g, '').split('\n');
  let title = '';
  const sections: NightlySection[] = [];
  let current: NightlySection | null = null;
  let reachedFooter = false;
  const stray: string[] = [];

  const openSection = (key: string, label: string, firstText: string) => {
    current = { key, label, lines: [] };
    sections.push(current);
    // خطِ نشان معمولاً خودِ برچسب است (بدنه از خط بعد می‌آید)؛ «منبع» همان خط متن دارد.
    // متن خام نگه می‌دارییم — پاک‌سازی ایموجی/تیک در لایهٔ چیدمان است (تیکِ ✅ رویداد باید
    // زنده بماند تا parseNightlyEventLines بخواندش).
    const t = (firstText || '').trim();
    const cleaned = cleanNightlyLine(t);
    if (cleaned && cleaned !== label) current.lines.push(t);
  };

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i]!;
    const m = MARKER_LINE_RE.exec(raw);
    if (m) {
      const [emoji, rest] = [m[1]!, (m[2] || '')];
      if (emoji === '🧷') { reachedFooter = true; continue; }
      if (reachedFooter) continue;
      if (emoji === '🧭') {
        let t = cleanNightlyLine(rest);
        if (!t) {
          // عنوان در خطِ بعدِ نشان است
          for (let j = i + 1; j < rawLines.length; j++) {
            const nxt = cleanNightlyLine(rawLines[j]!);
            if (!nxt) continue;
            if (!MARKER_LINE_RE.test(nxt)) t = nxt;
            break;
          }
        }
        if (t) title = title ? `${title} — ${t}` : t;
        continue;
      }
      const spec = NIGHTLY_SECTION_SPECS.find((s) => s.emoji === emoji);
      if (spec) {
        // «منابع: ایسنا، ایرنا» — برچسبِ همان خطِ نشان، بخشِ متن است
        const restClean = spec.key === 'sources'
          ? (rest || '').replace(/^\s*منابع\s*[:：]\s*/u, '')
          : rest;
        openSection(spec.key, spec.label, restClean);
        continue;
      }
    }
    if (reachedFooter) continue;
    const t = (raw || '').trim();
    if (!t) continue;
    // Narrowingِ TS برای متغیرِ محصورشده (کلاس شناخته‌شدهٔ TS) — گزارهٔ «as» تنهیرِ CFA
    // (نوع اعلان‌شده به‌تنهایی کافی نبود: TS مقداردهیِ داخل cloure را نمی‌بیند و cur را
    // null و پس از گارد never می‌گیرد) — خواندن با نوع اعلان‌شده
    const cur = current as NightlySection | null;
    if (cur) cur.lines.push(t);
    else stray.push(t);
  }

  if (stray.length > 0 && sections.length === 0) {
    // خروجی بدون ساختار الزامی — رندر صادقانهٔ کل متن در یک بخش (سپر ضد‌گم‌شدن)
    sections.push({ key: 'report', label: 'گزارش شبانه', lines: stray.map((x) => cleanNightlyLine(x)).filter(Boolean) });
  }
  return { title: title.trim(), sections };
}

/** خطوط بخش رویدادها → ساختار شماره/تیک/متن — تیکِ ✅ (تطبیق اجباری) به نشان گرافیکی می‌رود. خالص. */
export function parseNightlyEventLines(lines: readonly string[]): NightlyEventLine[] {
  return lines.map((raw, i) => {
    const m = EVENT_LINE_RE.exec(raw || '');
    const num = m?.[1] || faDigits(String(i + 1));
    const tick = Boolean(m?.[2]);
    const text = cleanNightlyLine(m?.[3] || raw || '');
    return { num, tick, text };
  }).filter((e) => e.text.length > 0);
}

// ---------- هندسهٔ صفحهٔ یک‌تایی ----------

/** عرض صفحه — همان عرض ثابت همهٔ کارت‌ها */
export const NIGHTLY_IMG_W = 1080;
/** سقف قد صفحه — گارد فرست‌پذیری بله: مجموع عرض+قد ≤ ۹۸۰۰ → قد ≤ ۸۷۲۰ */
export const NIGHTLY_IMG_MAX_H = BALE_DIM_SUM_MAX - NIGHTLY_IMG_W;
/** کف قد — ضد نوارِ نازک (همان قرارداد مربع ۱۱ دسامبر) */
export const NIGHTLY_IMG_MIN_H = 640;

const PAD = 40;
const TITLE_FS = 42;
const TITLE_LINE_H = 58;
const TITLE_CHARS = 28;
const SECTION_LABEL_FS = 28;
const SECTION_LABEL_H = 46;
const BODY_FS = 26;
const BODY_LINE_H = 38;
const BODY_CHARS = 62;
const SECTION_PAD = 26;
const SECTION_GAP = 26;
const FOOTER_H = 78;
/** ستون شمارهٔ رویداد — [شماره][تیک] در راستِ هر رویداد (همان چیدمان کارت خبر) */
const EVENT_NUM_COL = 88;

/** تنظیم فشرده — متن‌های بلند (سپر «یک صفحه»): فونت/فاصله کمی کوچک‌تر، خط پهن‌تر */
export const NIGHTLY_COMPACT = { bodyFs: 24, bodyLineH: 34, bodyChars: 68, sectionPad: 18, sectionGap: 18 } as const;

/** ورودی رندر — همهٔ داده‌های تصویر؛ هیچ چیز از بیرونِ متن تحلیل نمی‌آید جز تاریخ/شمارش */
export interface NightlyImageInput {
  /** تاریخ سه‌گانه (شمسی/میلادی) — خط سربرگ */
  date: TripleDate;
  /** عنوان 🧭 — نبود: «جمع‌بندی و تحلیل روز» */
  title?: string;
  sections: NightlySection[];
  /** شمار رویدادهای امروز (پس از تجمیع) — پانوشت آماری */
  eventsCount: number;
  /** ساعت انتشار — پیش‌فرض «۲۲:۰۰» */
  timeLabel?: string;
}

/** چیدمان یک بخش — خطوط شکسته + مکان تیک + مختصات */
export interface NightlyLayoutSection {
  key: string; label: string;
  /** خطوط شکسته‌شدهٔ متن — رویدادها: هر رویداد یک یا چند خط */
  lines: string[];
  /** اندیس خطوطِ «شروع رویداد» که تیک قطعی دارند */
  tickAt: number[];
  /** اندیس خطوطِ شروع هر رویداد (برای رسم شماره در راست) */
  numAt: number[];
  y: number; h: number;
}

/** چیدمان کامل صفحهٔ یک‌تایی — خالص و تست‌پذیر */
export interface NightlyLayout {
  titleLines: string[];
  headerH: number;
  height: number;
  sections: NightlyLayoutSection[];
  compact: boolean;
}

function geomOf(compact: boolean) {
  return compact
    ? { bodyFs: NIGHTLY_COMPACT.bodyFs, bodyLineH: NIGHTLY_COMPACT.bodyLineH, bodyChars: NIGHTLY_COMPACT.bodyChars, sectionPad: NIGHTLY_COMPACT.sectionPad, sectionGap: NIGHTLY_COMPACT.sectionGap }
    : { bodyFs: BODY_FS, bodyLineH: BODY_LINE_H, bodyChars: BODY_CHARS, sectionPad: SECTION_PAD, sectionGap: SECTION_GAP };
}

/** چیدمان با تنظیم داده‌شده — خالص؛ compact=true فشرده می‌چیند (متن بلند). */
export function layoutNightlyImage(input: NightlyImageInput, compact = false): NightlyLayout {
  const g = geomOf(compact);
  const titleLines = wrapFaFull(cleanNightlyLine(input.title || 'جمع‌بندی و تحلیل روز'), TITLE_CHARS).slice(0, 2);
  const headerH = 92 + titleLines.length * TITLE_LINE_H + 78;

  const sections: NightlyLayoutSection[] = [];
  let y = headerH + g.sectionGap;
  for (const sec of input.sections || []) {
    const label = (sec.label || '').trim() || 'بخش';
    const lines: string[] = [];
    const tickAt: number[] = [];
    const numAt: number[] = [];
    if (sec.key === 'events') {
      for (const ev of parseNightlyEventLines(sec.lines)) {
        const start = lines.length;
        lines.push(...wrapFaFull(ev.text, g.bodyChars));
        numAt.push(start);
        if (ev.tick) tickAt.push(start);
      }
    } else {
      for (const raw of sec.lines) {
        const t = cleanNightlyLine(raw);
        if (t) lines.push(...wrapFaFull(t, g.bodyChars));
      }
    }
    if (lines.length === 0) continue; // بخش بی‌متن رندر نمی‌شود (پرامپت: محور بی‌رویداد حذف)
    const inner = g.sectionPad * 2 + SECTION_LABEL_H + 10 + lines.length * g.bodyLineH;
    sections.push({ key: sec.key, label, lines, tickAt, numAt, y, h: inner });
    y += inner + g.sectionGap;
  }
  const height = Math.max(NIGHTLY_IMG_MIN_H, y + FOOTER_H);
  return { titleLines, headerH, height, sections, compact };
}

/** قد طبیعی صفحه با تنظیم عادی — خالص */
export function nightlyNaturalHeight(input: NightlyImageInput): number {
  return layoutNightlyImage(input, false).height;
}

/** تک‌صفحه جا می‌شود؟ — تنظیم عادی ≤ سقف؛ وگرنه فشرده؛ وگرنه null (فراخواننده: متن). خالص. */
export function pickNightlyLayout(input: NightlyImageInput): NightlyLayout | null {
  const normal = layoutNightlyImage(input, false);
  if (normal.height <= NIGHTLY_IMG_MAX_H) return normal;
  const compact = layoutNightlyImage(input, true);
  if (compact.height <= NIGHTLY_IMG_MAX_H) return compact;
  return null;
}

// ---------- تیک قطعی — همان نشان کارت خبر (bot/news-card.ts) ----------

function tickBadgeSvg(cx: number, cy: number, r = 11): string {
  const s = r / 14;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#16a34a"/><path d="M ${cx - 6 * s} ${cy} L ${cx - 1.5 * s} ${cy + 5 * s} L ${cx + 6.5 * s} ${cy - 5 * s}" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------- ساخت SVG — خالص و تست‌پذیر (بدون sharp) ----------

/** پالت شبانه — سرمه‌ای عمیق + طلایی رصدبان؛ متمایز از همهٔ کارت‌های روز */
export function makeNightlyImageSvg(input: NightlyImageInput): string {
  const layout = pickNightlyLayout(input);
  if (!layout) return '';
  const W = NIGHTLY_IMG_W;
  const H = layout.height;
  const { headerH, titleLines } = layout;
  const g = geomOf(layout.compact);
  const dateLine = `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}`;
  const timeLabel = input.timeLabel || '۲۲:۰۰';

  const header = `
  <rect width="${W}" height="${headerH}" fill="url(#hdr)"/>
  <rect x="0" y="${headerH - 5}" width="${W}" height="5" fill="#d9a441"/>
  ${titleLines.map((ln, i) => `<text x="${W - PAD}" y="${64 + (i + 1) * TITLE_LINE_H - 14}" font-size="${TITLE_FS}" font-weight="700" fill="#f7dc8f" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n')}
  <text x="${W - PAD}" y="${headerH - 58}" font-size="24" fill="#c7d4ef" text-anchor="end">${rtl(esc(`جمع‌بندی شبانهٔ رصدبان — ${dateLine} • ساعت ${timeLabel}`))}</text>
  <text x="${W - PAD}" y="${headerH - 30}" font-size="20" fill="#8fa3cc" text-anchor="end">${rtl(esc('جمع‌بندی، یکپارچه‌سازی و تحلیل کل اخبار امروز — در یک صفحه'))}</text>`;

  const sectionsSvg = layout.sections.map((sec) => {
    const panelL = PAD - 8;
    const panelW = W - (PAD - 8) * 2;
    const textRight = W - PAD - g.sectionPad; // راستِ متن معمولی
    const bodyTop = sec.y + g.sectionPad + SECTION_LABEL_H + 10;
    const isEvents = sec.key === 'events';
    const linesSvg = sec.lines.map((ln, j) => {
      const ly = bodyTop + (j + 1) * g.bodyLineH - 8;
      if (isEvents) {
        // ستون راست: شمارهٔ رویداد (خط شروع) + تیک قطعی سبز — متن با افستِ ستون
        const numX = textRight - 14;
        const isStart = sec.numAt.includes(j);
        const numSvg = isStart ? `<text x="${numX}" y="${ly}" font-size="${g.bodyFs}" font-weight="700" fill="#e3bd6d" text-anchor="end">${rtl(esc(faDigits(String(sec.numAt.indexOf(j) + 1)) + '.'))}</text>` : '';
        const badge = isStart && sec.tickAt.includes(j) ? tickBadgeSvg(numX - 42, ly - g.bodyFs / 2 + 4) : '';
        return `${numSvg}${badge}<text x="${textRight - EVENT_NUM_COL}" y="${ly}" font-size="${g.bodyFs}" fill="#e9eef9" text-anchor="end">${rtl(esc(ln))}</text>`;
      }
      return `<text x="${textRight}" y="${ly}" font-size="${g.bodyFs}" fill="#e9eef9" text-anchor="end">${rtl(esc(ln))}</text>`;
    }).join('\n');
    return `
  <rect x="${panelL}" y="${sec.y}" width="${panelW}" height="${sec.h}" rx="16" fill="#16223c"/>
  <rect x="${W - PAD - 6}" y="${sec.y + g.sectionPad}" width="4" height="${SECTION_LABEL_H - 8}" rx="2" fill="#d9a441"/>
  <text x="${W - PAD - 20}" y="${sec.y + g.sectionPad + SECTION_LABEL_H - 12}" font-size="${SECTION_LABEL_FS}" font-weight="700" fill="#e3bd6d" text-anchor="end">${rtl(esc(sec.label))}</text>
  ${linesSvg}`;
  }).join('\n');

  const footerY = H - 30;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#7f92b8" text-anchor="end">${rtl(esc('رصدبان • جمع‌بندی شبانهٔ یک‌صفحه‌ای'))}</text>
  <text x="${PAD}" y="${footerY}" font-size="20" fill="#7f92b8" text-anchor="start">${rtl(esc(`${faDigits(String(input.eventsCount))} رویداد امروز`))}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1e3a6e"/><stop offset="1" stop-color="#0d1526"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#0d1526"/>
  ${header}
  ${sectionsSvg}
  ${footer}
</svg>`;
}

// ---------- رندر PNG — شکست هر مرحله → null (فراخواننده به پیام متنی برمی‌گردد) ----------

function esc(s: string): string {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** رندر تصویر یک‌صفحه‌ای — خروجی null یعنی جا نشد/شکست رندر؛ فراخواننده متن تحلیل را می‌فرستد. */
export async function renderNightlyImagePng(input: NightlyImageInput): Promise<CardPng | null> {
  try {
    const svg = makeNightlyImageSvg(input);
    if (!svg) return null;
    const d = svgDimsOf(svg);
    if (!d || d.w + d.h > BALE_DIM_SUM_MAX) return null;
    const sharp = (await import('sharp')).default;
    const png = await sharp(Buffer.from(svg), { density: renderDensityFor(d.w, d.h) }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}
