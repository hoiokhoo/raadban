/**
 * پیام‌های روزانهٔ رصدبان — صبحگاهی ۰۵:۴۵ و شبانگاهی ۲۱:۰۰ (به وقت کانال — ساعت‌ها تنظیمی است)
 * خواستهٔ کاربر (۱۰ نوامبر ۲۰۲۶): بسم‌الله + حدیث چهارده معصوم + تصویر طبیعت + تاریخ
 * سه‌گانه + مناسبت‌ها (+ اوقات شرعی فردا در پیام شبانگاهی). «صحت و اعتبار محتوا بر سرعت
 * انتشار اولویت دارد» — هیچ حدیث/مناسبت/زمان ساختگی تولید نمی‌شود.
 *
 * خواستهٔ کاربر ۲۰ نوامبر (ششم):
 *  • شب: «بسم الله الرحمن الرحیم در بالای حدیث ارسالی شب رو حذف کن بجاش بزار
 *    اللهم صل علی محمد و آل محمد و عجل فرجهم» — پیام شبانگاهی با صلوت آغاز می‌شود.
 *  • صبح: «زمان بندی پیام صبح رو بزار ۵:۴۵ صبح و هر صبح بعد از حدیث بدون قبل و بعد
 *    ذکر روز رو بزار مثلا یا ارحم الراحمین یا لا اله الا الله یا ...» — ذکر روزِ هفته
 *    (چرخش هفت‌تایی ذکرهای مشهور) بلافاصله پس از حدیث، تنها و بی‌پیشوند می‌آید.
 *
 * خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶ (بخش وقایع): «فقط وقایع تقویمی و مذهبی شهادت و ولادت و...
 *  داخل ایران و روزهای بین‌المللی و جهانی اعلام بشن — دیگه وقایع غیرمهم رو حذف کن».
 *  بنابراین: بلوک‌های «وقایع امروز/فردا در تاریخ» و «رویدادهای جهانی … در تاریخ» (ویکی‌پدیا)
 *  کلًا از هر دو پیام حذف شدند و مناسبت‌ها هم فقط با سفیدفهرست ANNOUNCED_OCCASION_CATS
 *  (رسمی/ملی و مذهبیِ ایران + روزهای جهانی) اعلام می‌شوند؛ وقایع تاریخی (مثل فرود بر ماه)
 *  در بانک می‌مانند اما دیگر اعلام نمی‌شوند.
 *
 * معماری: توابع خالص و تست‌پذیر + دو واکشی شبکه‌ای (تصویر ویکی‌مدیا). دفتر کل ربات =
 * فیلد daily از bot/state.json (هر چرخه در ریپو کامیت می‌شود — پس از ری‌استارت هم می‌ماند)؛
 * اپلیکیشن همین را به جدول‌های DailySettings/DailyRunLog/HadithUsage/DailyImageUsage آینه می‌کند.
 */
import { HADITH_BANK, INFALLIBLES, type HadithEntry, type InfallibleKey } from './hadiths-data';
import { OCCASIONS, type Occasion, type OccasionCategory, type OccasionCalendar } from './occasions-data';
import { tripleDateOf, shiftDateKey, type QamariBasis, type TripleDate } from './calendar';
import { formatPrayerBlock, computePrayerTimes, type PrayerSettings, type PrayerTimesDay } from './prayer';

