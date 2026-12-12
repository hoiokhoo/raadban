/**
 * 📊 اینفوگرافیک جامع اخبار — خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶:
 * «الآن اینفوگرافیک اخبار جامع رو دیدم — اصلا شبیه اینفوگرافیک نبود، فقط چند تحلیل
 *  کوتاه در چند سطر بود. میخوام یه اینفوگرافیک حرفه‌ای … از کل اخبارهای تا اخبار جامع
 *  قبلی و مهم و مرتبط … بطوریکه کاربر با مشاهده اون به طور جامع و خلاصه کل اخبارهای
 *  بازه گذشته رو به شکل گرافیکی و جذاب متوجه بشه».
 *
 * چرا داده‌محور و نه چینشِ متنِ مدل؟ پوسترِ پیشین (analysis-card) متنِ تحلیل را خوش
 * می‌چید اما «اینفوگرافیک» نبود — این نسخه از «خودِ رویدادها» ساخته می‌شود: نمودار،
 * آمار درشت و رتبه‌بندی. متن تحلیل دست‌نخورده به‌عنوان لایهٔ تحلیلی کنارش می‌ماند.
 *
 * الگوریتم (طراحی اختصاصی — همهٔ توابع خالص و تست‌پذیر):
 *  ۱) گزینش: همهٔ رویدادهای بازهٔ تحلیل جامع (کانال‌ها + آرشیو روزانه) با
 *     importanceScore (۰..۱۰۰ + وزن‌های آموخته از بازخورد دکمه‌ای کاربران) +
 *     پاداش چندمنبعی (هر منبع مستقل +۶ تا +۱۲) + تیک راستی‌آزمایی (+۴)؛ آستانهٔ ۵۵
 *     همان آستانهٔ انتشار خبر است؛ روزِ کم‌خبر هرگز گرسنه نمی‌ماند (minKeep برترین).
 *  ۲) آمار: توزیع دسته‌ها (categorizeFa — ۱۱ دسته) → نمودار میلهٔ افقی؛
 *     ریتم ساعتی بازه → نوار ستونی؛ کاشی‌های درشت (رویداد/خبر مهم/دسته/منبع مستقل).
 *  ۳) صفحه‌بندی: جلدِ آماری + صفحات «برترین اخبار» رتبه‌دار — شمارهٔ درشت فارسی،
 *     چیپ رنگی دسته با نشان برداری، متر اهمیت پنج‌بندی، منبع + ساعت تهران +
 *     چندمنبعی بودن؛ نردبان فشردگی ۱۲→۹→۶ خبر.
 *  ۴) رندر: SVG راست‌به‌چپ → PNG مربعی ۱۰۸۰ با sharp (تراکم ۳×) — عین analysis-card؛
 *     همه-یا-هیچ: شکست هر صفحه → [] و فراخواننده به متن تحلیل برمی‌گردد.
 */
import { importanceScore, type LearnedTopic } from './news-intake';
import { categorizeFa, CAT_LABELS, normalizeFaForCat, type CatKey } from './categories';
import { wrapFaFull, stripCardEmoji, type CardPng } from './news-card';
import { renderDensityFor, BALE_DIM_SUM_MAX } from './render-scale';
import { SQUARE, squarePageHeight, squareGapExtra } from './square-fit';
import { FONT_FA } from './card-font';
import { IRAN_RINGS } from './iran-radar';
import { type TripleDate } from './calendar';
import { faDigits } from './daily';
import { tehranParts } from './digest';

// ---------- ورودی — رویدادهای بازه (همان پیکرهٔ تحلیل جامع) ----------

/** یک رویداد بازه — زیرمجموعهٔ سبک MergedItem (بدون وابستگی به bot.ts) */
export interface DigestEvent {
  /** متن فارسی رویداد */
  text: string;
  /** نام منبع اصلی (نمایش) */
  source?: string;
  /** همهٔ منابع مستقل رویداد (تجمیع‌شده) */
  sources?: string[];
  /** زمان ISO */
  at: string;
  /** تیک راستی‌آزمایی چندمنبعی */
  verified?: boolean;
}

/** رویداد امتیازخورده — امتیاز نهایی + دسته + ساعت تهران */
export interface ScoredDigestEvent extends DigestEvent {
  score: number;
  cat: CatKey;
  hhmm: string;
}

/** ورودی سازندهٔ اینفوگرافیک */
export interface DigestInfographicInput {
  /** «اینفوگرافیک جامع اخبار» */
  headline: string;
  /** برچسب بخش روز — «صبحگاهی» */
  daypart: string;
  /** تاریخ سه‌گانه سربرگ */
  date?: TripleDate;
  /** عنوان یک‌خطی تحلیل مدل (خط 🧭) — تیتر جلد؛ اختیاری */
  analysisTitle?: string;
  /** همهٔ رویدادهای بازه */
  items: DigestEvent[];
  /** بازهٔ پوشش — برچسب و ریتم ساعتی از همین خوانده می‌شود */
  window: { sinceMs: number; untilMs: number };
  /** وزن‌های آموخته از بازخورد دکمه‌ای — مثل گیت صف خبری */
  learned?: { topics?: LearnedTopic[] } | null;
}

// ---------- ثابت‌های هندسهٔ پوستر (۱۰۸۰×۱۰۸۰ — همان زبان بصری analysis-card) ----------

