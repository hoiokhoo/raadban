/**
 * 🗂 آرشیو اینفوگرافیک‌ها — خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶: «تمامی این تحلیل‌ها … همشون
 * ذخیره بشن» + «گزارش ماهانه با تجمیع هفتکی‌ها» + فصلی/سالانه.
 *
 * هر گزارش منتشرشده (چهار نوبت روزانه + هفتگی/ماهانه/فصلی/سالانه) به یک «رکورد» فشرده
 * تبدیل و در state.infographicArchive ذخیره می‌شود: برترین خبرها با امتیاز/دسته/منبع،
 * توزیع دسته‌ها، منابع برتر و چشم‌انداز. همین رکوردها سوختِ تجمیع‌اند:
 *  هفتگی = نوبت‌های همین هفته؛ ماهانه = هفتگی‌ها + نوبت‌های همان ماه؛ فصلی/سالانه =
 *  تجمیع لایه‌ای همین رکوردها (بند خواسته: «با تجمیع هفتکی‌ها گزارش ماهانه»).
 *
 * سیاست حجم: رکوردها فشرده‌اند (≤۸ خبر × ۱۴۰ نویسه). نوبت‌ها ۱۳۰ روز می‌مانند — هفتگی‌ها
 * (۷ روز) و ماهانه‌ها (۳۰ روز) را با حاشیهٔ خیلی پوشش می‌دهند؛ رکوردهای تجمیعی ۵۰۰ روز
 * می‌مانند تا فصلی/سالانه لایه‌ای ساخته شوند؛ سالانه‌ها همیشه می‌مانند (۱ در سال). خالص.
 */
import type { CatKey } from '../categories';
import { digestDedupeKey } from '../digest-infographic';
import { CYCLE_ORDER, type InfoCycle } from './spec';

// ---------- رکورد ----------

/** یک خبر برستِ آرشیو — فشرده برای تجمیع */
export interface ArchivedStory {
  /** متن تیتر — ≤۱۴۰ نویسه */
  text: string;
  cat: CatKey;
  score: number;
  /** ISO */
  at: string;
  source: string;
  sourcesN: number;
  verified: boolean;
}

/** رکورد یک گزارش منتشرشده — سوخت تجمیع چرخه‌های بزرگ‌تر */
export interface InfographicRecord {
  /** شناسهٔ گزارش — «RB-W-20261218» */
  id: string;
  cycle: InfoCycle;
  /** کلید ضدتکرار چرخه */
  key: string;
  /** ISO انتشار */
  at: string;
  /** روز تهران انتشار — «2026-12-18» */
  dateKey: string;
  /** جلالی انتشار */
  jy: number; jm: number; jd: number;
  /** برچسب — «عصرگاهی» / «هفته‌ای که گذشت» */
  label: string;
  /** عنوان گزارش */
  headline: string;
  analysisTitle?: string;
  /** چشم‌اندازِ گزارش — ≤۴ بند (برای چشم‌انداز گزارش تجمیعی بعدی) */
  outlook: string[];
  total: number;
  kept: number;
  sourcesN: number;
  /** شمار خبرهای تیک‌دار/چندمنبعی منتخب */
  verifiedN: number;
  /** توزیع دسته‌ها — ≤۶ جفت */
  cats: Array<[CatKey, number]>;
  /** منابع پرتکرار — ≤۵ جفت */
  topSources: Array<[string, number]>;
  /** برترین خبرها — ≤۸ (نوبت) / ≤۱۲ (تجمیعی) */
  top: ArchivedStory[];
}

// ---------- سیاست حجم ----------

/** نوبت‌ها این‌قدر روز می‌مانند — پوشش هفتگی/ماهانه با حاشیه */
export const INFO_SHIFT_KEEP_DAYS = 130;
/** رکوردهای تجمیعی این‌قدر روز می‌مانند — پوشش فصلی/سالانهٔ لایه‌ای */
export const INFO_AGG_KEEP_DAYS = 500;
/** سقف مطلق رکوردها — بیمهٔ حجم state */
export const INFO_ARCHIVE_CAP = 560;
/** سقف خبرهای هر رکورد */
export const INFO_RECORD_TOP_CAP = 12;