// ---------- قالب‌بندی متن ----------

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function faDigits(s: string): string {
  return s.replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

function xmlEsc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** «05:00» → «۵:۰۰» — رقم فارسی و حذف صفر ابتدای ساعت */
export function faHhmm(hhmm: string): string {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec((hhmm || '').trim());
  if (!m) return '—';
  return faDigits(`${Number(m[1])}:${m[2]}`);
}

export const BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';

/** صلوت — سربرگ پیام شبانگاهی (خواستهٔ کاربر ۲۰ نوامبر ششم: «بسم الله … رو حذف کن بجاش
 *  بزار اللهم صل علی محمد و آل محمد و عجل فرجهم» — به‌جای بسم‌الله، بالای حدیث شب) */
export const SALAWAT = 'اللهم صل علی محمد و آل محمد و عجل فرجهم';

/** ذکرهای مشهور روزهای هفته — چرخش هفت‌تایی (شنبه تا جمعه؛ خواستهٔ کاربر ۲۰ نوامبر ششم:
 *  «هر صبح بعد از حدیث بدون قبل و بعد ذکر روز رو بزار مثلا یا ارحم الراحمین یا
 *  لا اله الا الله یا ...» — ذکرهای مشهور و مورد اتفاق؛ هیچ ذکر ساختگی نیست).
 *  ایندکس‌ها: ۰=شنبه … ۶=جمعه */
export const DAILY_DHIKR: string[] = [
  'یا ارحم الراحمین', // شنبه — نمونهٔ خود کاربر
  'لا اله الا الله', // یکشنبه — نمونهٔ خود کاربر
  'یا الله', // دوشنبه
  'سبحان الله', // سه‌شنبه
  'الحمد لله', // چهارشنبه
  'اللهم صل علی محمد و آل محمد', // پنج‌شنبه — روز صلوت
  'لا حول و لا قوة الا بالله', // جمعه
];

/** ذکر روزِ یک تاریخ «YYYY-MM-DD» — خالص و تست‌پذیر؛ تاریخ نامعتبر → '' (بدون ذکر،
 *  هیچ ذکرِ روزِ غلطی نشان داده نمی‌شود) */
export function dayDhikr(dateKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateKey || '').trim());
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return '';
  const dow = d.getUTCDay(); // ۰=یکشنبه … ۵=جمعه، ۶=شنبه
  const idx = dow === 6 ? 0 : dow + 1; // شنبه→۰، یکشنبه→۱، … جمعه→۶
  return DAILY_DHIKR[idx] || '';
}

// ---------- ضدتکرار حدیث (شناسه‌ای + معنایی) ----------

export interface HadithUsage { id: string; dateKey: string; kind: 'morning' | 'evening' }

