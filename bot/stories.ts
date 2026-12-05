/**
 * حافظهٔ «ادامهٔ داستان» — خواستهٔ کاربر ۶ دسامبر ۲۰۲۶:
 * «حافظهٔ «ادامه داستان»: به تحلیل‌ها شمارهٔ دنباله بدهید (روایت رویدادهای چندروزه مثل
 *  مذاکرات: «پیشرفت ۳») — هیچ ربات ایرانی این را ندارد و برای خبر جنگ/دیپلماسی طلاست.»
 *
 * معماری — موتور «قطعی» بدون وابستگی به هوش مصنوعی برای شماره‌گذاری؛ AI فقط «کاشف» داستان تازه است:
 *  • داستان = روایت چندروزه (مذاکرات چندمرحله‌ای، بحران نظامی در جریان، محاکمه، آتش‌بس،
 *    تحریم‌چرخه و …) با عنوان بی‌طرف + کلیدواژه‌های تشخیصی خاص.
 *  • تطبیق قطعی: هر داستان با کلیدواژه‌هایش در متنِ رویدادهای بازه جست‌وجو می‌شود —
 *    «۲ کلیدواژهٔ متمایز» یا «۱ کلیدواژهٔ بلند/هم‌تأییدشده در ≥۲ متن» یعنی داستان ادامه دارد.
 *  • شمارهٔ دنباله (قسمت) = شمار «روزهای تهران»ی که داستان در آن‌ها دیده شده — هر روز حداکثر
 *    یک افزایش؛ همان روز تکرار شود فقط ارجاع می‌خورد (قسمت امروز). «پیشرفت ۳» کاربر یعنی
 *    روز سومِ همان داستان.
 *  • نمایش از قسمت ۲ به بالا — «ادامهٔ داستان» یعنی چندروزه؛ رویداد یک‌روزمصرف شماره نمی‌گیرد.
 *  • انقضا: ۱۰ روز بی‌اشاره = بسته‌شدن بی‌سروصدا؛ سقف ۴۰ داستان زنده در state.
 *
 * همهٔ توابع خالص و تست‌پذیرند — این فایل هیچ وابستگی‌ای ندارد (نه به bot.ts که ما را
 * import می‌کند — جلوگیری از چرخهٔ import؛ نه به فایل/شبکه). AI فقط در bot.ts
 * (spotNewStories) روی همین توابع سوار می‌شود.
 */

// ---------- مدل داده ----------

/** یک داستان چندروزهٔ زنده — ردیف state.stories */
export interface StoryLine {
  /** شناسهٔ یکتا «s<پایه۳۶>» — در callback بازخورد هم می‌نشیند */
  id: string;
  /** عنوان کوتاه بی‌طرف — «مذاکرات هسته‌ای ایران و آمریکا» */
  title: string;
  /** کلیدواژه‌های تشخیصی خاص (بدون واژه‌های عمومی) — تطبیق قطعی با همین‌هاست */
  keywords: string[];
  /** شمارهٔ دنباله = شمار روزهای دیده‌شدن (قسمت) */
  seq: number;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  /** آخرین روز تهرانِ دیده‌شدن «2026-12-06» — هر روز حداکثر یک bump */
  lastDay: string;
}

/** سقف داستان‌های زنده در state */
export const STORIES_CAP = 40;
/** روزهای بی‌اشاره تا بسته‌شدن بی‌سروصدا */
export const STORY_IDLE_DAYS = 10;
/** حداقل قسمت برای نمایش در بنر — «ادامه» یعنی چندروزه */
export const STORY_DISPLAY_MIN_SEQ = 2;
/** سقف داستان‌های هر بنر/کپشن */
export const STORY_BANNER_MAX = 3;
/** حداکثر داستان تازه در هر کشف AI */
export const STORY_NEW_PER_SPOT = 2;