const W = SQUARE;
const PAGE_H = SQUARE;
const MAST_H = 198;
const MAST_LITE_H = 116;
const BODY_TOP = 12;
const PAD = 36;
const FOOTER_H = 62;
/** فاصلهٔ میان بلوک‌های جلد */
const RIBBON_GAP = 14;
/** چیپ بازه (جلد) — «بازهٔ پوشش: از ۰۹:۰۰ تا ۱۷:۰۰ (۸ ساعت)» */
const PERIOD_H = 52;
/** چیپ عنوان تحلیل — همان هندسهٔ analysis-card */
const TITLE_BASE = 82;
const TITLE_LH = 44;
const TITLE_CHARS = 52;
/** ردیف کاشی‌های آماری (۴ کاشی) */
const STATS_H = 104;
/** پنل نمودار — عنوان + بدنه */
const PANEL_TITLE_H = 46;
const PANEL_PAD = 18;
const BAR_ROW_H = 44;
/** پنل ریتم ساعتی */
const RHYTHM_BARS_H = 74;
const RHYTHM_LABEL_H = 30;
/** روبان منابع برتر (جلد) — پایه ۱خطی */
const SRC_BASE = 58;
/** ردیف خبر در صفحات «برترین اخبار» — نوارها: بالشتک/چیپ/متا */
const ROW_PAD_Y = 14;
const CHIP_H = 44;
const LINE_H = 40;
const HEADLINE_CHARS = 40;
const STORY_GAP = 16;
/** نوار متای هر ردیف — منبع/ساعت/چندمنبعی + متر اهمیت */
const META_H = 40;
/** سقف‌ها — نردبان فشردگی ۱۲→۹→۶ */
export const DIGEST_MAX_STORIES = 12;
export const DIGEST_MIN_STORIES = 6;
export const DIGEST_STORIES_PER_PAGE = 3;
export const DIGEST_MAX_STORY_PAGES = 4;
/** آستانهٔ ورود به اینفوگرافیک — همان آستانهٔ انتشار خبر (۵۵) */
export const DIGEST_DEFAULT_THRESHOLD = 55;
/** روز کم‌خبر: حداقل این تعداد برترین — گرسنگی ممنوع */
export const DIGEST_MIN_KEEP = 6;

/** پالت دسته‌ها — رنگ اختصاصی هر دستهٔ خبری روی چیپ/میله/متر */
export const CAT_COLORS: Record<CatKey, string> = {
  war: '#d9534f',
  politics: '#5b74e0',
  world: '#3ab0c6',
  incidents: '#e07840',
  economy: '#d9a036',
  tech: '#22a06b',
  health: '#38b2a3',
  culture: '#b45fc2',
  sports: '#4caf50',
  society: '#7e6fe0',
  other: '#8e9bc0',
};

/** رنگ کاشی‌های آماری — چرخهٔ ثابت (عین SECTION_ACCENTS) */
const TILE_ACCENTS = ['#5b74e0', '#22b586', '#e0a83a', '#c65fc0'] as const;

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

// ---------- ۱) امتیاز و گزینش — خالص ----------

/** امتیاز نهایی رویداد برای اینفوگرافیک — importanceScore + پاداش چندمنبعی + تیک؛ سقف ۱۰۰. خالص. */
export function digestEventScore(ev: DigestEvent, learned?: { topics?: LearnedTopic[] } | null): number {
  const base = importanceScore(ev.text, learned);
  const srcN = Array.isArray(ev.sources) ? new Set(ev.sources.filter((s) => s && s.trim())).size : 0;
  const multi = srcN > 1 ? Math.min(12, (srcN - 1) * 6) : 0;
  const verified = ev.verified ? 4 : 0;
  return Math.max(0, Math.min(100, base + multi + verified));
}

/** کلید ضدتکرار — متن نرمال‌شدهٔ فارسی تا ۱۶۰ نویسه (هم‌منطق صف خبری). خالص. */
export function digestDedupeKey(text: string): string {
  return normalizeFaForCat((text || '').replace(/\s+/g, ' ').trim()).slice(0, 160);
}

/** ساعت تهران ISO — «۰۹:۴۵». خالص؛ ناپارس → «». */
export function tehranHmOf(iso: string): string {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  return faDigits(tehranParts(t).hhmm);
}

export interface PickedDigest {
  /** رویدادهای بالای آستانه (سوخت آمار/نمودار) — مرتب: امتیاز نزولی */
  kept: ScoredDigestEvent[];
  /** برترین‌ها برای صفحات داستان (≤maxStories) */
  top: ScoredDigestEvent[];
}

/** گزینش و رتبه‌بندی: ضدتکرار + آستانهٔ اهمیت (سقوط به minKeep برترین در روز کم‌خبر).
 *  مرتب‌سازی: امتیاز نزولی، سپس تازه‌تر. خالص و تست‌پذیر. */
export function pickDigestEvents(
  items: DigestEvent[],
  opts: { threshold?: number; minKeep?: number; maxStories?: number; learned?: { topics?: LearnedTopic[] } | null } = {},
): PickedDigest {
  const threshold = opts.threshold ?? DIGEST_DEFAULT_THRESHOLD;
  const minKeep = Math.max(0, opts.minKeep ?? DIGEST_MIN_KEEP);
  const maxStories = Math.max(1, opts.maxStories ?? DIGEST_MAX_STORIES);
  const scored: ScoredDigestEvent[] = (items || [])
    .filter((it) => it && typeof it.text === 'string' && it.text.trim())
    .map((it) => ({
      ...it,
      score: digestEventScore(it, opts.learned),
      cat: categorizeFa(it.text),
      hhmm: tehranHmOf(it.at || ''),
    }))
    .sort((a, b) => b.score - a.score || Date.parse(b.at || '') - Date.parse(a.at || ''));
  // ضدتکرار — برترینِ هر خوشه می‌ماند (مرتب‌شدهٔ نزولی → نخستینِ دیده بهترینِ خوشه است)
  const seen = new Set<string>();
  const unique: ScoredDigestEvent[] = [];
  for (const s of scored) {
    const key = digestDedupeKey(s.text);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    unique.push(s);
  }
  const above = unique.filter((s) => s.score >= threshold);
  const kept = above.length >= minKeep ? above : unique.slice(0, minKeep);
  return { kept, top: kept.slice(0, maxStories) };
}

// ---------- ۲) آمار و نمودار — خالص ----------

/** ردیف نمودار دسته‌ها — شمار و سهم درصدی. خالص. */
export interface DigestCatRow { cat: CatKey; label: string; count: number; share: number }

/** توزیع دسته‌های خبری — شمارِ هر دسته + سهم؛ مرتب: بزرگ‌ترین اول؛ حداکثر maxRows
 *  (پیش‌فرض ۵ — جلدِ پوستر دقیقاً مربع ۱۰۸۰ می‌ماند؛ سنجش زندهٔ ۱۲ دسامبر). خالص. */