/** نرمال‌سازی متن عربی برای تشخیص تکرار معنایی — حذف اعراب/نقطه‌گذاری، یکسان‌سازی حروف */
export function normalizeHadithArabic(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // اعراب و کشیده
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/[ىئيي]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(s: string): Set<string> {
  return new Set(normalizeHadithArabic(s).split(' ').filter((w) => w.length > 1));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

/** آیا نامزد با یکی از احادیثِ پیش‌تر منتشرشده هم‌مضمون است؟ (آستانهٔ محافظه‌کارانهٔ ۰٫۷۲) */
export function isSemanticDuplicate(candidate: string, usedArabic: string[]): boolean {
  const ct = tokensOf(candidate);
  for (const u of usedArabic) {
    if (jaccard(ct, tokensOf(u)) >= 0.72) return true;
  }
  return false;
}

export interface PickHadithOpts {
  kind: 'morning' | 'evening';
  dateKey: string;
  /** شناسه‌های به‌کاررفتهٔ دائمی — هرگز هرس نمی‌شود (بانک محدود است) */
  usedHadithIds: Record<string, HadithUsage>;
  /** نشانگر چرخش چهارده معصوم ۰..۱۳ — برای انتخاب متعادل */
  infallibleCursor: number;
}

export interface PickHadithResult {
  hadith: HadithEntry;
  nextCursor: number;
}

/** انتخاب حدیث: چرخش متعادل روی چهارده معصوم + ضدتکرار مطلق + ضدتکرار معنایی.
 *  هیچ‌کدام پیدا نشد → null (صادقانه: «بانک به پایان رسیده» — هیچ ساختگی). */
export function pickHadith(opts: PickHadithOpts): PickHadithResult | null {
  const usedIds = new Set(Object.keys(opts.usedHadithIds || {}));
  const usedArabic = HADITH_BANK.filter((h) => usedIds.has(h.id)).map((h) => h.arabic);
  const start = ((opts.infallibleCursor % INFALLIBLES.length) + INFALLIBLES.length) % INFALLIBLES.length;
  for (let i = 0; i < INFALLIBLES.length; i++) {
    const idx = (start + i) % INFALLIBLES.length;
    const inf = INFALLIBLES[idx];
    const candidates = HADITH_BANK.filter((h) => h.infallible === inf.key && !usedIds.has(h.id));
    for (const h of candidates) {
      if (isSemanticDuplicate(h.arabic, usedArabic)) continue;
      return { hadith: h, nextCursor: (idx + 1) % INFALLIBLES.length };
    }
  }
  return null;
}

/** پیام وضعیت بانک برای پنل مدیریت */
export function bankStatus(usedHadithIds: Record<string, HadithUsage>): { total: number; used: number; remaining: number; perInfallible: Array<{ name: string; total: number; used: number }> } {
  const used = new Set(Object.keys(usedHadithIds || {}));
  const perInfallible = INFALLIBLES.map((inf) => ({
    name: inf.name,
    total: HADITH_BANK.filter((h) => h.infallible === inf.key).length,
    used: HADITH_BANK.filter((h) => h.infallible === inf.key && used.has(h.id)).length,
  }));
  return { total: HADITH_BANK.length, used: used.size, remaining: HADITH_BANK.length - used.size, perInfallible };
}

// ---------- مناسبت‌ها ----------

const ORDER: OccasionCategory[] = ['official', 'religious', 'history-ir', 'world', 'history-world'];

/** سفیدفهرست دسته‌های مجازِ اعلام — خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶: «فقط وقایع تقویمی و مذهبی
 *  شهادت و ولادت و... داخل ایران و روزهای بین‌المللی و جهانی اعلام بشن — دیگه وقایع
 *  غیرمهم رو حذف کن». رسمی/ملی و مذهبی = وقایع تقویمی و مذهبیِ داخل ایران؛ world = روزهای
 *  بین‌المللی و جهانی. وقایع تاریخی ایران (history-ir) و جهان (history-world) — مثل فرود
 *  انسان بر ماه یا آغاز جنگ جهانی دوم — در بانک می‌مانند اما دیگر اعلام نمی‌شوند. */
export const ANNOUNCED_OCCASION_CATS: ReadonlySet<OccasionCategory> = new Set(['official', 'religious', 'world']);

function faYear(n: number | undefined): string {
  if (!n) return '';
  // سال میلادی/شمسی/هجری هر سه با ارقام فارسی
  return ` (${faDigits(String(n))})`;
}

export interface OccasionHit extends Occasion {
  calLabel: string;
}

/** مناسبت‌های مجازِ اعلامِ یک روز سه‌تقویمی — بدون ساختگی؛ خالی بود یعنی واقعاً مناسبت
 *  ثبت‌شده‌ای نیست. فقط دسته‌های سفیدفهرست ANNOUNCED_OCCASION_CATS برمی‌گردند (۱۲ دسامبر).
 *  فهرست مناسبت‌ها پارامتر اختیاری است (پیش‌فرض بانک) — برای آزمون با بانک ساختگی. */
export function matchOccasions(td: TripleDate, occasions: readonly Occasion[] = OCCASIONS): OccasionHit[] {
  const hits: OccasionHit[] = [];
  const calLabel: Record<OccasionCalendar, string> = { shamsi: 'شمسی', qamari: 'قمری', miladi: 'میلادی' };
  for (const o of occasions) {
    if (!ANNOUNCED_OCCASION_CATS.has(o.cat)) continue; // وقایع تاریخی اعلام نمی‌شوند (خواستهٔ ۱۲ دسامبر)
    const k = o.cal === 'shamsi' ? td.keys.j : o.cal === 'qamari' ? td.keys.h : td.keys.g;
    if (k.m === o.m && k.d === o.d) hits.push({ ...o, calLabel: calLabel[o.cal] });
  }
  return hits;
}

/** بلوک مناسبت‌ها — فهرست ساده و بی‌برچسب (خواستهٔ کاربر: «برچسب‌ها رو حذف کن»)
 *  خواستهٔ کاربر ۱۲ نوامبر ۲۰۲۶: «اگر مناسبتی نیست اینو نزار» — خالی → رشتهٔ خالی؛
 *  کل بخش از پیام حذف می‌شود (نه خط «در بانک نیست»). فقط دسته‌های سفیدفهرست اعلام
 *  می‌شوند (۱۲ دسامبر): رسمی/ملی، مذهبی، روزهای جهانی. ترتیب: رسمی/ملی، مذهبی، جهانی. */
export function formatOccasionsBlock(hits: OccasionHit[], dayLabel: 'امروز' | 'فردا', compact = false): string {
  if (hits.length === 0) return '';
  const L: string[] = [`<b>🎉 مناسبت‌های ${dayLabel}</b>`];
  const ordered = [...hits]
    .filter((h) => ANNOUNCED_OCCASION_CATS.has(h.cat)) // وقایع تاریخی هرگز اعلام نمی‌شوند (۱۲ دسامبر)
    .sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
  for (const h of ordered.slice(0, compact ? 6 : 10)) {
    L.push(`• ${xmlEsc(h.title)}${faYear(h.year)}`);
  }
  return L.length > 1 ? L.join('\n') : '';
}

// ---------- روزشمار تا اولین مناسبت ایرانی/اسلامی پیش‌رو ----------

/** دسته‌های مجاز روزشمار — خواستهٔ کاربر ۱۳ دسامبر ۲۰۲۶: «یه روزشمار تا اولین واقعهٔ
 *  تقویمی ایرانی اسلامی هم باشه — مثلا ... روز مانده تا شب یلدا یا روز پدر و تولد
 *  امام علی ع». فقط رسمی/ملی و مذهبی (تقویم ایرانی و اسلامی)؛ روزهای جهانی (world)
 *  و وقایع تاریخی در روزشمار نمی‌آیند — آن‌ها فقط در بلوک مناسبت‌های همان روز اعلام می‌شوند. */
const COUNTDOWN_CATS: ReadonlySet<OccasionCategory> = new Set(['official', 'religious']);

/** عنوان پیوستهٔ روزشمار — چند مناسبت هم‌روز: «A و B» یا «A، B و C» (تقسم فارسی) */
export function countdownTitle(hits: OccasionHit[]): string {
  const titles = [...hits]
    .filter((h) => COUNTDOWN_CATS.has(h.cat))
    .sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat))
    .map((h) => h.title);
  if (titles.length === 0) return '';
  if (titles.length === 1) return titles[0] || '';
  return `${titles.slice(0, -1).join('، ')} و ${titles[titles.length - 1]}`;
}

