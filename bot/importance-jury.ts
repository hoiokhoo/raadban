/**
 * ⚖️ گیت ۹ — داوری هوشمند اهمیت — خواستهٔ کاربر ۱۴ دسامبر ۲۰۲۶:
 * «برای حذف اخبارهای غیرمهم و کاهش انتشار اخبار بی اهمیت یه فکری کن».
 *
 * هشت گیت قطعیِ news-intake (تبلیغ/توییت‌نما/تاریخی/ورزش/غیرمرتبط/شعاری/کم‌اهمیت) واژه‌محورند
 * و مرزشان همین است: خبرِ «واژهٔ مهم‌دارِ بی‌مضمون» (متن استانی با یک «قیمت» یا «بازار»)
 * از آستانهٔ ۵۵ می‌گذرد و کانال را با خبر بی‌اهمیت پر می‌کند. این گیت داوری «معنایی» است:
 *
 *   اسلات انتشار (≤۱۶ مورد) → یک فراخوانِ مدل متنیِ «رایگان» OpenRouter (همان زنجیرهٔ
 *   متنِ اینفوگرافیک — بدون شارژ) → امتیاز اهمیت ۰..۱۰۰ برای هر مورد → مواردِ
 *   «بی‌اهمیت» از انتشار حذف و در آرشیو تحلیل می‌مانند.
 *
 * اصول نامتجاوزپذیر (بر پایهٔ فرهنگِ همین ربات — «خبری از قلم نمی‌افتد» فقط برای خبرِ مهم):
 *  سپر سپرهای سخت — جنگ/ایران (امتیاز قطعی ≥۹۵) و خبرِ چندمنبعی (≥۲ منبع مستقل = تیک
 *  قطعی) هرگز به داوری فرستاده نمی‌شوند تا حذف شوند؛ نوار protect (پیش‌فرض ۷۵) هم
 *  مصون است — مدل فقط مرزِ خاکستریِ ۵۵..۷۴ را می‌بیند.
 *  شکست‌گشایی صادقانه — هر شکست مدل/شبکه/پارس = بدون حذف (fail-open؛ رفتار هشت گیت
 *  پیشین دست‌نخورده). هیچ حکمی از حافظهٔ خودِ مدل ساخته نمی‌شود.
 *  سپر بی‌اعتمادی — اگر مدل بیش از ۶۰٪ موارد را بی‌اهمیت گفت، حکمش مردود است (مدلِ
 *  خراب نباید کانال را لال کند — درسِ «اخبار بعد از صبح متوقف شدند» ۱۳ دسامبر) و هیچ
 *  حذفی انجام نمی‌شود.
 *  کش ورداث — حکم هر متن ۱۲ ساعت کش می‌شود (state.juryCache)؛ خبرِ مانده در صف دوباره
 *  هزینهٔ مدل نمی‌دهد و بازگشتِ همان متن از کانال دیگر دوباره داوری نمی‌شود.
 *
 * همهٔ توابع خالص آزمون‌پذیرند؛ فقط runImportanceJury شبکه می‌زند.
 */

import { FREE_TEXT_MODEL_LADDER } from './ai-infographic';

// ---------- ثابت‌ها و پیکربندی ----------

/** حکم داوری برای یک متن */
export interface JuryVerdictValue {
  /** امتیاز اهمیت ۰..۱۰۰ از داوری مدل */
  s: number;
  /** زمان داوری — مهر epoch برای کش */
  at: number;
}

/** کش حکم‌ها — state.juryCache */
export type JuryCache = Record<string, JuryVerdictValue>;

/** عمر کش حکم — هم‌قد TTL صف انتشار (۱۲ ساعت): حکمِ کهنه با متنِ کهنه هر دو می‌روند */
export const JURY_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

/** سقف اندازهٔ کش — هرس بر پایهٔ کهنگی؛ خبرِ بیشتر از TTL صف اصلاً نمی‌ماند */
export const JURY_CACHE_MAX = 600;

/** امتیاز داوریِ زیرِ این = بی‌اهمیت → حذف از انتشار (پیش‌فرض ۴۰ = به‌مراتب زیر آستانهٔ ۵۵) */
export const JURY_DROP_BELOW = 40;

/** امتیاز قطعیِ بالای این = نوار مصون — هرگز به داوریِ حذف فرستاده نمی‌شود (خبرِ مهم واقعی) */
export const JURY_PROTECT_SCORE = 75;