export function digestCategoryBreakdown(events: ScoredDigestEvent[], maxRows = 5): DigestCatRow[] {
  const counts = new Map<CatKey, number>();
  for (const e of events || []) counts.set(e.cat, (counts.get(e.cat) || 0) + 1);
  const total = (events || []).length;
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxRows)
    .map(([cat, count]) => ({
      cat,
      label: stripCardEmoji(CAT_LABELS[cat] || 'سایر').trim(),
      count,
      share: total > 0 ? Math.round((count / total) * 100) : 0,
    }));
}

/** سطل ریتم ساعتی — برچسب ساعت تهران + شمار رویداد. خالص. */
export interface DigestRhythmRow { label: string; count: number }

/** ریتم ساعتی بازه — از sinceMs تا untilMs (بازهٔ >۱۲ ساعت → سطل دوساعته). خالص. */
export function digestHourlyRhythm(items: DigestEvent[], sinceMs: number, untilMs: number): DigestRhythmRow[] {
  const rows: DigestRhythmRow[] = [];
  if (!Number.isFinite(sinceMs) || !Number.isFinite(untilMs) || untilMs <= sinceMs) return rows;
  const spanH = (untilMs - sinceMs) / 3_600_000;
  const bucketMs = spanH > 12 ? 7_200_000 : 3_600_000;
  const start = Math.floor(sinceMs / bucketMs) * bucketMs;
  for (let t = start; t < untilMs; t += bucketMs) {
    rows.push({ label: faDigits(String(tehranParts(t).hhmm.slice(0, 2))), count: 0 });
  }
  if (rows.length === 0) return rows;
  for (const it of items || []) {
    const t = Date.parse(it.at || '');
    if (!Number.isFinite(t) || t < sinceMs || t > untilMs) continue;
    const i = Math.floor((t - start) / bucketMs);
    if (i >= 0 && i < rows.length) rows[i]!.count += 1;
  }
  return rows;
}

/** منابع مستقل بازه — نام‌های یکتا با شمار رویداد؛ بزرگ‌ترین اول. خالص. */
export function digestTopSources(events: ScoredDigestEvent[], max = 5): Array<{ name: string; n: number }> {
  const counts = new Map<string, number>();
  for (const e of events || []) {
    const names = Array.isArray(e.sources) && e.sources.length > 0 ? e.sources : e.source ? [e.source] : [];
    for (const n of new Set(names.filter((x) => x && x.trim()))) counts.set(n, (counts.get(n) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([name, n]) => ({ name, n }));
}

/** شمار منابع مستقل بازه. خالص. */
export function digestSourceCount(events: ScoredDigestEvent[]): number {
  const names = new Set<string>();
  for (const e of events || []) {
    const list = Array.isArray(e.sources) && e.sources.length > 0 ? e.sources : e.source ? [e.source] : [];
    for (const n of list) if (n && n.trim()) names.add(n);
  }
  return names.size;
}

/** کاشی‌های آماری جلد — چهار عدد درشت فارسی. خالص. */
export function digestStatTiles(total: number, kept: number, cats: number, sources: number): Array<{ value: string; label: string }> {
  return [
    { value: faDigits(String(total)), label: 'رویداد بازه' },
    { value: faDigits(String(kept)), label: 'خبر مهم' },
    { value: faDigits(String(cats)), label: 'دستهٔ خبری' },
    { value: faDigits(String(sources)), label: 'منبع مستقل' },
  ];
}

/** برچسب بازه — «از ۰۹:۰۰ تا ۱۷:۳۰ — ۸٫۵ ساعت». خالص. */
export function digestWindowLabel(sinceMs: number, untilMs: number): string {
  if (!Number.isFinite(sinceMs) || !Number.isFinite(untilMs) || untilMs <= sinceMs) return '';
  const a = tehranParts(sinceMs).hhmm;
  const b = tehranParts(untilMs).hhmm;
  const hours = (untilMs - sinceMs) / 3_600_000;
  const span = hours >= 1
    ? `${faDigits(hours.toFixed(1).replace(/\.0$/, '').replace('.', '٫'))} ساعت`
    : `${faDigits(String(Math.round(hours * 60)))} دقیقه`;
  return `از ${faDigits(a)} تا ${faDigits(b)} — ${span}`;
}

// ---------- ۳) صفحه‌بندی داستان — خالص ----------

/** صفحات «برترین اخبار» — perPage رویداد در هر صفحه. خالص. */
export function paginateDigestStories(top: ScoredDigestEvent[], perPage = DIGEST_STORIES_PER_PAGE): ScoredDigestEvent[][] {
  const size = Math.max(1, perPage);
  const out: ScoredDigestEvent[][] = [];
  for (let i = 0; i < (top || []).length; i += size) out.push(top.slice(i, i + size));
  return out;
}

/** خطوط تیتر خبر — تا ۳ خط (wrapFaFull مرز نویسه را می‌شکاند نه میان‌واژه). خالص. */
export function digestHeadlineLines(text: string, maxLines = 3, chars = HEADLINE_CHARS): string[] {
  return wrapFaFull(stripCardEmoji(text || ''), chars).slice(0, maxLines);
}

/** متر اهمیت — ۵ بند؛ پرشده = پنجکِ امتیاز. خالص. */
export function digestMeterFilled(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil(Math.max(0, Math.min(100, score)) / 20)));
}

/** ارتفاع طبیعی ردیف خبر — بالشتک + چیپ + خطوط تیتر + نوار متا. خالص. */
export function digestRowHeight(ev: ScoredDigestEvent, maxHeadlineLines = 3): number {
  const lines = Math.max(1, digestHeadlineLines(ev.text, maxHeadlineLines).length);
  return ROW_PAD_Y * 2 + CHIP_H + lines * LINE_H + META_H;
}

// ---------- نشان برداری دسته‌ها — خالص (هم‌سبک glyphSvg در analysis-card) ----------