export interface OccasionCountdown {
  /** فاصله تا مناسبت از «امروزِ» پیام شبانه (شبِ ارسال) — همیشه ≥ ۲ */
  days: number;
  /** عنوان‌های پیوستهٔ مناسبت(های) هدف */
  title: string;
  /** مناسبت‌های همان روزِ هدف (برای نمایش/آزمون) */
  hits: OccasionHit[];
}

/** روزشمار تا اولین مناسبت ایرانی/اسلامی پیش‌رو (خواستهٔ کاربر ۱۳ دسامبر ۲۰۲۶).
 *  - از پس‌فردا آغاز می‌شود (k=۲): مناسبتِ خودِ فردا همان‌جا در «مناسبت‌های فردا»
 *    اعلام شده و تکرار در روزشمار ندارد — پس فاصله همیشه ≥ ۲ روز است.
 *  - روزبه‌روز با تاریخ سه‌تقویمی واقعی پیش می‌رود (شمسی/قمری/میلادی هم‌زمان)؛
 *    پس مناسبت‌های قمری مثل ۱۳ رجب هم درست پیدا می‌شوند.
 *  - تا افق ۴۰۰ روزی می‌گردد؛ هیچ → null (هیچ عدد ساختگی نمایش داده نمی‌شود).
 *  - فهرست مناسبت‌ها پارامتر اختیاری است (پیش‌فرض بانک) — برای آزمون با بانک ساختگی. */
export function nextIranianOccasionCountdown(
  todayKey: string,
  tz: string,
  qamariBasis: QamariBasis,
  horizon = 400,
  occasions: readonly Occasion[] = OCCASIONS,
): OccasionCountdown | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayKey)) return null;
  // اعتبارسنجی واقعی تاریخ — «2026-13-99» الگو را رد می‌کند اما تاریخ نیست؛ برگشتِ سرٔ تاریخ یعنی نامعتبر
  const [yy, mm, dd] = todayKey.split('-').map(Number);
  const probe = new Date(Date.UTC(yy, mm - 1, dd));
  if (probe.getUTCFullYear() !== yy || probe.getUTCMonth() !== mm - 1 || probe.getUTCDate() !== dd) return null;
  for (let k = 2; k <= horizon; k++) {
    const td = tripleDateOf(shiftDateKey(todayKey, k), tz, qamariBasis);
    const hits = matchOccasions(td, occasions).filter((h) => COUNTDOWN_CATS.has(h.cat));
    if (hits.length > 0) return { days: k, hits, title: countdownTitle(hits) };
  }
  return null;
}