/** سپر بی‌اعتمادی — نسبتِ حذفِ بالاتر از این یعنی حکمِ مدل مردود و بدون حذف */
export const JURY_MAX_DROP_RATIO = 0.6;

/** هر متن حداکثر این‌قدر به داوری می‌رود — ۱۶ مورد × ۳۰۰ نویسه ≈ ۵KB؛ سقفِ توکنِ مدل رایگان */
export const JURY_ITEM_MAX_CHARS = 300;

// ---------- کش حکم‌ها (خالص) ----------

/** نرمال‌سازی متن برای کلید کش — نویسه‌های جهت/فاصله‌های تکراری بی‌اثر می‌شوند */
export function juryTextKey(text: string): string {
  const t = (text || '')
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
  // FNV-1a 32bit — سبک و کافی برای کلید کش
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.codePointAt(i)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `j${h.toString(16)}`;
}

/** حکمِ کش‌شدهٔ معتبر — انقضا خورده = null. خالص. */
export function juryCacheGet(cache: JuryCache | undefined | null, text: string, now = Date.now()): number | null {
  if (!cache) return null;
  const v = cache[juryTextKey(text)];
  if (!v || typeof v.s !== 'number' || !Number.isFinite(v.s)) return null;
  if (now - v.at > JURY_CACHE_TTL_MS) return null;
  return Math.max(0, Math.min(100, v.s));
}

/** نوشتن حکم در کش + هرسِ اندازه (قدیمی‌ترین‌ها بیرون می‌ریزند). خالص — نمونهٔ نو می‌دهد. */
export function juryCachePut(cache: JuryCache | undefined | null, text: string, s: number, now = Date.now()): JuryCache {
  const out: JuryCache = { ...(cache || {}) };
  out[juryTextKey(text)] = { s: Math.max(0, Math.min(100, Math.round(s))), at: now };
  const keys = Object.keys(out);
  if (keys.length > JURY_CACHE_MAX) {
    const byAge = keys.sort((a, b) => (out[a]!.at - out[b]!.at));
    for (const k of byAge.slice(0, keys.length - JURY_CACHE_MAX)) delete out[k];
  }
  return out;
}

// ---------- پرامپت و پارس (خالص) ----------

/** پرامپت داوری — فهرست شماره‌دار + خواستهٔ JSON یک‌به‌یک. خالص.
 * (۱۵ دسامبر) دستورهای «صفر قطعی» برای ورزش/فرهنگ/سرگرمی/سبک‌زیست اضافه شد —
 *  خواستهٔ صریح کاربر: «اخبار ورزشی، فرهنگی و ... غیر مهم اصلا ارسال نشن». */
export function buildJuryPrompt(texts: string[]): string {
  const list = texts.map((t, i) => `${i + 1}. ${t.replace(/\s+/g, ' ').trim().slice(0, JURY_ITEM_MAX_CHARS)}`).join('\n');
  return `تو «سردبیر اهمیت» یک کانال خبری فارسیِ ایران‌محور هستی — مخاطبش از اخبار جنگ/امنیت/ایران/اقتصاد کلان/دیپلماسی جهان پیگیری می‌کند.
برای «هر» شماره از فهرست خبرهای زیر، امتیاز اهمیت ۰ تا ۱۰۰ بده که چه اندازه ارزش انتشار در چنین کانالی دارد.

ملاک امتیاز بالا (۶۰ و بالاتر): جنگ/درگیری/امنیت/تحریم/ایران و منطقه/اقتصاد کلان و بازارهای جهانی/دیپلماسی در سطح سران و نهادهای بزرگ/حوادث بزرگ/حقوقی-سیاسی اثرگذار.
ملاک امتیاز پایین (زیر ۴۰): خبر استانی و تشریفاتی (افتتاح، مراسم، جلسه اداری)، اظهارات مدیران محلی، راهنما و آموزش، معرفی محصول/اطلاع‌رسانی تبلیغ‌گونه، رویداد فرهنگی-پزشکی روتین، موضع‌گیری‌های تکراری بی‌خبرِ تازه.
امتیاز صفر تا ۱۵ «قطعی» (هرچه هم واژهٔ مهم داشته باشد — درون بافت سرگرمی، ارزش خبری کانال را ندارد):
- ورزش (نتیجه/گل/لیگ/مسابقه/مدال/انتقال بازیکن/قهرمانی باشگاهی) مگر رویداد غیرورزشیِ سنگین (حمله/تصادف/فوت در ورزشگاه).
- سینما/سریال/تئاتر/کنسرت/موسیقی/کتاب و ادبیات/مد و جشنواره‌های هنری/سلبریتی و شبکه‌های اجتماعی.
- سبک‌زندگی، آشپزی، زیبایی، گردشگری و سرگرمی‌های عمومی.
قواعد:
- فقط خودِ خبر را بسنج؛ هیچ واژه، نام یا رویداد تازه اضافه نکن.
- «مفهوم» را بسنج نه «واژه» را: خبرِ بی‌بُعد با یک واژهٔ مهم (مثلاً «قیمت» در تشریفات استانی) مهم نیست؛ چندمفهومی بودن (رویداد + سمت+سازمان + عدد) نشانهٔ خبر واقعی است.
- عدد ۰ تا ۱۰۰ (لاتین) برای هر شماره؛ هیچ شماره‌ای را جا نینداز.
- خروجی فقط و فقط این JSON (بدون هیچ متن اضافه): {"v":[{"n":1,"s":72},...]} — s با رقم لاتین.

فهرست خبرها:
${list}`;
}