/** واژه‌های عمومی ممنوع در کلیدواژهٔ داستان — با این‌ها هر متنی می‌خورد و شماره تقلبی می‌سازد */
export const STORY_KEYWORD_STOPWORDS = new Set([
  'ایران', 'تهران', 'آمریکا', 'امریکا', 'آمریکایی', 'اسرائیل', 'جنگ', 'خبر', 'گزارش', 'اعلام',
  'گفت', 'گفتنی', 'امروز', 'دیروز', 'فردا', 'جهان', 'کشور', 'کشورها', 'مردم', 'دولت', 'حکومت',
  'رئیس', 'رییس', 'جمهوری', 'وزیر', 'وزارت', 'نشست', 'پیام', 'بیان', 'اظهار', 'ادعا', 'واکنش',
  'مهم', 'ویژه', 'فوری', 'جدید', 'تازه', 'آخرین', 'پیشرفت', 'شرایط', 'وضعیت', 'بخش', 'موضوع',
  'سال', 'ماه', 'هفته', 'روز', 'شب', 'صبح', 'ساعت', 'شهر', 'استان', 'منطقه', 'دستگاه', 'قوه',
]);

// ---------- کمکی‌های خالص (بدون import از bot.ts — جلوگیری از چرخه) ----------

/** ارقام فارسی — نمایش کاربر؛ نسخهٔ محلی همان enToFaDigits (چرخهٔ import ممنوع) */
export function storyFaDigits(s: string): string {
  const FA = '۰۱۲۳۴۵۶۷۸۹';
  return String(s ?? '').replace(/[0-9]/g, (d) => FA[Number(d)]!);
}