/** خط روزشمار پیام شبانگاهی — «⏳ N روز مانده تا ...» با ارقام فارسی */
export function formatCountdownLine(cd: OccasionCountdown | null): string {
  if (!cd || !cd.title) return '';
  return `⏳ <b>${xmlEsc(faDigits(String(cd.days)))} روز مانده تا ${xmlEsc(cd.title)}</b>`;
}

// ---------- تصویر روز طبیعت — ویکی‌مدیا (مجوزدار، بدون کلید) ----------

export interface NatureImage {
  url: string; // آدرس مستقیم تصویر
  imageKey: string; // آدرس پایهٔ فایل — ضدتکرار
  title: string;
  pageUrl: string;
  artist: string;
  license: string;
  /** برچسب منبع برای کپشن — Wikimedia Commons | Openverse (CC) */
  sourceLabel: string;
}

const MORNING_QUERIES = [
  'sunrise mountain landscape',
  'misty forest morning',
  'river valley dawn',
  'green meadow sunrise',
  'lake sunrise calm',
  'forest trail morning light',
  'waterfall green landscape',
  'golden sunrise field',
];
const EVENING_QUERIES = [
  'sunset landscape sea',
  'starry sky mountains night',
  'moonlit lake night',
  'forest dusk twilight',
  'mountain sunset panorama',
  'sea horizon sunset calm',
  'night sky stars landscape',
  'sunset lake reflection',
];

const HUMAN_WORDS = /people|person|man\b|woman|portrait|crowd|child|silhouette|human|tourist|street|building|church|mosque|temple|statue|sculpture|city|urban/i;

async function getJson(url: string, timeoutMs = 15_000, headers?: Record<string, string>): Promise<unknown | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: headers ?? { 'User-Agent': 'RaadbanBot/1.0 (daily nature image; contact via repo)', Accept: 'application/json' }, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface CommonsPage {
  title?: string;
  imageinfo?: Array<{ url?: string; thumburl?: string; thumbwidth?: number; descriptionurl?: string; width?: number; extmetadata?: Record<string, { value?: string }> }>;
}

/** استخراج تصویر از پاسخ ویکی‌مدیا — تابع خالص تست‌پذیر */
export function pickNatureFromCommons(json: unknown, usedKeys: Set<string>): NatureImage | null {
  try {
    const pages = Object.values((json as { query?: { pages?: Record<string, CommonsPage> } })?.query?.pages || {});
    const cands: NatureImage[] = [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info) continue;
      const url = info.thumburl || info.url;
      if (!url) continue;
      const width = info.width || info.thumbwidth || 0;
      if (width && width < 1100) continue;
      const title = (p.title || '').replace(/^File:/, '');
      if (HUMAN_WORDS.test(title)) continue;
      const meta = info.extmetadata || {};
      const strip = (s: string | undefined) => (s || '').replace(/<[^>]+>/g, '').trim().slice(0, 120);
      cands.push({
        url,
        imageKey: (info.url || url).split('?')[0],
        title,
        pageUrl: info.descriptionurl || 'https://commons.wikimedia.org',
        artist: strip(meta.Artist?.value) || 'نامشخص',
        license: strip(meta.LicenseShortName?.value) || 'مشخص‌نشده',
        sourceLabel: 'Wikimedia Commons',
      });
    }
    const fresh = cands.filter((c) => !usedKeys.has(c.imageKey));
    const pool = fresh.length > 0 ? fresh : cands;
    if (pool.length === 0) return null;
    // انتخاب قطعی بر اساس ترکیب کلیدها — نه Math.random بی‌تست‌پذیر
    const idx = Math.abs(hashOf([...usedKeys].sort().join('|'))) % pool.length;
    return pool[idx];
  } catch {
    return null;
  }
}

const NO_IMAGE_WORDS = /banner|logo|icon|map|diagram|chart|graph|text|font|screenshot|drawing|painting|illustration|observatory|bridge|tower|skyline/i;