/** نشان برداری کوچک دسته — داخل چیپ رنگی. خالص. */
export function catGlyphSvg(cx: number, cy: number, color: string, cat: CatKey): string {
  const s = `stroke="${color}" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  switch (cat) {
    case 'war': // سپر
      return `<path d="M ${cx} ${cy - 12} L ${cx + 10} ${cy - 7} L ${cx + 10} ${cy + 3} Q ${cx + 10} ${cy + 10} ${cx} ${cy + 13} Q ${cx - 10} ${cy + 10} ${cx - 10} ${cy + 3} L ${cx - 10} ${cy - 7} Z" ${s}/>`
        + `<path d="M ${cx} ${cy - 5} L ${cx} ${cy + 5}" stroke="${color}" stroke-width="2.5"/>`;
    case 'politics': // ستون ساختمان
      return `<path d="M ${cx - 11} ${cy + 11} L ${cx - 11} ${cy - 1} L ${cx} ${cy - 11} L ${cx + 11} ${cy - 1} L ${cx + 11} ${cy + 11} Z" ${s}/>`
        + `<path d="M ${cx - 5} ${cy + 11} L ${cx - 5} ${cy + 2} M ${cx + 5} ${cy + 11} L ${cx + 5} ${cy + 2}" stroke="${color}" stroke-width="2.5"/>`;
    case 'world': // کره
      return `<circle cx="${cx}" cy="${cy}" r="11" ${s}/><ellipse cx="${cx}" cy="${cy}" rx="5" ry="11" ${s}/>`
        + `<line x1="${cx - 11}" y1="${cy}" x2="${cx + 11}" y2="${cy}" ${s}/>`;
    case 'incidents': // زنگ هشدار
      return `<path d="M ${cx - 10} ${cy + 9} Q ${cx - 10} ${cy - 3} ${cx - 4} ${cy - 8} Q ${cx} ${cy - 12} ${cx + 4} ${cy - 8} Q ${cx + 10} ${cy - 3} ${cx + 10} ${cy + 9} Z" ${s}/>`
        + `<line x1="${cx - 13}" y1="${cy + 11}" x2="${cx + 13}" y2="${cy + 11}" stroke="${color}" stroke-width="2.5"/>`;
    case 'economy': // سکه
      return `<circle cx="${cx}" cy="${cy}" r="11" ${s}/>`
        + `<path d="M ${cx} ${cy - 6} L ${cx} ${cy + 6} M ${cx - 4} ${cy - 3} L ${cx + 4} ${cy - 3} M ${cx - 4} ${cy + 3} L ${cx + 4} ${cy + 3}" stroke="${color}" stroke-width="2"/>`;
    case 'tech': // ارلن آزمایشگاه
      return `<path d="M ${cx - 4} ${cy - 11} L ${cx - 4} ${cy - 4} L ${cx - 10} ${cy + 8} Q ${cx - 11} ${cy + 11} ${cx - 7} ${cy + 11} L ${cx + 7} ${cy + 11} Q ${cx + 11} ${cy + 11} ${cx + 10} ${cy + 8} L ${cx + 4} ${cy - 4} L ${cx + 4} ${cy - 11} Z" ${s}/>`
        + `<circle cx="${cx}" cy="${cy + 7}" r="2" fill="${color}"/>`;
    case 'health': // صلیب سلامت
      return `<path d="M ${cx - 4} ${cy - 11} H ${cx + 4} V ${cy - 4} H ${cx + 11} V ${cy + 4} H ${cx + 4} V ${cy + 11} H ${cx - 4} V ${cy + 4} H ${cx - 11} V ${cy - 4} H ${cx - 4} Z" fill="${color}"/>`;
    case 'culture': // نقاب هنر
      return `<path d="M ${cx - 11} ${cy - 8} Q ${cx} ${cy + 2} ${cx + 11} ${cy - 8} Q ${cx + 11} ${cy + 12} ${cx} ${cy + 12} Q ${cx - 11} ${cy + 12} ${cx - 11} ${cy - 8} Z" ${s}/>`;
    case 'sports': // توپ
      return `<circle cx="${cx}" cy="${cy}" r="11" ${s}/>`
        + `<path d="M ${cx} ${cy - 11} V ${cy + 11} M ${cx - 9.5} ${cy - 5.5} L ${cx + 9.5} ${cy + 5.5} M ${cx - 9.5} ${cy + 5.5} L ${cx + 9.5} ${cy - 5.5}" stroke="${color}" stroke-width="2"/>`;
    case 'society': // خانه‌ها
      return `<path d="M ${cx - 11} ${cy + 9} V ${cy} L ${cx - 4} ${cy - 7} L ${cx + 3} ${cy} V ${cy + 9} Z" ${s}/>`
        + `<path d="M ${cx + 1} ${cy + 4} L ${cx + 5} ${cy} L ${cx + 11} ${cy + 5} V ${cy + 11} H ${cx + 1} Z" ${s}/>`;
    default: // سنجاق
      return `<circle cx="${cx}" cy="${cy - 4}" r="6" ${s}/>`
        + `<path d="M ${cx} ${cy + 2} L ${cx} ${cy + 12}" stroke="${color}" stroke-width="2.5"/>`;
  }
}

// ---------- سیلوئت و رادار — همان زبان بصری analysis-card ----------

/** سیلوئت نقشهٔ ایران — مرز واقعی IRAN_RINGS در جعبهٔ داده‌شده. خالص. */
function iranSilhouettePaths(x0: number, y0: number, w: number, h: number): string {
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

/** قاب SVG — پس‌زمینهٔ گرادیان + نقش‌نما؛ مشترک جلد و داستان. خالص. */
function svgFrame(inner: string, h: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" font-family="${FONT_FA}">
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
  <rect width="${W}" height="${h}" fill="url(#bg)"/>
  <rect width="${W}" height="${h}" fill="url(#dots)"/>
  ${inner}
</svg>`;
}

// ---------- ۴) مدل رسم + SVG جلد — خالص و تست‌پذیر ----------