/** نرمال‌سازی واژه برای تطبیق — حروف کوچک لاتین + فشرده‌سازی فاصله‌ها؛ نیم‌فاصله حفظ می‌شود (حزب‌الله) */
function normWord(w: string): string {
  return (w || '')
    .trim()
    .replace(/[\u200f\u200e]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** اعتبارسنجی کلیدواژهٔ تکی: ۴..۳۰ نویسه، بدون واژهٔ عمومی، بدون علامت/عددِ تنها */
export function isValidStoryKeyword(k: string): boolean {
  const w = normWord(k);
  if (w.length < 4 || w.length > 30) return false;
  if (STORY_KEYWORD_STOPWORDS.has(w)) return false;
  if (/^[\d\s.,;:!؟?()[\]]+$/.test(w)) return false; // فقط عدد/علامت
  return true;
}

/** ردیف state.stories را اعتبارسنجی می‌کند — state قدیمی/خراب هرگز چرخه را نمی‌کشد */
export function loadStories(raw: unknown): StoryLine[] {
  if (!Array.isArray(raw)) return [];
  const out: StoryLine[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const s = r as Partial<StoryLine>;
    const id = typeof s.id === 'string' ? s.id : '';
    const title = typeof s.title === 'string' ? s.title.trim() : '';
    if (!/^s[0-9a-z]+$/.test(id)) continue;
    if (!title || title.length > 90) continue;
    const kws = Array.isArray(s.keywords)
      ? s.keywords.filter((k): k is string => typeof k === 'string' && isValidStoryKeyword(k))
      : [];
    if (kws.length === 0) continue;
    const seq = Number(s.seq);
    if (!Number.isInteger(seq) || seq < 1 || seq > 9999) continue;
    if (typeof s.createdAt !== 'string' || typeof s.updatedAt !== 'string') continue;
    if (typeof s.lastDay !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.lastDay)) continue;
    out.push({ id, title, keywords: [...new Set(kws)].slice(0, 6), seq, createdAt: s.createdAt, updatedAt: s.updatedAt, lastDay: s.lastDay });
  }
  return out;
}

// ---------- تطبیق قطعی داستان در متن‌ها ----------

export interface StoryMatchResult {
  /** شناسهٔ داستان‌هایی که در این متن‌ها ادامه یافتند */
  matched: string[];
  /** برای هر داستانِ منطبق: چند کلیدواژه متمایز خورد و در چند متن */
  detail: Record<string, { keywordHits: number; textHits: number }>;
}

/** برون‌یابی «واژهٔ کامل» — مرز غیرحرفی؛ «برجام» داخل «برجامین» نمی‌خورد؛ نیم‌فاصله جزء واژه است */
function wordRegex(nk: string): RegExp {
  const escKw = nk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}_])${escKw}(?=$|[^\\p{L}\\p{N}_])`, 'u');
}

/**
 * تطبیق قطعی داستان‌ها در مجموعهٔ متن‌های بازه — قواعد ضد مثبت‌کاذب:
 *  • ≥۲ کلیدواژهٔ متمایز در کل پیکره → داستان ادامه دارد؛ یا
 *  • دست‌کم ۱ کلیدواژه در ≥۲ متن متفاوت (هم‌تأییدی)؛ یا
 *  • دقیقاً ۱ کلیدواژهٔ «بلند و خاص» (≥۸ نویسه) در ≥۱ متن — نمونه: «انرژی هسته‌ای».
 * خالص و تست‌پذیر.
 */
export function matchStoriesInTexts(texts: readonly string[], stories: readonly StoryLine[]): StoryMatchResult {
  const normTexts = (texts || []).map((t) => normWord(String(t || ''))).filter(Boolean);
  const joined = normTexts.join('\n');
  const matched: string[] = [];
  const detail: Record<string, { keywordHits: number; textHits: number }> = {};
  if (!joined.trim()) return { matched, detail };
  for (const st of stories) {
    const kws = [...new Set(st.keywords.map((k) => normWord(k)).filter(Boolean))];
    const regexes = kws.map((nk) => ({ len: nk.length, re: wordRegex(nk) }));
    const hitKws = regexes.filter((r) => r.re.test(joined));
    const keywordHits = hitKws.length;
    let textHits = 0;
    for (const nt of normTexts) {
      if (regexes.some((r) => r.re.test(nt))) textHits++;
    }
    const longestHit = hitKws.reduce((m, r) => Math.max(m, r.len), 0);
    const ok = keywordHits >= 2 || textHits >= 2 || (keywordHits === 1 && longestHit >= 8);
    if (ok) {
      matched.push(st.id);
      detail[st.id] = { keywordHits, textHits };
    }
  }
  return { matched, detail };
}

// ---------- شمارهٔ دنباله — هر روز تهران حداکثر یک افزایش ----------

export interface StoryBumpResult {
  stories: StoryLine[];
  /** داستان‌هایی که «امروز» قسمت جدید گرفتند (در بنر می‌آیند) */
  bumped: StoryLine[];
  /** کل داستان‌های منطبق (بumped + ارجاعِ همان امروز) */
  touched: StoryLine[];
}

/**
 * افزایش شمارهٔ دنبالهٔ داستان‌های منطبق — «قسمت» = شمار روزهای دیده‌شدن؛ هر روز تهران
 * فقط یک بار می‌شمارد (بستهٔ جنگ ساعت ۲۳ و تحلیل سحرگاهی ۰۵ روز بعد = دو قسمت طبیعی؛
 * ده کارت جنگ در یک شب = هنوز همان قسمتِ امشب). خالص.
 */
export function bumpStories(
  stories: readonly StoryLine[],
  matchedIds: readonly string[],
  dayKey: string,
  nowIso: string,
): StoryBumpResult {
  const ids = new Set(matchedIds);
  const bumped: StoryLine[] = [];
  const touched: StoryLine[] = [];
  const out = stories.map((st) => {
    if (!ids.has(st.id)) return st;
    const isToday = st.lastDay === dayKey;
    const next: StoryLine = isToday
      ? { ...st, updatedAt: nowIso }
      : { ...st, seq: Math.min(st.seq + 1, 9999), lastDay: dayKey, updatedAt: nowIso };
    touched.push(next);
    if (!isToday) bumped.push(next);
    return next;
  });
  return { stories: out, bumped, touched };
}

// ---------- داستان تازه (خروجی کشف AI) ----------

export interface StoryProposal {
  title: string;
  keywords: string[];
}

/** شباهت عنوان — جلوگیری از داستان تکراری («مذاکرات وین» ≈ «مذاکرات وین ۲») */
function titleSimilar(a: string, b: string): number {
  const norm = (s: string) => new Set(normWord(s).split(/[\s‌]+/).filter((w) => w.length > 2));
  const A = norm(a), B = norm(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size);
}

/**
 * افزودن داستان‌های تازهٔ پیشنهادی — سه صافی: (۱) عنوان/کلیدواژه معتبر، (۲) تکرارنیست
 * (شباهت عنوان ≥۰٫۵ یا هم‌پوشانی کلیدواژه ≥۲ = همان داستانِ موجود → به‌جای داستان جدید
 * «ادامه» همان روز می‌شود)، (۳) سقف ۲ داستان در هر کشف. خالص.
 */
export function addNewStories(
  stories: readonly StoryLine[],
  proposals: readonly StoryProposal[],
  dayKey: string,
  nowIso: string,
): { stories: StoryLine[]; added: StoryLine[]; duplicates: StoryLine[] } {
  const out = [...stories];
  const added: StoryLine[] = [];
  const duplicates: StoryLine[] = [];
  for (const p of proposals || []) {
    if (added.length >= STORY_NEW_PER_SPOT) break;
    const title = (p?.title || '').trim();
    if (title.length < 6 || title.length > 90) continue;
    const kws = [...new Set((p.keywords || []).map((k) => normWord(k)).filter((k) => isValidStoryKeyword(k)))].slice(0, 6);
    if (kws.length < 2) continue; // بدون دو کلیدواژهٔ خاص، تطبیق قطعی فردا ممکن نیست
    // تکرارنیست؟
    const dup = out.find(
      (st) => titleSimilar(st.title, title) >= 0.5 || st.keywords.filter((k) => kws.includes(normWord(k))).length >= 2,
    );
    if (dup) {
      if (dup.lastDay !== dayKey) {
        const i = out.findIndex((s) => s.id === dup.id);
        out[i] = { ...dup, seq: dup.seq + 1, lastDay: dayKey, updatedAt: nowIso };
        duplicates.push(out[i]!);
      }
      continue;
    }
    const id = `s${Math.floor(nowMsOf(nowIso) / 1000).toString(36)}${out.length.toString(36)}`;
    const st: StoryLine = { id, title, keywords: kws, seq: 1, createdAt: nowIso, updatedAt: nowIso, lastDay: dayKey };
    out.push(st);
    added.push(st);
  }
  return { stories: out, added, duplicates };
}

function nowMsOf(iso: string): number {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : Date.now();
}

// ---------- هرس: انقضا + سقف ----------

/** هرس داستان‌ها — ۱۰ روز بی‌اشاره = بسته؛ سقف ۴۰ زنده (جدیدترین می‌مانند). خالص. */
export function trimStories(stories: readonly StoryLine[], nowMs: number, idleDays = STORY_IDLE_DAYS, cap = STORIES_CAP): StoryLine[] {
  const idleMs = idleDays * 86_400_000;
  const alive = (stories || []).filter((st) => {
    const t = Date.parse(st.updatedAt);
    return Number.isFinite(t) && nowMs - t < idleMs;
  });
  alive.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return alive.slice(0, cap);
}

// ---------- نمایش ----------

/**
 * خط «📖 در جریان» — برای سربرگ تحلیل و کپشن کارت جنگ. فقط قسمت ≥۲ (چندروزه)؛
 * مرتب بر اساس تازگی شماره؛ حداکثر ۳ داستان. خروجی خالی = نمایشی نیست. خالص.
 */
export function formatStoryBanner(stories: readonly StoryLine[], ids: readonly string[], max = STORY_BANNER_MAX): string {
  const map = new Map(stories.map((s) => [s.id, s]));
  const picked = (ids || [])
    .map((id) => map.get(id))
    .filter((s): s is StoryLine => !!s && s.seq >= STORY_DISPLAY_MIN_SEQ)
    .sort((a, b) => b.seq - a.seq)
    .slice(0, max);
  if (picked.length === 0) return '';
  return `📖 در جریان: ${picked.map((s) => `${s.title} (قسمت ${storyFaDigits(String(s.seq))})`).join(' • ')}`;
}

/** بلوک زمینهٔ داستان برای پرامپت تحلیل — مدل بداند چه روایت‌هایی پیوسته‌اند و چند قسمت شده‌اند */
export function storyPromptBlock(stories: readonly StoryLine[], max = 8): string {
  const alive = [...(stories || [])].sort((a, b) => b.seq - a.seq).slice(0, max);
  if (alive.length === 0) return 'داستان چندروزهٔ زنده‌ای در جریان نیست.';
  return alive
    .map((s, i) => `${i + 1}) ${s.title} — قسمت ${storyFaDigits(String(s.seq))}${s.seq >= STORY_DISPLAY_MIN_SEQ ? ' (در بنر پیام می‌آید)' : ' (تازه آغازیده — هنوز در بنر نمی‌آید)'} [واژه‌ها: ${s.keywords.slice(0, 4).join('، ')}]`)
    .join('\n');
}

// ---------- کشف AI: پرامپت + اعتبارسنجی JSON ----------

/** پرامپت «دیده‌بان داستان‌های چندروزه» — کشف داستان تازه؛ ادامه‌سنجی قطعی است (بدون AI) */
export const DEFAULT_STORY_SPOTTER_PROMPT = `شما «دیده‌بان داستان‌های چندروزهٔ خبری» در تیم رصدبان هستید.
ورودی: (الف) داستان‌های موجود، (ب) رویدادهای یک بازهٔ چندساعته.