/** پارس پاسخ Openverse (تصاویر CC بدون کلید) — تابع خالص تست‌پذیر */
export function pickNatureFromOpenverse(json: unknown, usedKeys: Set<string>): NatureImage | null {
  try {
    const results = (json as { results?: Array<Record<string, unknown>> })?.results || [];
    const cands: NatureImage[] = [];
    for (const r of results) {
      const url = typeof r.url === 'string' ? r.url : '';
      if (!url) continue;
      const width = Number(r.width) || 0;
      const height = Number(r.height) || 0;
      if (width && width < 1100) continue;
      if (height && width && height / width > 1.1) continue; // عمودیِ خیلی بلند نه
      const title = typeof r.title === 'string' ? r.title : '';
      if (HUMAN_WORDS.test(title) || NO_IMAGE_WORDS.test(title)) continue;
      const license = [typeof r.license === 'string' ? r.license.toUpperCase() : '', typeof r.license_version === 'string' ? r.license_version : ''].filter(Boolean).join(' ') || 'CC';
      cands.push({
        url,
        imageKey: url.split('?')[0],
        title: title.slice(0, 140) || 'nature photo',
        pageUrl: typeof r.foreign_landing_url === 'string' ? r.foreign_landing_url : 'https://openverse.org',
        artist: (typeof r.creator === 'string' ? r.creator : '').trim().slice(0, 100) || 'نامشخص',
        license,
        sourceLabel: 'Openverse (CC)',
      });
    }
    const fresh = cands.filter((c) => !usedKeys.has(c.imageKey));
    const pool = fresh.length > 0 ? fresh : cands;
    if (pool.length === 0) return null;
    const idx = Math.abs(hashOf([...usedKeys].sort().join('|'))) % pool.length;
    return pool[idx];
  } catch {
    return null;
  }
}

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** واکشی تصویر طبیعت — منبع اول ویکی‌مدیا (۳ تلاش)، منبع دوم Openverse (CC بدون کلید).
 *  شکست هر دو → null (پیام بدون عکس + ثبت خطا، هیچ عکس ساختگی) */
export async function fetchNatureImage(kind: 'morning' | 'evening', dateKey: string, usedImages: Record<string, { dateKey: string; kind: string }>): Promise<NatureImage | null> {
  const queries = kind === 'morning' ? MORNING_QUERIES : EVENING_QUERIES;
  const q = queries[Math.abs(hashOf(`${kind}:${dateKey}`)) % queries.length];
  const usedKeys = new Set(Object.keys(usedImages || {}));

  // ۱) ویکی‌مدیا Commons — جست‌وجوی مستند با مجوز و عکاس
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(`filetype:bitmap ${q}`)}&gsrnamespace=6&gsrlimit=25&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1600`;
  for (const d of [0, 4000, 10_000]) {
    if (d > 0) await new Promise((r) => setTimeout(r, d));
    const json = await getJson(api);
    if (!json) continue;
    const picked = pickNatureFromCommons(json, usedKeys);
    if (picked) return picked;
  }

  // ۲) پشتیبان Openverse — تجمیع تصاویر CC (Flickr/StockSnap/…) با اطلاعات مجوز
  //  نکتهٔ عملی: Openverse با UA سفارشی پاسخ ۴۰۱/۵۰۴ می‌دهد — درخواست با هدر پیش‌فرض
  const ov = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license_type=commercial&size=large&page_size=20`;
  for (const d of [0, 5000]) {
    if (d > 0) await new Promise((r) => setTimeout(r, d));
    const json = await getJson(ov, 15_000, { Accept: 'application/json' });
    if (!json) continue;
    const picked = pickNatureFromOpenverse(json, usedKeys);
    if (picked) return picked;
  }
  return null;
}

// ---------- پیام‌ها ----------

export interface DailyContext {
  kind: 'morning' | 'evening';
  dateKey: string; // روزِ پیام (صبح: امروز؛ شب: امروز و تاریخ فردا)
  tz: string;
  qamariBasis: QamariBasis;
  city: string;
  prayer?: PrayerSettings;
  hadith: HadithEntry;
  image: NatureImage | null;
  /** ساعت تنظیمی پیام — فقط برای خط پایانی (پیش‌فرض ۰۵:۰۰ / ۲۱:۰۰) */
  morningHour?: string;
  eveningHour?: string;
}

export interface DailyMessage {
  text: string;
  photoUrl?: string;
  photoCaption?: string;
}