/** افزودن رکورد — ضدتکرار با id؛ خالص. */
export function appendInfographicRecord(list: InfographicRecord[], rec: InfographicRecord): InfographicRecord[] {
  const out = (list || []).filter((r) => r && r.id !== rec.id);
  out.push(rec);
  return trimInfographicArchive(out);
}

/** برش آرشیو — عمر نوبت/تجمیعی + سقف مطلق (قدیمی‌ترین اول حذف). خالص. */
export function trimInfographicArchive(list: InfographicRecord[], nowMs = Date.now()): InfographicRecord[] {
  const shiftCut = nowMs - INFO_SHIFT_KEEP_DAYS * 86_400_000;
  const aggCut = nowMs - INFO_AGG_KEEP_DAYS * 86_400_000;
  const kept = (list || []).filter((r) => {
    if (!r || typeof r.id !== 'string') return false;
    const at = Date.parse(r.at || '');
    if (!Number.isFinite(at)) return false;
    if (r.cycle === 'annual') return true; // سالانه همیشه می‌ماند — ۱ در سال
    const cut = r.cycle === 'shift' ? shiftCut : aggCut;
    return at >= cut;
  });
  if (kept.length <= INFO_ARCHIVE_CAP) return kept;
  // سقف مطلق — قدیمی‌ترین اول حذف (سالانه/تجمیتی برتر: ترتیبِ ثابت تاریخ)
  return kept.sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || '')).slice(0, INFO_ARCHIVE_CAP);
}

/** شمارهٔ نسخهٔ بعدی چرخه — ۱ + شمار رکوردهای همان چرخه. خالص. */
export function nextEditionOf(list: InfographicRecord[], cycle: InfoCycle): number {
  return 1 + (list || []).filter((r) => r && r.cycle === cycle).length;
}

// ---------- ادغام برای تجمیع ----------

/** فیلتر بازهٔ تجمیع — هفتگی با تاریخ؛ بقیه با جلالی */
export interface MergeFilter {
  /** چرخهٔ هدف — فقط رکوردهای چرخه‌های کوچک‌تر ادغام می‌شوند (ماهانه = نوبت+هفتگی) */
  cycle: InfoCycle;
  /** شروع بازه (کلید روز تهران) — هفتگی: شنبهٔ هفته */
  sinceDateKey?: string;
  /** سال جلالی — ماهانه/فصلی/سالانه */
  jy?: number;
  /** ماه‌های شمسی پوشش — ماهانه/فصلی/سالانه */
  months?: number[];
}

/** پیکرهٔ ادغام‌شدهٔ چند رکورد — ورودی سازندهٔ گزارش تجمیعی */
export interface MergedCorpus {
  stories: ArchivedStory[];
  total: number;
  kept: number;
  verifiedN: number;
  recordsN: number;
  /** توزیع دسته‌های کل دوره — جفت‌های مرتب */
  cats: Array<[CatKey, number]>;
  /** منابع پرتکرار کل دوره */
  topSources: Array<[string, number]>;
  /** خبر مهمِ هر روز تهران — «2026-12-18» → مجموع kept (ریتم روزانهٔ هفتگی) */
  dayTotals: Array<[string, number]>;
  /** خبر مهمِ هر ماه شمسی — jm → مجموع kept (ریتم ماهانهٔ گزارش‌های تجمیعی) */
  monthTotals: Array<[number, number]>;
  /** اولین/آخرین روز پوشش — «شنبه ۱۴ آذر تا جمعه ۲۰ آذر» از همین دو کلید ساخته می‌شود */
  firstDateKey: string;
  lastDateKey: string;
  /** آخرین رکورد — چشم‌اندازش مبنای «چشم‌انداز دورهٔ بعد» می‌شود */
  lastRecord?: InfographicRecord;
}