/** پارس پاسخ داوری — بلوک استدلال/فنس برداشته می‌شود؛ «همهٔ» شماره‌ها باید امتیاز عددی ۰..۱۰۰
 *  داشته باشند وگرنه null (fail-open). خالص. */
export function parseJuryVerdicts(raw: string, count: number): Map<number, number> | null {
  if (!raw || count <= 0) return null;
  let t = (raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence && fence[1] && fence[1].includes('{')) t = fence[1].trim();
  const i = t.indexOf('{');
  const j = t.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  let obj: unknown;
  try {
    obj = JSON.parse(t.slice(i, j + 1));
  } catch {
    return null;
  }
  const arr = (obj as { v?: unknown })?.v;
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const out = new Map<number, number>();
  for (const e of arr) {
    const n = Number((e as { n?: unknown })?.n);
    const s = Number((e as { s?: unknown })?.s);
    if (!Number.isInteger(n) || n < 1 || n > count || !Number.isFinite(s)) return null;
    out.set(n, Math.max(0, Math.min(100, s)));
  }
  // یک‌به‌یک بودن — هر شماره ۱..count حتماً امتیاز دارد (جادادن = حکم ناقص = بی‌اعتبار)
  if (out.size < count) return null;
  return out;
}

// ---------- اعمال حکم (خالص) ----------

export interface JuryApplyOpts {
  /** تابع امتیاز قطعیِ همان متن (importanceScore با وزن‌های آموخته) */
  detScoreOf: (text: string) => number;
  /** سپر مصونیت اضافی — مثلاً خبر چندمنبعی (ids.length > 1) هرگز حذف نمی‌شود */
  isProtected?: (item: unknown) => boolean;
  /** امتیاز داوریِ زیرِ این = حذف */
  dropBelow?: number;
  /** امتیاز قطعیِ بالای این = نوار مصون */
  protectScore?: number;
  /** سپر بی‌اعتمادی — نسبت حذفِ بیش از این = حکم مردود */
  maxDropRatio?: number;
}

export interface JuryApplyResult<T> {
  keep: T[];
  dropped: T[];
  /** true = مدل بیش‌ازحد حذف خواست و حکمش مردود شد — هیچ حذفی انجام نشد */
  distrusted: boolean;
}

/** اعمال حکم داوری روی موارد اسلات — فقط مرز خاکستری (امتیاز قطعی < protectScore و بدون
 *  سپر) حذف‌شدنی است؛ سپر بی‌اعتمادی همیشه برقرار. خالص. */