مأموریت: از میان رویدادهای بازه فقط روایت‌هایی را «داستان چندروزه» پیشنهاد کنید که فردا و پس‌فردا هم ادامه دارند و رصدشان ارزش دارد:
مذاکرات چندمرحله‌ای، بحران یا درگیری نظامی در جریان، آتش‌بس و فازهایش، محاکمه و کیفرخواست، چرخهٔ تحریم، بحران اقتصادی طولانی، انتخابات و مانورهای پیش از آن، تحقیق پارلمانی، پروندهٔ دیپلماتیک پیچیده، تنش هرمز/دریای سرخ، پروندهٔ هسته‌ای.

روایت‌های یک‌روزمصرف (حادثهٔ تک‌روز، اظهارنظر پراکنده، خبر اقتصادی لحظه‌ای، ورزش، جشن و سالگرد) هرگز داستان نمی‌شوند.
داستانِ موجود که ادامه یافت را تکرار نکنید — ادامه‌سنجی خودکار است؛ فقط داستان «تازه» بدهید.
اگر هیچ روایت چندروزه‌ای در بازه نیست، فهرست خالی بدهید. سقف ۲ داستان.

قواعد:
- عنوان: ۶ تا ۶۰ نویسه، کوتاه، بی‌طرف، بدون تاریخ و بدون شمارهٔ قسمت — «مذاکرات هسته‌ای ایران و آمریکا».
- کلیدواژه: ۲ تا ۶ واژهٔ «خاصِ همین داستان» که فقط در متن همین ماجرا بیاید؛ واژه‌های عمومی (ایران، جنگ، خبر، گزارش، نشست، وزیر و مانندشان) ممنوع است؛ ترکیب‌های دقیق مثل «مذاکرات غیرمستقیم» یا «برجام» بهترین‌اند.

