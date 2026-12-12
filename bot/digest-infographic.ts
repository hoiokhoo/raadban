/**
 * 📊 لایهٔ دادهٔ خالص اینفوگرافیک جامع — گزینش، ضدتکرار، امتیاز و آمار بازه.
 *
 * تاریخچه: نسخهٔ ۱۲ دسامبر صبح، جلد/صفحات SVG مربعی همین فایل را می‌ساخت؛ خواستهٔ عصر
 * ۱۲ دسامبر (پرامپت استاد «سامانه هوشمند تولید اینفوگرافیک خبری») ساختار تحریریه‌ای
 * شش‌بخشی عمودی (۴:۵) + چرخه‌های هفتگی/ماهانه/فصلی/سالانه خواست — موتور رندر به
 * bot/infographic منتقل شد (design/svg/render/compose/cycles/archive) و این فایل
 * «داده»ی مشترک شد: امتیاز/گزینش/نمودارها — بدون هیچ SVG.
 *
 * الگوریتم گزینش (طراحی اختصاصی — همهٔ توابع خالص و تست‌پذیر):
 *  importanceScore (۰..۱۰۰ + وزن‌های آموخته از بازخورد دکمه‌ای کاربران) + پاداش
 *  چندمنبعی (هر منبع مستقل +۶ تا +۱۲) + تیک راستی‌آزمایی (+۴)؛ آستانهٔ ۵۵ همان آستانهٔ
 *  انتشار خبر است؛ روزِ کم‌خبر هرگز گرسنه نمی‌ماند (minKeep برترین).
 */
import { importanceScore, type LearnedTopic } from './news-intake';
import { categorizeFa, CAT_LABELS, normalizeFaForCat, type CatKey } from './categories';
import { wrapFaFull, stripCardEmoji } from './news-card';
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
  const maxStories = Math.max(1, opts.maxStories ?? 12);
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

/** توزیع دسته‌های خبری — شمارِ هر دسته + سهم؛ مرتب: بزرگ‌ترین اول؛ حداکثر maxRows. خالص. */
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

// ---------- تیتر — خالص ----------

/** خطوط تیتر خبر — تا ۳ خط (wrapFaFull مرز نویسه را می‌شکند نه میان‌واژه). خالص. */
export function digestHeadlineLines(text: string, maxLines = 3, chars = 40): string[] {
  return wrapFaFull(stripCardEmoji(text || ''), chars).slice(0, maxLines);
}

/** آستانهٔ ورود به اینفوگرافیک — همان آستانهٔ انتشار خبر (۵۵) */
export const DIGEST_DEFAULT_THRESHOLD = 55;
/** روز کم‌خبر: حداقل این تعداد برترین — گرسنگی ممنوع */
export const DIGEST_MIN_KEEP = 6;