/** بلوک تاریخ — بدون برچسب (خواستهٔ صریح کاربر ۱۰ نوامبر ۲۰۲۶: «ننویس شمسی: یا میلادی: —
 *  این بخش‌ها رو حذف کن»). ماه‌ها خودْ گویا هستند: آبان = خورشیدی، رجب = قمری، نوامبر = میلادی.
 *  یادداشت مبنای تقویم قمری هم حذف شد (خواستهٔ صریح کاربر ۱۲ نوامبر ۲۰۲۶: «تقویم قمری بر
 *  مبنای ام‌القری رو حذف کن») — مبدأ محاسبه در تنظیمات و لاگ‌ها ثبت می‌شود، نه در پیام. */
function datesBlock(td: TripleDate, dayLabel: string): string {
  return [
    `📅 <b>${dayLabel}: ${xmlEsc(td.weekdayFa)}</b>`,
    `${xmlEsc(td.shamsi)} • ${xmlEsc(td.qamari)} • ${xmlEsc(td.miladi)}`,
  ].join('\n');
}

/** بلوک حدیث — بدون برچسب (خواستهٔ صریح کاربر: «فقط بنویس پیامبر اکرم(ص): متن حدیث»)
 *  گویندهٔ مستقیم + متن عربی + ترجمهٔ روان + منبع مستند — بدون هیچ سربرگ جداکننده */
function hadithBlock(h: HadithEntry): string {
  return [
    `<b>${xmlEsc(h.narrator)}:</b>`,
    `«${xmlEsc(h.arabic)}»`,
    '',
    `«${xmlEsc(h.persian)}»`,
    `📚 ${xmlEsc(h.source)}`,
  ].join('\n');
}

/** پیام صبحگاهی — متن کامل؛ عکس به‌صورت «کپشن همین پیام» می‌چسبد نه خبر جداگانه
 *  (خواستهٔ کاربر ۱۲ نوامبر ۲۰۲۶: «عکس صبحگاهی بدون توضیحات اضافه فقط به همون متن صبحگاهی
 *  اضافه بشه نه خبر جداگانه»). خواستهٔ ۱۲ نوامبر: سربرگ «پیام صبحگاهی رصدبان»، خط پایانی برند
 *  و خط منبع تصویر از پیام حذف شد — پیام مستقیم با بسم‌الله آغاز می‌شود و ثبت منبع/مجوز
 *  تصویر فقط در لاگ و state انجام می‌شود. مناسبت نبود → بخش مناسبت‌ها کلًا نمی‌آید.
 *  خواستهٔ ۲۰ نوامبر (ششم): بلافاصله پس از حدیث، «ذکر روز» — تنها، بدون هیچ پیشوند/پسوندی
 *  («بدون قبل و بعد») — می‌آید؛ چرخش هفت‌تایی (dayDhikr).
 *  ۱۲ دسامبر: بلوک وقایع تاریخی (ویکی‌پدیا) حذف شد — فقط مناسبت‌های تقویمی/مذهبی/جهانی. */
export function buildMorningMessage(ctx: DailyContext & { today: TripleDate; occasions: OccasionHit[] }): DailyMessage {
  const { today, occasions, hadith, image, dateKey } = ctx;
  const L: string[] = [
    `<b>${BISMILLAH}</b>`,
    '',
    hadithBlock(hadith),
  ];
  // ذکر روز — تنها و بی‌پیشوند، بلافاصله پس از حدیث (خواستهٔ ۲۰ نوامبر ششم)؛
  // تاریخ نامعتبر → بدون ذکر (هیچ ذکر روزِ غلطی نشان داده نمی‌شود)
  const dhikr = dayDhikr(dateKey);
  if (dhikr) L.push('', `<b>${xmlEsc(dhikr)}</b>`);
  L.push(
    '',
    datesBlock(today, 'امروز'),
  );
  const occ = formatOccasionsBlock(occasions, 'امروز');
  if (occ) L.push('', occ);
  // وقایع تاریخی (ویکی‌پدیا) — حذف کامل (خواستهٔ کاربر ۱۲ دسامبر: «دیگه وقایع غیرمهم رو حذف کن»)؛
  // بخش وقایع از این پس فقط وقایع تقویمی/مذهبی/جهانی یعنی همان بلوک مناسبت‌هاست.
  const text = L.join('\n');
  const msg: DailyMessage = { text };
  if (image) {
    msg.photoUrl = image.url;
    msg.photoCaption = text; // عکس با کپشنِ خودِ پیام صبحگاهی — نه پیام جداگانه
  }
  return msg;
}