/** مدل آمادهٔ رسم — گزینش + آمار یک‌جا؛ سازندهٔ جلد و صفحات از همین می‌خوانند. */
export interface DigestInfographicModel {
  input: DigestInfographicInput;
  picked: PickedDigest;
  cats: DigestCatRow[];
  rhythm: DigestRhythmRow[];
  topSources: Array<{ name: string; n: number }>;
  windowLabel: string;
  statTiles: Array<{ value: string; label: string }>;
}

/** ساخت مدل رسم از ورودی خام — همهٔ گزینش/آمار یک‌جا. خالص. */
export function buildDigestModel(input: DigestInfographicInput, maxStories = DIGEST_MAX_STORIES): DigestInfographicModel {
  const picked = pickDigestEvents(input.items || [], {
    threshold: DIGEST_DEFAULT_THRESHOLD,
    minKeep: DIGEST_MIN_KEEP,
    maxStories,
    learned: input.learned,
  });
  const cats = digestCategoryBreakdown(picked.kept);
  return {
    input,
    picked,
    cats,
    rhythm: digestHourlyRhythm(input.items || [], input.window.sinceMs, input.window.untilMs),
    topSources: digestTopSources(picked.kept),
    windowLabel: digestWindowLabel(input.window.sinceMs, input.window.untilMs),
    statTiles: digestStatTiles((input.items || []).length, picked.kept.length, cats.length, digestSourceCount(picked.kept)),
  };
}

/** نردبان فشردگی جلد — مربع‌ماندن (خواستهٔ ۱۱ دسامبر) بر تزئین مقدم است.
 *  ترتیب قربانی‌شدن: ۱) چیپ عنوان تحلیل (در کپشن/متن هست) ۲) پنل ریتم ساعتی
 *  ۳) ردیف پنجم نمودار دسته‌ها ۴) روبان منابع. هرگز: سربرگ/بازه/کاشی/نمودار. خالص. */
export function digestCoverCompact(model: DigestInfographicModel): { showTitle: boolean; showRhythm: boolean; catLimit: number; showSources: boolean; naturalH: number } {
  const titleH = model.input.analysisTitle
    ? TITLE_BASE + (Math.min(2, wrapFaFull(model.input.analysisTitle, TITLE_CHARS).length) - 1) * TITLE_LH
    : 0;
  const catRowsOf = (limit: number) => Math.min(model.cats.length, limit);
  const rhythmH = model.rhythm.length > 0 ? PANEL_TITLE_H + RHYTHM_BARS_H + RHYTHM_LABEL_H + PANEL_PAD * 2 : 0;
  const srcH = model.topSources.length > 0 ? SRC_BASE + RIBBON_GAP : 0;
  const naturalOf = (showTitle: boolean, showRhythm: boolean, catLimit: number, showSources: boolean) => MAST_H + BODY_TOP
    + (showTitle && titleH > 0 ? titleH + RIBBON_GAP : 0)
    + PERIOD_H + RIBBON_GAP
    + STATS_H + RIBBON_GAP
    + (catRowsOf(catLimit) > 0 ? PANEL_TITLE_H + catRowsOf(catLimit) * BAR_ROW_H + PANEL_PAD * 2 + RIBBON_GAP : 0)
    + (showRhythm && rhythmH > 0 ? rhythmH + RIBBON_GAP : 0)
    + (showSources ? srcH : 0)
    + FOOTER_H;
  let showTitle = titleH > 0;
  let showRhythm = rhythmH > 0;
  let catLimit = 5;
  let showSources = srcH > 0;
  if (naturalOf(showTitle, showRhythm, catLimit, showSources) > PAGE_H) showTitle = false;
  if (naturalOf(showTitle, showRhythm, catLimit, showSources) > PAGE_H) showRhythm = false;
  if (naturalOf(showTitle, showRhythm, catLimit, showSources) > PAGE_H) catLimit = 4;
  if (naturalOf(showTitle, showRhythm, catLimit, showSources) > PAGE_H) showSources = false;
  return { showTitle, showRhythm, catLimit, showSources, naturalH: naturalOf(showTitle, showRhythm, catLimit, showSources) };
}