export function applyJuryVerdicts<T extends { text: string }>(
  items: T[],
  verdicts: Map<number, number> | null,
  opts: JuryApplyOpts,
): JuryApplyResult<T> {
  const dropBelow = opts.dropBelow ?? JURY_DROP_BELOW;
  const protect = opts.protectScore ?? JURY_PROTECT_SCORE;
  const maxRatio = opts.maxDropRatio ?? JURY_MAX_DROP_RATIO;
  if (!verdicts || verdicts.size === 0 || items.length === 0) {
    return { keep: items.slice(), dropped: [], distrusted: false };
  }
  // فقط مواردِ «غیرمصون» حذف‌شدنی‌اند — شماره‌گذاری بر پایهٔ خودِ فهرست ورودی
  const candidates: Array<{ idx: number }> = [];
  for (let i = 0; i < items.length; i++) {
    const det = opts.detScoreOf(items[i]!.text);
    if (det >= protect) continue; // نوار مصون — خبر مهمِ واژه‌دار
    if (opts.isProtected?.(items[i])) continue; // سپر فراخواننده (چندمنبعی و…)
    candidates.push({ idx: i });
  }
  const drops = candidates.filter(({ idx }) => (verdicts.get(idx + 1) ?? 100) < dropBelow);
  // سپر بی‌اعتمادی — مدلِ خراب نباید کانال را لال کند؛ حکم مردود = بدون حذف. نسبت بر
  // «داوری‌شده‌ها» سنجیده می‌شود (مصون‌ها اصلاً داوری نمی‌گیرند) و فقط از ۳ مورد به بالا —
  // حذفِ تک‌موردیِ حکم‌شده به ۳۹- هم اطمینان‌پذیر است (سیگنالِ هر مورد قوی است؛ نسبتِ نمونهٔ
  // کوچک فقط نویز است). نمونهٔ <۳ با نسبت ۱۰۰٪ مردود نمی‌شود.
  const judged = items.reduce((n, _, i) => n + (verdicts.has(i + 1) ? 1 : 0), 0);
  if (judged >= 3 && drops.length / judged > maxRatio) {
    return { keep: items.slice(), dropped: [], distrusted: true };
  }
  const dropSet = new Set(drops.map(({ idx }) => idx));
  return {
    keep: items.filter((_, i) => !dropSet.has(i)),
    dropped: items.filter((_, i) => dropSet.has(i)),
    distrusted: false,
  };
}

// ---------- داوری زنده (شبکه) ----------

export interface JuryRunOpts {
  /** کلید OpenRouter — همان کلید متن ربات؛ خالی = داوری خاموش (fail-open) */
  openRouterKey: string;
  detScoreOf: (text: string) => number;
  isProtected?: (item: unknown) => boolean;
  /** کش حکم‌ها — state.juryCache؛ خوانده/نوشته می‌شود (نمونهٔ تازه برمی‌گردد) */
  cache?: JuryCache | null;
  now?: number;
  /** سقف مدل‌های نردبان — صرفه‌جویی زمان چرخه (پیش‌فرض ۲ × ۴۵ثانیه) */
  maxModels?: number;
  timeoutMs?: number;
  /** امتیاز داوریِ زیرِ این = حذف (پیش‌فرض JURY_DROP_BELOW) */
  dropBelow?: number;
  /** امتیاز قطعیِ بالای این = نوار مصون (پیش‌فرض JURY_PROTECT_SCORE) */
  protectScore?: number;
  /** سپر بی‌اعتمادی (پیش‌فرض JURY_MAX_DROP_RATIO) */
  maxDropRatio?: number;
}

export interface JuryRunResult<T> {
  keep: T[];
  dropped: T[];
  distrusted: boolean;
  /** مدلِ برندهٔ داوری — برای لاگ؛ null = داوری انجام نشد (شکست/بدون نیاز) */
  model: string | null;
  /** حکم‌های تازه — برای ادغام در state.juryCache توسط فراخواننده */
  cacheUpdates: Array<{ text: string; s: number }>;
  /** همهٔ مدل‌ها ۴۲۹ خوردند — سهمیهٔ رایگان OpenRouter برای امروز تمام است (۱۵ دسامبر):
   *  فراخواننده باید داوری را تا فردا خاموش کند تا سهمِ تحلیل جامع ۲۲:۰۰ باقی بماند */
  quotaDead?: boolean;
}

/** داوری هوشمند اهمیت — موارد مصونِ بدونِ حکمِ کش‌شده به یک مدل رایگان می‌روند؛
 *  شکست کامل = بدون حذف (fail-open). ترتیب: کش → مدل. حذفِ «تنها» مرز خاکستری را می‌گیرد. */