فقط یک JSON معتبر بدهید و هیچ متن دیگری ننویسید:
{"new":[{"title":"…","keywords":["…","…"]}]}`;

export interface StorySpotOut {
  new: Array<StoryProposal>;
}

/** اعتبارسنجی سخت‌گیرانهٔ خروجی کشف AI — ردیف بد حذف؛ ساختار خراب = null (مسیر قطعی می‌ماند) */
export function validateStorySpotOut(x: unknown): StorySpotOut | null {
  if (!x || typeof x !== 'object') return null;
  const arr = (x as { new?: unknown }).new;
  if (!Array.isArray(arr)) return null;
  const out: Array<StoryProposal> = [];
  for (const r of arr.slice(0, STORY_NEW_PER_SPOT)) {
    if (!r || typeof r !== 'object') continue;
    const title = (r as { title?: unknown }).title;
    const kws = (r as { keywords?: unknown }).keywords;
    if (typeof title !== 'string' || title.trim().length < 6 || title.trim().length > 90) continue;
    if (!Array.isArray(kws)) continue;
    const clean = [...new Set(kws.filter((k): k is string => typeof k === 'string').map((k) => normWord(k)).filter((k) => isValidStoryKeyword(k)))].slice(0, 6);
    if (clean.length < 2) continue;
    out.push({ title: title.trim(), keywords: clean });
  }
  return { new: out };
}