/** آیا رکورد در بازهٔ فیلتر است؟ خالص. */
function recordInFilter(r: InfographicRecord, f: MergeFilter): boolean {
  if (!r || typeof r.at !== 'string') return false;
  // فقط چرخه‌های پایین‌تر از هدف — ماهانه = نوبت+هفتگی؛ سالانه = همهٔ لایه‌ها به‌جز خودش
  const lvl = CYCLE_ORDER.indexOf(r.cycle);
  if (lvl < 0 || lvl >= CYCLE_ORDER.indexOf(f.cycle)) return false;
  if (f.sinceDateKey && (!r.dateKey || r.dateKey < f.sinceDateKey)) return false;
  if (f.jy !== undefined && r.jy !== f.jy) return false;
  if (f.months && !f.months.includes(r.jm)) return false;
  return true;
}

/** ادغام رکوردهای بازه — خبرها ضدتکرار (کلید digestDedupeKey) و رتبه: امتیاز نزولی سپس
 *  تازه‌تر؛ آمارها جمع زده می‌شوند. خالص و تست‌پذیر. */
export function mergeRecordsForCycle(records: InfographicRecord[], f: MergeFilter): MergedCorpus {
  const inRange = (records || []).filter((r) => recordInFilter(r, f));
  // جمع آمارها
  let total = 0, kept = 0, verifiedN = 0;
  const catMap = new Map<CatKey, number>();
  const srcMap = new Map<string, number>();
  const dayMap = new Map<string, number>();
  const monthMap = new Map<number, number>();
  const dateKeys: string[] = [];
  const pool: ArchivedStory[] = [];
  for (const r of inRange) {
    total += Math.max(0, r.total | 0);
    kept += Math.max(0, r.kept | 0);
    verifiedN += Math.max(0, r.verifiedN | 0);
    if (r.dateKey) {
      dateKeys.push(r.dateKey);
      dayMap.set(r.dateKey, (dayMap.get(r.dateKey) || 0) + Math.max(0, r.kept | 0));
    }
    monthMap.set(r.jm, (monthMap.get(r.jm) || 0) + Math.max(0, r.kept | 0));
    for (const [c, n] of r.cats || []) catMap.set(c, (catMap.get(c) || 0) + Math.max(0, n | 0));
    for (const [s, n] of r.topSources || []) srcMap.set(s, (srcMap.get(s) || 0) + Math.max(0, n | 0));
    for (const s of r.top || []) {
      if (!s || typeof s.text !== 'string' || !s.text.trim()) continue;
      pool.push(s);
    }
  }
  // ضدتکرار بین رکوردها (نوبت‌ها و هفتگی هم‌پوشان‌اند) — برترینِ هر خوشه می‌ماند
  const dedupKeySeen = new Set<string>();
  const stories: ArchivedStory[] = [];
  const ranked = pool.sort((a, b) => (b.score || 0) - (a.score || 0) || Date.parse(b.at || '') - Date.parse(a.at || ''));
  for (const s of ranked) {
    const key = digestDedupeKey(s.text);
    if (key && dedupKeySeen.has(key)) continue;
    if (key) dedupKeySeen.add(key);
    stories.push(s);
  }
  const cats = [...catMap.entries()].sort((a, b) => b[1] - a[1]);
  const topSources = [...srcMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const dayTotals = [...dayMap.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const monthTotals = [...monthMap.entries()].sort((a, b) => a[0] - b[0]);
  const sortedDates = dateKeys.slice().sort();
  const last = inRange.slice().sort((a, b) => Date.parse(a.at || '') - Date.parse(b.at || '')).pop();
  return {
    stories,
    total,
    kept,
    verifiedN,
    recordsN: inRange.length,
    cats,
    topSources,
    dayTotals,
    monthTotals,
    firstDateKey: sortedDates[0] || '',
    lastDateKey: sortedDates[sortedDates.length - 1] || '',
    lastRecord: last,
  };
}