export async function runImportanceJury<T extends { text: string }>(
  items: T[],
  opts: JuryRunOpts,
): Promise<JuryRunResult<T>> {
  const noop: JuryRunResult<T> = { keep: items.slice(), dropped: [], distrusted: false, model: null, cacheUpdates: [] };
  const now = opts.now ?? Date.now();
  if (items.length === 0) return noop;
  const protectScore = opts.protectScore ?? JURY_PROTECT_SCORE;

  // ۱) تفکیک سه‌گانه: حکم کش‌شده / مصونِ داوری‌ناپذیر (توکن نمی‌گیرد — حکمش هرگز
  //    لازم نمی‌شود چون امتیاز قطعیِ همان متن هرگز عوض نمی‌شود و همیشه مصون است) /
  //    نیازمند داوری زنده. کش حتی بی‌کلید هم کار می‌کند (حکمِ دربست رایگان است).
  const verdicts = new Map<number, number>();
  const needJudge: number[] = [];
  for (let i = 0; i < items.length; i++) {
    const cached = juryCacheGet(opts.cache, items[i]!.text, now);
    if (cached !== null) verdicts.set(i + 1, cached);
    else if (opts.detScoreOf(items[i]!.text) >= protectScore || opts.isProtected?.(items[i])) continue; // مصون — داوری نمی‌گیرد
    else needJudge.push(i);
  }
  if (needJudge.length === 0) {
    // داوری محلی از کش — بدون شبکه (یا همه مصون/حکم‌دار)
    const res = applyJuryVerdicts(items, verdicts, opts);
    return { ...res, model: verdicts.size > 0 ? 'cache' : null, cacheUpdates: [] };
  }
  // بدون کلید و حکمِ ناگزیر = داوری خاموش (fail-open)
  const key = (opts.openRouterKey || '').trim();
  if (!key) return noop;

  // ۲) داوری زنده — فقط مرز خاکستریِ بی‌حکم به مدل می‌رود؛ حکمِ «همهٔ» شماره‌ها باید بیاید
  const texts = needJudge.map((i) => items[i]!.text);
  const prompt = buildJuryPrompt(texts);
  const models = FREE_TEXT_MODEL_LADDER.slice(0, Math.max(1, opts.maxModels ?? 2));
  let fresh: Map<number, number> | null = null;
  let winner: string | null = null;
  let quota429 = 0; // ۱۵ دسامبر — سهمیهٔ رایگانِ شبانه‌روز تمام شده؟ داوری امروز بی‌پایان نزند
  for (const model of models) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://github.com/hoiokhoo/raadban',
          'X-Title': 'Raadban Importance Jury',
        },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 45_000),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        if (res.status === 429) quota429++; // سهمیه/محدودیت نرخ — ۴۲۹های پیاپی = سهمیهٔ روز تمام
        console.warn(`⚖️ داوری اهمیت ${model}: HTTP ${res.status} ${errText.slice(0, 120)}`);
        continue;
      }
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content || '';
      const parsed = parseJuryVerdicts(content, texts.length);
      if (!parsed) {
        console.warn(`⚖️ داوری اهمیت ${model}: پاسخ ناقص/نامعتبر (${content.length} نویسه) — مدل بعدی`);
        continue;
      }
      fresh = parsed;
      winner = model;
      break;
    } catch (err) {
      console.warn(`⚖️ داوری اهمیت ${model}: ${(err as Error)?.message || err}`);
    }
  }
  if (!fresh) {
    if (quota429 >= models.length) {
      // همهٔ مدل‌ها ۴۲۹ — سهمیهٔ رایگانِ OpenRouter برای امروز تمام است؛ داوری تا فردا
      // بی‌اثر است (fail-open) و نباید هر ۱۰ دقیقه دوباره بزند (۱۵ دسامبر)
      console.warn('⚖️ داوری اهمیت: سهمیهٔ رایگان OpenRouter امروز تمام شده — داوری تا فردا خاموش می‌شود (بدون حذف؛ سهمِ تحلیل ۲۲:۰۰ حفظ شود)');
      return { ...noop, quotaDead: true };
    }
    console.warn('⚖️ داوری اهمیت: همهٔ مدل‌ها شکست خوردند — بدون حذف (رفتار هشت گیت پیشین دست‌نخورده)');
    return noop;
  }

  // ۳) ادغام حکم‌ها — تازه‌ها به شمارهٔ خودِ فهرست اصلی برمی‌گردند
  const merged = new Map(verdicts);
  const cacheUpdates: Array<{ text: string; s: number }> = [];
  needJudge.forEach((itemIdx, k) => {
    const s = fresh!.get(k + 1);
    if (s === undefined) return; // پارس یک‌به‌یک تضمین کرده — ذرهای برای tsc
    merged.set(itemIdx + 1, s);
    cacheUpdates.push({ text: items[itemIdx]!.text, s });
  });
  const res = applyJuryVerdicts(items, merged, opts);
  if (res.distrusted) {
    console.warn(`⚖️ داوری اهمیت: مدل بیش از ۶۰٪ موارد را بی‌اهمیت گفت — حکم مردود، بدون حذف (سپر بی‌اعتمادی)`);
  }
  return { ...res, model: winner, cacheUpdates };
}