/** پیام شبانگاهی — تاریخِ «فردا» + مناسبت‌های مجازِ فردا + اوقات شرعی فردا؛
 *  عکس شبانه به‌صورت «کپشن همین پیام» می‌چسبد نه خبر جداگانه (خواستهٔ کاربر ۱۲ نوامبر ۲۰۲۶).
 *  خواستهٔ ۲۰ نوامبر (ششم): «بسم الله الرحمن الرحیم در بالای حدیث ارسالی شب رو حذف کن بجاش
 *  بزار اللهم صل علی محمد و آل محمد و عجل فرجهم» — سربرگ شب صلوت است، نه بسم‌الله.
 *  ۱۲ دسامبر: بلوک‌های «وقایع فردا در تاریخ» و «رویدادهای جهانی فردا در تاریخ» حذف شدند —
 *  بخش «وقایع فردا» از این پس همان مناسبت‌های تقویمی/مذهبی/جهانی است (سفیدفهرست).
 *  ۱۳ دسامبر: درست زیر بلوک وقایع فردا، «روزشمار» تا اولین مناسبت ایرانی/اسلامی پیش‌رو
 *  (خواستهٔ کاربر: «مثلا ... روز مانده تا شب یلدا یا روز پدر و تولد امام علی ع»)؛
 *  مناسبتِ خودِ فردا تکرار نمی‌شود (روزشمار از پس‌فردا می‌شمارد) و نبودِ مناسبتِ نزدیک
 *  یعنی بدون خط روزشمار — هیچ عدد ساختگی. */
export function buildEveningMessage(ctx: DailyContext & { tomorrow: TripleDate; tomorrowOccasions: OccasionHit[]; prayerTimes: PrayerTimesDay | null; countdown?: OccasionCountdown | null }): DailyMessage {
  const { tomorrow, tomorrowOccasions, hadith, image, prayerTimes, city, countdown } = ctx;
  const L: string[] = [
    `<b>${SALAWAT}</b>`,
    '',
    hadithBlock(hadith),
    '',
    datesBlock(tomorrow, 'فردا'),
  ];
  const occ = formatOccasionsBlock(tomorrowOccasions, 'فردا', true);
  if (occ) L.push('', occ);
  const cd = formatCountdownLine(countdown ?? null);
  if (cd) L.push('', cd);
  if (prayerTimes) {
    L.push('', formatPrayerBlock(prayerTimes, city, tomorrow.shamsi));
  } else {
    L.push('', '🕌 اوقات شرعی فردا: محاسبهٔ نجومی در دسترس نبود — زمان اشتباه یا حدسی منتشر نمی‌شود.');
  }
  const text = L.join('\n');
  const msg: DailyMessage = { text };
  if (image) {
    msg.photoUrl = image.url;
    msg.photoCaption = text; // عکس با کپشنِ خودِ پیام شبانگاهی — نه پیام جداگانه
  }
  return msg;
}

/** ساخت پیام کامل بر اساس تنظیمات — بدون هیچ واکشی state؛ caller تصمیم ارسال/ثبت می‌گیرد */
export async function buildDailyMessage(input: {
  kind: 'morning' | 'evening';
  dateKey: string;
  tz: string;
  qamariBasis: QamariBasis;
  city: string;
  prayer: PrayerSettings;
  hadith: HadithEntry;
  image: NatureImage | null;
  /** ساعت تنظیمی پیام — فقط برای خط پایانی */
  morningHour?: string;
  eveningHour?: string;
}): Promise<DailyMessage> {
  const td = tripleDateOf(input.dateKey, input.tz, input.qamariBasis);
  if (input.kind === 'morning') {
    return buildMorningMessage({ ...input, today: td, occasions: matchOccasions(td) });
  }
  // شب: تاریخ فردا + روزشمار تا اولین مناسبت ایرانی/اسلامی پس از فردا (خواستهٔ ۱۳ دسامبر)
  const tomorrow = tripleDateOf(shiftDateKey(input.dateKey, 1), input.tz, input.qamariBasis);
  const pt = computePrayerTimes(shiftDateKey(input.dateKey, 1), input.prayer);
  const countdown = nextIranianOccasionCountdown(input.dateKey, input.tz, input.qamariBasis);
  return buildEveningMessage({ ...input, tomorrow, tomorrowOccasions: matchOccasions(tomorrow), prayerTimes: pt, countdown });
}