/** SVG جلد — سربرگ پوستر + چیپ بازه + ۴ کاشی درشت + نمودار دسته‌ها + ریتم ساعتی. خالص. */
export function makeDigestCoverSvg(model: DigestInfographicModel): string {
  const { input, cats, rhythm, topSources, windowLabel, statTiles } = model;
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';
  const titleLines = input.analysisTitle ? wrapFaFull(stripCardEmoji(input.analysisTitle), TITLE_CHARS).slice(0, 2) : [];
  const titleH = titleLines.length > 0 ? TITLE_BASE + (titleLines.length - 1) * TITLE_LH : 0;

  // ---- نردبان فشردگی: مربع دقیق پیش از تزئین ----
  const compact = digestCoverCompact(model);
  const showTitle = compact.showTitle && titleH > 0;
  const showRhythm = compact.showRhythm;
  const catRows = Math.min(cats.length, compact.catLimit);
  const showSources = compact.showSources;
  const chartH = catRows > 0 ? PANEL_TITLE_H + catRows * BAR_ROW_H + PANEL_PAD * 2 : 0;
  const rhythmH = rhythm.length > 0 ? PANEL_TITLE_H + RHYTHM_BARS_H + RHYTHM_LABEL_H + PANEL_PAD * 2 : 0;
  const srcLine = topSources.map((s) => s.name).join('، ');
  const srcH = showSources && srcLine ? SRC_BASE : 0;
  const naturalH = compact.naturalH;
  const H = squarePageHeight(naturalH, PAGE_H);
  const gapSlots = 1 + (showTitle ? 1 : 0) + (chartH > 0 ? 1 : 0) + (showRhythm && rhythmH > 0 ? 1 : 0) + 2;
  const gapExtra = squareGapExtra(naturalH, PAGE_H, gapSlots);

  // ---- سربرگ (همان زبان بصری analysis-card) ----
  let inner = `
  <rect width="${W}" height="${MAST_H}" fill="url(#mast)"/>
  <circle cx="${W - 118}" cy="${MAST_H / 2}" r="72" fill="#ffffff" opacity="0.06"/>
  ${radarRingsSvg(150, 92, 92)}
  <g opacity="0.9">${iranSilhouettePaths(66, 30, 170, 150).replace(/<path /g, '<path fill="#f7d788" fill-opacity="0.14" stroke="#f7d788" stroke-opacity="0.38" stroke-width="2" ')}</g>
  <circle cx="${W - PAD - 36}" cy="64" r="30" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
  <path d="M ${W - PAD - 36} 40 L ${W - PAD - 24} 58 L ${W - PAD - 36} 62 L ${W - PAD - 48} 58 Z" fill="#f7d788"/>
  <path d="M ${W - PAD - 36} 88 L ${W - PAD - 24} 70 L ${W - PAD - 36} 66 L ${W - PAD - 48} 70 Z" fill="#ffffff" opacity="0.8"/>
  <text x="${W - PAD - 92}" y="74" font-size="38" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(input.headline.slice(0, 32)))}</text>
  <text x="${W - PAD - 92}" y="118" font-size="24" fill="#d8dcf5" text-anchor="end">${rtl(esc(dateLine))}</text>
  <rect x="${PAD}" y="${MAST_H - 46}" width="150" height="36" rx="18" fill="#f7d788" opacity="0.16"/>
  <text x="${PAD + 75}" y="${MAST_H - 21}" font-size="22" font-weight="700" fill="#f7d788" text-anchor="middle">${rtl(esc(input.daypart))}</text>`;

  let y = MAST_H + BODY_TOP;

  // ---- چیپ عنوان تحلیل (تیتر پوستر — قربانی اولِ نردبان مربع) ----
  if (showTitle) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${titleH}" rx="16" fill="#0d1740" stroke="#f7d788" stroke-opacity="0.35" stroke-width="1.5"/>
  <rect x="${W - PAD - 12}" y="${y + 12}" width="6" height="${titleH - 24}" rx="3" fill="#f7d788"/>
  ${titleLines.map((ln, j) => `<text x="${W - PAD - 36}" y="${y + 46 + j * TITLE_LH}" font-size="30" font-weight="700" fill="#f7f0d9" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
    y += titleH + RIBBON_GAP + gapExtra;
  }

  // ---- چیپ بازه ----
  inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${PERIOD_H}" rx="12" fill="#f7d788" opacity="0.10"/>
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${PERIOD_H}" rx="12" fill="none" stroke="#f7d788" stroke-opacity="0.4" stroke-width="1.5"/>
  <circle cx="${W - PAD - 26}" cy="${y + PERIOD_H / 2}" r="6" fill="#f7d788"/>
  <text x="${W - PAD - 48}" y="${y + 34}" font-size="25" font-weight="700" fill="#f7d788" text-anchor="end">${rtl(esc(`بازهٔ پوشش: ${windowLabel}`))}</text>`;
  y += PERIOD_H + RIBBON_GAP + gapExtra;

  // ---- کاشی‌های آماری (۴ کاشی درشت) ----
  const tileW = (W - PAD * 2 - 3 * 12) / 4;
  inner += `
  ${statTiles.map((t, i) => {
    const tx = W - PAD - i * (tileW + 12); // راست‌به‌چپ: نخستین کاشی راست
    return `<rect x="${(tx - tileW).toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${STATS_H}" rx="14" fill="#ffffff" opacity="0.07"/>
  <rect x="${(tx - tileW).toFixed(1)}" y="${y}" width="${tileW.toFixed(1)}" height="${STATS_H}" rx="14" fill="none" stroke="${TILE_ACCENTS[i % TILE_ACCENTS.length]}" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="${(tx - tileW / 2).toFixed(1)}" y="${y + 52}" font-size="42" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(esc(t.value))}</text>
  <text x="${(tx - tileW / 2).toFixed(1)}" y="${y + 84}" font-size="21" fill="#aab6e8" text-anchor="middle">${rtl(esc(t.label))}</text>`;
  }).join('\n  ')}`;
  y += STATS_H + RIBBON_GAP + gapExtra;

  // ---- پنل «توزیع دسته‌های خبری» — نمودار میلهٔ افقی ----
  if (chartH > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${chartH}" rx="16" fill="#ffffff" opacity="0.06"/>
  <text x="${W - PAD - 18}" y="${y + PANEL_TITLE_H - 8}" font-size="26" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('توزیع دسته‌های خبری')}</text>
  <rect x="${PAD + 18}" y="${y + PANEL_TITLE_H}" width="${W - PAD * 2 - 36}" height="4" rx="2" fill="#ffffff" opacity="0.2"/>`;
    const labelW = 196; // منطقهٔ برچسب (راست) — نشان برداری داخلش
    const barMaxW = W - PAD * 2 - PANEL_PAD * 2 - labelW - 130;
    const maxCount = Math.max(1, ...cats.map((c) => c.count));
    cats.forEach((c, i) => {
      const ry = y + PANEL_TITLE_H + i * BAR_ROW_H + 8;
      const color = CAT_COLORS[c.cat] || '#8e9bc0';
      const bw = Math.max(10, Math.round((c.count / maxCount) * barMaxW));
      const barRight = W - PAD - PANEL_PAD - labelW - 30; // پایچهٔ چپِ منطقهٔ برچسب
      const barX = barRight - bw; // میله از راست به چپ
      inner += `
  <text x="${W - PAD - PANEL_PAD}" y="${ry + 21}" font-size="21" font-weight="700" fill="#e8ecff" text-anchor="end">${rtl(esc(c.label.slice(0, 18)))}</text>
  ${catGlyphSvg(barRight + 16, ry + 14, color, c.cat)}
  <rect x="${barX}" y="${ry}" width="${bw}" height="28" rx="8" fill="${color}" opacity="0.92"/>
  <text x="${barX - 14}" y="${ry + 21}" font-size="22" font-weight="700" fill="${color}" text-anchor="end">${rtl(esc(`${faDigits(String(c.count))} (${faDigits(String(c.share))}٪)`))}</text>`;
    });
    y += chartH + RIBBON_GAP + gapExtra;
  }

  // ---- پنل «ریتم ساعتی» — نوار ستونی (قربانی دومِ نردبان) ----
  if (showRhythm && rhythmH > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${rhythmH}" rx="16" fill="#ffffff" opacity="0.06"/>
  <text x="${W - PAD - 18}" y="${y + PANEL_TITLE_H - 8}" font-size="26" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('ریتم ساعتی بازه — رویداد در هر ساعت')}</text>
  <rect x="${PAD + 18}" y="${y + PANEL_TITLE_H}" width="${W - PAD * 2 - 36}" height="4" rx="2" fill="#ffffff" opacity="0.2"/>`;
    const n = rhythm.length;
    const maxC = Math.max(1, ...rhythm.map((r) => r.count));
    const areaW = W - PAD * 2 - PANEL_PAD * 2;
    const barW = Math.max(16, Math.min(60, Math.floor((areaW - (n - 1) * 10) / Math.max(1, n))));
    const totalW = barW * n + (n - 1) * 10;
    const leftEdge = PAD + PANEL_PAD + (areaW - totalW) / 2;
    const barsTop = y + PANEL_TITLE_H + 6;
    rhythm.forEach((r, i) => {
      const bh = Math.max(8, Math.round((r.count / maxC) * (RHYTHM_BARS_H - 24)));
      const bx = leftEdge + (n - 1 - i) * (barW + 10); // راست‌به‌چپ: نخستین ساعت راست
      const by = barsTop + (RHYTHM_BARS_H - 24) - bh;
      inner += `
  <rect x="${bx.toFixed(1)}" y="${by}" width="${barW}" height="${bh}" rx="6" fill="#f7d788" opacity="${r.count > 0 ? 0.92 : 0.35}"/>
  <text x="${(bx + barW / 2).toFixed(1)}" y="${by - 7}" font-size="19" font-weight="700" fill="#f7d788" text-anchor="middle">${rtl(faDigits(String(r.count)))}</text>
  <text x="${(bx + barW / 2).toFixed(1)}" y="${barsTop + RHYTHM_BARS_H - 24 + 22}" font-size="18" fill="#aab6e8" text-anchor="middle">${rtl(r.label)}</text>`;
    });
    y += rhythmH + RIBBON_GAP + gapExtra;
  }

  // ---- روبان منابع برتر + پانوشت (قربانی چهارمِ نردبان) ----
  if (srcH > 0) {
    const srcY = H - FOOTER_H - srcH - 8;
    inner += `
  <rect x="${PAD}" y="${srcY}" width="${W - PAD * 2}" height="${srcH}" rx="12" fill="#f7d788" opacity="0.10"/>
  <rect x="${PAD}" y="${srcY}" width="${W - PAD * 2}" height="${srcH}" rx="12" fill="none" stroke="#f7d788" stroke-opacity="0.4" stroke-width="1.5"/>
  <circle cx="${W - PAD - 34}" cy="${srcY + SRC_BASE / 2}" r="17" fill="#ffffff" opacity="0.9"/>
  ${catGlyphSvg(W - PAD - 34, srcY + SRC_BASE / 2, '#8a6a12', 'world')}
  <text x="${W - PAD - 64}" y="${srcY + 37}" font-size="24" font-weight="700" fill="#f7d788" text-anchor="end">${rtl(esc(`منابع پرمخاطب: ${srcLine}`.slice(0, 64)))}</text>`;
  }
  inner += `
  <text x="${W - PAD}" y="${H - 22}" font-size="20" fill="#8f9bd0" text-anchor="end">${rtl('رصدبان • اینفوگرافیک جامع اخبار')}</text>
  <text x="${PAD}" y="${H - 22}" font-size="20" fill="#8f9bd0" text-anchor="start">${rtl(esc(`${input.daypart} — ${dateLine}`.slice(0, 38)))}</text>`;

  return svgFrame(inner, H);
}

// ---------- ۵) SVG صفحات «برترین اخبار» — خالص ----------

/** SVG یک صفحهٔ «برترین اخبار» — رتبهٔ درشت + چیپ دسته + متر اهمیت. خالص.
 *  part.no = شمارهٔ صفحهٔ داستان (۱-پایه میان صفحات داستان)؛ برچسب نمایشی جلد را هم می‌شمارد. */
export function makeDigestStoriesSvg(model: DigestInfographicModel, page: ScoredDigestEvent[], part: { no: number; of: number }): string {
  const { input, windowLabel } = model;
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi}` : '';
  const partLabel = part.of > 1 ? `صفحهٔ ${faDigits(String(part.no + 1))} از ${faDigits(String(part.of))}` : '';
  const rowsH = page.length > 0 ? page.reduce((a, ev) => a + digestRowHeight(ev) + STORY_GAP, 0) - STORY_GAP : 0;
  const naturalH = MAST_LITE_H + BODY_TOP + rowsH + FOOTER_H;
  const H = squarePageHeight(naturalH, PAGE_H);
  const gapExtra = squareGapExtra(naturalH, PAGE_H, Math.max(1, page.length * 2));

  // ---- سربرگ نازک ----
  let inner = `
  <rect width="${W}" height="${MAST_LITE_H}" fill="url(#mast)"/>
  <circle cx="${W - 118}" cy="${MAST_LITE_H / 2}" r="56" fill="#ffffff" opacity="0.06"/>
  <text x="${W - PAD}" y="52" font-size="30" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc('برترین اخبار بازه'))}</text>
  <text x="${W - PAD}" y="92" font-size="21" fill="#d8dcf5" text-anchor="end">${rtl(esc([dateLine, input.daypart, windowLabel].filter(Boolean).join(' • ').slice(0, 52)))}</text>
  ${partLabel ? `<rect x="${PAD}" y="${MAST_LITE_H - 54}" width="190" height="36" rx="18" fill="#f7d788" opacity="0.16"/><text x="${PAD + 95}" y="${MAST_LITE_H - 29}" font-size="22" font-weight="700" fill="#f7d788" text-anchor="middle">${rtl(esc(partLabel))}</text>` : ''}`;

  // ---- ردیف‌های خبر ----
  let y = MAST_LITE_H + BODY_TOP;
  const startRank = (part.no - 1) * DIGEST_STORIES_PER_PAGE + 1;
  page.forEach((ev, i) => {
    const color = CAT_COLORS[ev.cat] || '#8e9bc0';
    const lines = digestHeadlineLines(ev.text, 3);
    const rowH = digestRowHeight(ev);
    const top = y + ROW_PAD_Y;
    const rank = faDigits(String(startRank + i));
    const label = stripCardEmoji(CAT_LABELS[ev.cat] || 'سایر').trim();
    const srcN = Array.isArray(ev.sources) ? new Set(ev.sources.filter((s) => s && s.trim())).size : 0;
    const mainSrc = ev.source || (ev.sources || [])[0] || 'رصدبان';
    const extra = srcN > 1 ? ` • به‌روایت ${faDigits(String(srcN))} منبع` : '';
    const tick = ev.verified ? ' • تیک‌دار' : '';
    const meta = `${mainSrc.slice(0, 26)} • ${ev.hhmm || '—'}${extra}${tick}`;
    const filled = digestMeterFilled(ev.score);
    const metaY = top + CHIP_H + lines.length * LINE_H + 32;

    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${rowH}" rx="14" fill="${i % 2 === 0 ? '#f6f8ff' : '#eef1fb'}"/>
  <rect x="${W - PAD - 5}" y="${y + 8}" width="5" height="${rowH - 16}" rx="2.5" fill="${color}"/>
  <circle cx="${W - PAD - 44}" cy="${top + CHIP_H / 2}" r="24" fill="${color}"/>
  <text x="${W - PAD - 44}" y="${top + CHIP_H / 2 + 9}" font-size="27" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(rank)}</text>
  <rect x="${W - PAD - 268}" y="${top + 4}" width="172" height="${CHIP_H - 8}" rx="18" fill="${color}" opacity="0.14"/>
  ${catGlyphSvg(W - PAD - 296, top + CHIP_H / 2, color, ev.cat)}
  <text x="${W - PAD - 312}" y="${top + CHIP_H / 2 + 9}" font-size="22" font-weight="700" fill="${color}" text-anchor="end">${rtl(esc(label.slice(0, 16)))}</text>`;
    // تیتر خبر — تمام‌عرضِ ردیف، پایین چیپ
    inner += `\n  ${lines.map((ln, j) => `<text x="${W - PAD - 18}" y="${top + CHIP_H + 30 + j * LINE_H}" font-size="26" fill="#242c55" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
    // نوار متا: منبع/ساعت/چندمنبعی (راست) + متر اهمیت (چپ)
    inner += `
  <text x="${W - PAD - 18}" y="${metaY}" font-size="21" fill="#6b76a8" text-anchor="end">${rtl(esc(meta))}</text>
  ${Array.from({ length: 5 }, (_, k) => {
    const mx = PAD + 16 + (4 - k) * 30; // راست‌به‌چپ: پرترین بند راستِ متر
    return `<rect x="${mx}" y="${metaY - 18}" width="24" height="10" rx="5" fill="${k < filled ? color : '#d9deee'}" opacity="${k < filled ? 0.95 : 1}"/>`;
  }).join('')}
  <text x="${PAD + 16 + 5 * 30 + 10}" y="${metaY - 8}" font-size="20" font-weight="700" fill="#6b76a8" text-anchor="start">${rtl(esc(`امتیاز ${faDigits(String(ev.score))}`))}</text>`;
    y += rowH + STORY_GAP + gapExtra;
  });

  // ---- پانوشت ----
  inner += `
  <text x="${W - PAD}" y="${H - 22}" font-size="20" fill="#8f9bd0" text-anchor="end">${rtl('رصدبان • اینفوگرافیک جامع اخبار')}</text>
  <text x="${PAD}" y="${H - 22}" font-size="20" fill="#8f9bd0" text-anchor="start">${rtl(esc(`${input.daypart} — ${partLabel || dateLine}`))}</text>`;

  return svgFrame(inner, H);
}

// ---------- ۶) رندر PNG — همه-یا-هیچ (عین analysis-card) ----------

function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** یک بازه → پوستر(های) PNG مربعی — جلد + صفحات برترین‌ها؛ نردبان فشردگی ۱۲→۹→۶
 *  سقف صفحات داستان را نگه می‌دارد؛ خالی/شکست → [] صادقانه (فراخواننده به متن می‌رود). */
export async function renderDigestInfographicPages(input: DigestInfographicInput): Promise<CardPng[]> {
  try {
    let maxStories = DIGEST_MAX_STORIES;
    let model = buildDigestModel(input, maxStories);
    let pages = paginateDigestStories(model.picked.top);
    while (pages.length > DIGEST_MAX_STORY_PAGES && maxStories > DIGEST_MIN_STORIES) {
      maxStories = Math.max(DIGEST_MIN_STORIES, maxStories - DIGEST_STORIES_PER_PAGE);
      model = buildDigestModel(input, maxStories);
      pages = paginateDigestStories(model.picked.top);
    }
    if (model.picked.kept.length === 0 || pages.length === 0) return [];
    const of = pages.length + 1; // جلد صفحهٔ ۱ است — برچسب داستان‌ها جلد را می‌شمارد
    const svgs: string[] = [makeDigestCoverSvg(model)];
    pages.forEach((pg, i) => { svgs.push(makeDigestStoriesSvg(model, pg, { no: i + 1, of })); });
    const out: CardPng[] = [];
    const sharp = (await import('sharp')).default;
    for (const svg of svgs) {
      if (!svg) return [];
      const d = svgDimsOf(svg);
      if (!d || d.w + d.h > BALE_DIM_SUM_MAX) return [];
      const png = await sharp(Buffer.from(svg), { density: renderDensityFor(d.w, d.h) }).png().toBuffer();
      const meta = await sharp(png).metadata();
      if (!meta.width || !meta.height || png.length < 5000) return [];
      out.push({ png, width: meta.width, height: meta.height });
    }
    return out; // همهٔ صفحات یا هیچ — اینفوگرافیک نیم‌کاره نمی‌رود
  } catch {
    return [];
  }
}
