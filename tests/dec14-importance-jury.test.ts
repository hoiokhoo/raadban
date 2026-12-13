/**
 * خواستهٔ ۱۴ دسامبر ۲۰۲۶ — «برای حذف اخبارهای غیرمهم و کاهش انتشار اخبار بی اهمیت یه فکری کن».
 *
 * گیت ۹ — داوری هوشمند اهمیت (bot/importance-jury.ts): هشت گیت واژه‌محورِ news-intake مرزشان
 * همین است که «خبرِ واژه‌مهم‌دارِ بی‌مضمون» (متن استانی با یک «قیمت») از آستانهٔ ۵۵ می‌گذرد.
 * داوری معنایی با مدل متنیِ «رایگان» OpenRouter (همان نردبان متنِ اینفوگرافیک) مرز خاکستری
 * ۵۵..۷۴ را می‌سنجد و حکمِ بی‌اهمیت = حذف از انتشار (آرشیو تحلیل باقی می‌ماند).
 *
 * این فایل می‌آزماید:
 *  ۱) پرامپت داوری — فهرست شماره‌دار + خواستهٔ JSON یک‌به‌یک + سقف ۳۰۰ نویسه هر مورد؛
 *  ۲) پارس حکم — پاسخ خام/فنس/بلوک استدلال؛ ناقص/غیرعددی = null (fail-open)؛
 *  ۳) اعمال حکم — مرز خاکستری حذف‌شدنی؛ مصونیت جنگ‌وایران/نوار ۷۵/چندمنبعی؛
 *     سپر بی‌اعتمادی (>۶۰٪ حذف = حکم مردود)؛
 *  ۴) کش حکم‌ها — TTL ۱۲ ساعت + هرس اندازه؛
 *  ۵) زنجیرهٔ زنده با fetch ماک — شکست مدل اول → مدل دوم؛ شکست همه = بدون حذف؛
 *  ۶) نشان‌های کم‌اهمیتِ تازهٔ news-intake (افتتاح/تشریفات/مدیران محلی) — کف سقف ۵۰؛
 *  ۷) وابستگی متقابل نردبان — FREE_TEXT_MODEL_LADDER همان نردبان SVG (منبع واحد).
 */
import { describe, test, expect, afterEach } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildJuryPrompt,
  parseJuryVerdicts,
  applyJuryVerdicts,
  runImportanceJury,
  juryTextKey,
  juryCacheGet,
  juryCachePut,
  JURY_CACHE_TTL_MS,
  JURY_CACHE_MAX,
  JURY_ITEM_MAX_CHARS,
  type JuryCache,
} from '../bot/importance-jury';
import { FREE_TEXT_MODEL_LADDER } from '../bot/ai-infographic';
import { importanceScore, intakeVerdict, isLowStoryMarked } from '../bot/news-intake';

// سقف نویسهٔ هر خبر در پرامپت داوری — ۳۰۰؛ خبر بلند بریده می‌شود
expect(JURY_ITEM_MAX_CHARS).toBe(300);

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

// ────────────────────────────────────────────────────────────────────
// نمونه‌ها — هم‌ساخت زندهٔ صف: پرکر استانی/تشریفاتی (واژه‌دار اما بی‌مضمون)
// ────────────────────────────────────────────────────────────────────

/** خبر پرکرِ استانی با واژهٔ «قیمت» — امتیاز قطعی از آستانهٔ ۵۵ می‌گذرد اما بی‌اهمیت است */
const FILLER_PRICE = 'سرپرست اداره کل ورزش و جوانان البرز: قیمت بلیت استخرهای استان از هفته آینده بازنگانی می‌شود و به سرمایه‌گذاران بخش خصوصی فرصت داده می‌شود';

/** افتتاح تشریفاتی استانی — نمونهٔ زندهٔ شکایت کاربر ۱۴ دسامبر */
const FILLER_OPENING = 'با حضور استاندار قم و مدیرکل آب و فاضلاب استان، تصفیه‌خانه روستایی با هزینه ۸۰ میلیارد تومان به بهره‌برداری رسید';

/** خبر مهم مرز خاکستری — واژه‌دار و واقعاً مهم */
const NEWS_MACRO = 'فدرال رزرو نرخ بهره را کاهش داد؛ شاخص بورس نیویورک با رشد یک‌درصدی واکنش نشان داد و دلار در بازار جهانی تقویت شد';

/** جنگ+ایران = ۱۰۰ — مصون مطلق */
const NEWS_WAR_IRAN = 'حمله موشکی سپاه به پایگاه آمریکا در منطقه انجام شد';

const detOf = (t: string) => importanceScore(t);

// ---------- ۱ — پرامپت ----------

describe('۱۴ دسامبر — پرامپت داوری', () => {
  test('فهرست شماره‌دار + JSON یک‌به‌یک + سقف نویسه هر خبر', () => {
    const p = buildJuryPrompt([FILLER_PRICE, NEWS_MACRO, NEWS_WAR_IRAN]);
    expect(p).toContain('1. ');
    expect(p).toContain('2. ');
    expect(p).toContain('3. ');
    expect(p).toContain('{"v":[{"n":1,"s":72},...]}');
    expect(p).toContain(FILLER_PRICE.slice(0, 40));
    // سقف ۳۰۰ نویسه — خبر بلند بریده می‌شود (توکن مدل رایگان گران است)
    const long = 'متن تکراری بلند خبری. '.repeat(40) + 'نشانهٔ پایان مخصوص که هیچ‌جا نیست';
    const p2 = buildJuryPrompt([long]);
    expect(p2).toContain('متن تکراری بلند خبری.');
    expect(p2).not.toContain('نشانهٔ پایان مخصوص');
  });

  test('متن خالی → فهرست تهی بدون کرش', () => {
    expect(buildJuryPrompt([])).toContain('فهرست خبرها');
  });
});

// ---------- ۲ — پارس حکم ----------

describe('۱۴ دسامبر — پارس حکم داوری', () => {
  test('پاسخ خام/فنس/بلوک استدلال → نقشهٔ کامل', () => {
    const raw = '{"v":[{"n":1,"s":12},{"n":2,"s":88},{"n":3,"s":95}]}';
    const v = parseJuryVerdicts(raw, 3)!;
    expect(v.size).toBe(3);
    expect(v.get(1)).toBe(12);
    expect(v.get(3)).toBe(95);
    // فنس + مقدمه
    expect(parseJuryVerdicts('بسم‌الله:\n```json\n' + raw + '\n```', 3)).not.toBeNull();
    // بلوک استدلال
    expect(parseJuryVerdicts('داوری نهایی:\n' + raw, 3)).not.toBeNull();
  });

  test('نقص شماره / امتیاز غیرعددی / JSON شکسته → null (fail-open)', () => {
    const twoOfThree = '{"v":[{"n":1,"s":12},{"n":2,"s":88}]}';
    expect(parseJuryVerdicts(twoOfThree, 3)).toBeNull(); // شمارهٔ 3 جا افتاده
    expect(parseJuryVerdicts('{"v":[{"n":1,"s":"بالا"},{"n":2,"s":88}]}', 2)).toBeNull(); // امتیاز غیرعددی
    expect(parseJuryVerdicts('{"v":[{"n":1,"s":12},', 1)).toBeNull(); // JSON شکسته
    expect(parseJuryVerdicts('متنی بی‌ارتباط', 1)).toBeNull();
    expect(parseJuryVerdicts('{"v":[]}', 0)).toBeNull(); // موردی نیست
    expect(parseJuryVerdicts('', 1)).toBeNull();
  });

  test('امتیازِ بیرون از ۰..۱۰۰ کلمپ می‌شود؛ شمارهٔ بیرون از فهرست = null', () => {
    expect(parseJuryVerdicts('{"v":[{"n":1,"s":150}]}', 1)!.get(1)).toBe(100);
    expect(parseJuryVerdicts('{"v":[{"n":1,"s":-20}]}', 1)!.get(1)).toBe(0);
    expect(parseJuryVerdicts('{"v":[{"n":9,"s":50}]}', 1)).toBeNull(); // شمارهٔ بیرون
  });
});

// ---------- ۳ — اعمال حکم ----------

describe('۱۴ دسامبر — اعمال حکم: مرز خاکستری و مصونیت‌ها', () => {
  test('حکم بی‌اهمیت → مرز خاکستری حذف؛ مصون‌ها می‌مانند', () => {
    // جنگ+ایران (۱۰۰) و خبر ۷۵+ (macro+diplo) مصون‌اند؛ فقط پرکرها حذف می‌شوند
    const items = [
      { text: FILLER_PRICE },        // امتیاز قطعی ۶۰ (قیمت+بازار) — مرز خاکستری
      { text: NEWS_WAR_IRAN },       // ۱۰۰ — مصون
      { text: NEWS_MACRO },          // ۷۴ — مرز خاکستری؟ نه — در این تست مصون نیست ولی حکمش بالا است
      { text: FILLER_OPENING },      // LOW نشان‌دار — ۵۰ — مرز خاکستری
    ];
    const verdicts = new Map([[1, 10], [2, 0], [3, 82], [4, 5]]);
    const res = applyJuryVerdicts(items, verdicts, { detScoreOf: detOf });
    // جنگ/ایران با حکم ۰ هم می‌ماند — سپر قطعی بر حکم مدل مقدم است
    expect(res.keep.some((x) => x.text === NEWS_WAR_IRAN)).toBe(true);
    expect(res.dropped.some((x) => x.text === NEWS_WAR_IRAN)).toBe(false);
    // پرکرِ حکم‌شده به بی‌اهمیت → حذف
    expect(res.dropped.some((x) => x.text === FILLER_PRICE)).toBe(true);
    expect(res.dropped.some((x) => x.text === FILLER_OPENING)).toBe(true);
    // خبر مهم با حکم بالا → ماند
    expect(res.keep.some((x) => x.text === NEWS_MACRO)).toBe(true);
    expect(res.distrusted).toBe(false);
  });

  test('نوار مصون ۷۵: امتیاز قطعی ۷۵+ هرگز حذف نمی‌شود حتی با حکم ۰', () => {
    const hi = 'مذاکره هسته‌ای ایران و سه کشور اروپایی درباره توافق جدید و رفع تحریم‌ها آغاز شد'; // iran+diplo → ۱۰۹→۱۰۰
    const items = [{ text: hi }];
    const res = applyJuryVerdicts(items, new Map([[1, 0]]), { detScoreOf: detOf });
    expect(res.dropped.length).toBe(0);
    expect(res.keep.length).toBe(1);
  });

  test('سپر چندمنبعی فراخواننده — isProtected بر حکم مدل مقدم است', () => {
    const items = [{ text: FILLER_PRICE }];
    const res = applyJuryVerdicts(items, new Map([[1, 0]]), {
      detScoreOf: detOf,
      isProtected: () => true, // شبیه‌سازی «ids.length > 1»
    });
    expect(res.dropped.length).toBe(0);
  });

  test('سپر بی‌اعتمادی: بیش از ۶۰٪ حذف = حکم مردود و بدون هیچ حذف', () => {
    const items = [1, 2, 3, 4, 5].map((i) => ({ text: `خبار آزمایشی شماره ${i} درباره قیمت مسکن شهر ${i}` }));
    // همه حکم ۰ گرفتند → ۵/۵ = ۱۰۰٪ > ۶۰٪ → مردود
    const verdicts = new Map(items.map((_, i) => [i + 1, 0]));
    const res = applyJuryVerdicts(items, verdicts, { detScoreOf: detOf });
    expect(res.distrusted).toBe(true);
    expect(res.dropped.length).toBe(0);
    expect(res.keep.length).toBe(5);
  });

  test('حکمِ نبودن (null/تهی) = بدون حذف — fail-open', () => {
    const items = [{ text: FILLER_PRICE }, { text: NEWS_MACRO }];
    expect(applyJuryVerdicts(items, null, { detScoreOf: detOf }).dropped.length).toBe(0);
    expect(applyJuryVerdicts([], new Map([[1, 0]]), { detScoreOf: detOf }).dropped.length).toBe(0);
  });

  test('حداقل حذف آستانه — حکم ۳۹ حذف، ۴۰ ماندن (dropBelow=۴۰)', () => {
    const items = [{ text: FILLER_PRICE }];
    expect(applyJuryVerdicts(items, new Map([[1, 39]]), { detScoreOf: detOf }).dropped.length).toBe(1);
    expect(applyJuryVerdicts(items, new Map([[1, 40]]), { detScoreOf: detOf }).dropped.length).toBe(0);
  });
});

// ---------- ۴ — کش حکم‌ها ----------

describe('۱۴ دسامبر — کش حکم‌ها', () => {
  test('کلید پایدار — متن یکسان کلید یکسان؛ جهت‌نویسه‌ها بی‌اثر', () => {
    expect(juryTextKey(FILLER_PRICE)).toBe(juryTextKey(FILLER_PRICE));
    expect(juryTextKey(`خبر ${FILLER_PRICE.replace(/ /g, '  ')}`)).toBe(juryTextKey(`خبر ${FILLER_PRICE}`));
    expect(juryTextKey(FILLER_PRICE)).not.toBe(juryTextKey(NEWS_MACRO));
  });

  test('TTL: حکم تازه خوانده می‌شود؛ کهنه (۱۲+ ساعت) = null؛ غیر معتبر = null', () => {
    const now = Date.now();
    const cache = juryCachePut(undefined, FILLER_PRICE, 12, now);
    expect(juryCacheGet(cache, FILLER_PRICE, now + 1000)).toBe(12);
    expect(juryCacheGet(cache, FILLER_PRICE, now + JURY_CACHE_TTL_MS + 1)).toBeNull();
    expect(juryCacheGet(cache, 'متن دیگری که حکمی ندارد', now)).toBeNull();
    expect(juryCacheGet(null, FILLER_PRICE, now)).toBeNull();
  });

  test('هرس اندازه — بیش از سقف، قدیمی‌ترین‌ها بیرون می‌ریزند', () => {
    let cache: JuryCache = {};
    const base = Date.now();
    for (let i = 0; i < JURY_CACHE_MAX + 50; i++) cache = juryCachePut(cache, `خبر شماره ${i}`, 50, base + i);
    expect(Object.keys(cache).length).toBe(JURY_CACHE_MAX);
    // اولین‌ها (قدیمی‌ترین) هرس شده‌اند؛ آخرین حکم موجود است
    expect(juryCacheGet(cache, 'خبر شماره 0', base + JURY_CACHE_MAX + 60)).toBeNull();
    expect(juryCacheGet(cache, `خبر شماره ${JURY_CACHE_MAX + 49}`, base + JURY_CACHE_MAX + 60)).toBe(50);
  });
});

// ---------- ۵ — زنجیرهٔ زنده (fetch ماک) ----------

describe('۱۴ دسامبر — زنجیرهٔ داوری زنده با مدل ماک', () => {
  const items = () => [
    { text: FILLER_PRICE },
    { text: NEWS_WAR_IRAN },
    { text: NEWS_MACRO },
  ];

  test('شکست مدل اول (۴۲۹) → مدل دوم حکم معتبر می‌دهد → فقط پرکر حذف', async () => {
    const calls: string[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const model = JSON.parse(String(init?.body)).model as string;
      calls.push(model);
      if (calls.length === 1) {
        return new Response(JSON.stringify({ error: 'rate limited' }), { status: 429 });
      }
      // خبر جنگ/ایران مصون است و به مدل نمی‌رود — فهرست داوری: پرکر + خبر مهم = ۲ مورد
      return new Response(JSON.stringify({
        choices: [{ message: { content: '{"v":[{"n":1,"s":8},{"n":2,"s":90}]}' } }],
      }), { status: 200 });
    }) as unknown as typeof fetch;
    const res = await runImportanceJury(items(), {
      openRouterKey: 'test-key',
      detScoreOf: detOf,
      maxModels: 2,
    });
    expect(res.dropped.length).toBe(1);
    expect(res.dropped[0]!.text).toBe(FILLER_PRICE);
    expect(res.keep.length).toBe(2);
    expect(res.keep.some((x) => x.text === NEWS_WAR_IRAN)).toBe(true); // مصون — بدون حکم هم ماند
    expect(res.model).toContain('nemotron'); // مدل دومِ نردبان
    expect(res.cacheUpdates.length).toBe(2); // فقط دو مورد داوری‌شده کش می‌شوند
    expect(res.cacheUpdates[0]!.s).toBe(8);
  });

  test('شکست همهٔ مدل‌ها = بدون هیچ حذفی (fail-open)', async () => {
    globalThis.fetch = (async () => new Response('{"error":"up"}', { status: 500 })) as unknown as typeof fetch;
    const res = await runImportanceJury(items(), { openRouterKey: 'test-key', detScoreOf: detOf, maxModels: 2 });
    expect(res.dropped.length).toBe(0);
    expect(res.keep.length).toBe(3);
    expect(res.model).toBeNull();
  });

  test('پاسخ نامعتبر همهٔ مدل‌ها (متن بی‌JSON) = بدون حذف', async () => {
    globalThis.fetch = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: 'سردبیر مهم نیست! همه خبر مهم است.' } }],
    }), { status: 200 })) as unknown as typeof fetch;
    const res = await runImportanceJury(items(), { openRouterKey: 'test-key', detScoreOf: detOf, maxModels: 2 });
    expect(res.dropped.length).toBe(0);
  });

  test('کلید خالی = داوری خاموش (بدون فراخوان)', async () => {
    let called = 0;
    globalThis.fetch = (async () => { called++; return new Response('{}'); }) as unknown as typeof fetch;
    const res = await runImportanceJury(items(), { openRouterKey: '', detScoreOf: detOf });
    expect(res.dropped.length).toBe(0);
    expect(res.model).toBeNull();
    expect(called).toBe(0);
  });

  test('حکمِ کش‌شده — بدون فراخوان شبکه داوری محلی می‌شود؛ مصونِ بی‌حکم داوری نمی‌گیرد', async () => {
    let called = 0;
    globalThis.fetch = (async () => { called++; return new Response('{}'); }) as unknown as typeof fetch;
    const now = Date.now();
    let cache: JuryCache = juryCachePut(undefined, FILLER_PRICE, 5, now);
    cache = juryCachePut(cache, NEWS_MACRO, 95, now);
    const res = await runImportanceJury(items(), { openRouterKey: 'k', detScoreOf: detOf, cache });
    // خبر جنگ/ایران مصون است و حکم/داوری لازم ندارد — کشِ بقیه داوری محلی می‌سازد
    expect(called).toBe(0);
    expect(res.model).toBe('cache');
    expect(res.dropped.map((d) => d.text)).toEqual([FILLER_PRICE]);
  });

  test('بدون کلید اما با کش — همان رفتار محلی (شبکه هرگز زده نمی‌شود)', async () => {
    const cache = juryCachePut(undefined, NEWS_MACRO, 95, Date.now());
    const res = await runImportanceJury([{ text: NEWS_MACRO }], { openRouterKey: '', detScoreOf: detOf, cache });
    expect(res.dropped.length).toBe(0);
    expect(res.model).toBe('cache');
  });
});

// ---------- ۶ — نشان‌های کم‌اهمیتِ تازه (news-intake) ----------

describe('۱۴ دسامبر — نشان‌های کم‌اهمیت تشریفاتی/استانی', () => {
  test('افتتاح/تشریفات/مدیران محلی → نشان LOW و زیر آستانهٔ ۵۵', () => {
    const samples = [
      FILLER_OPENING,
      'افتتاحیه نمایشگاه توانمندی‌های اصفهان با حضور استاندار برگزار شد',
      'مراسم سرود و زنگ آغاز سال تحصیلی مدارس تبریز با رئیس دانشگاه گنجانده شد',
      'به مناسبت گرامیداشت هفته کتاب، برنامه‌های فرهنگی شهرستان کاشمر اعلام شد',
    ];
    for (const s of samples) {
      expect(isLowStoryMarked(s)).toBe(true);
      expect(importanceScore(s)).toBeLessThanOrEqual(50);
      expect(intakeVerdict(s).ok).toBe(false); // زیر آستانهٔ ۵۵ → حذف در گیت ورودی
    }
  });

  test('خبر سنگین با همان واژه‌ها گریزان نمی‌شود — جنگ/ایران مقدم بر نشان LOW', () => {
    const heavy = 'در افتتاحیه نشست امنیتی، وزیر دفاع ایران از حمله پهپادی به پایگاه‌های آمریکا خبر داد و تحریم‌های جدید را تهدید کرد';
    expect(isLowStoryMarked(heavy)).toBe(false);
    expect(importanceScore(heavy)).toBeGreaterThanOrEqual(95);
  });

  test('نشان‌های قبلی دست‌نخورده‌اند — اعتکاف/گردشگری همچنان LOW', () => {
    expect(isLowStoryMarked('آغاز ثبت‌نام اعتکاف ۱۴۰۵ در فارس از هفتم آذرماه')).toBe(true);
    expect(isLowStoryMarked('تور گردشگری چهارمحال و بازنشستگی آرنو')).toBe(true);
  });
});

// ---------- ۷ — نردبان مشترک ----------

describe('۱۴ دسامبر — نردبان مدل رایگان مشترک', () => {
  test('FREE_TEXT_MODEL_LADDER = همان نردبان SVG (منبع واحد مدل‌های متنی رایگان)', () => {
    const src = readFileSync(resolve(import.meta.dir, '../bot/ai-infographic.ts'), 'utf8');
    expect(src).toContain('export const FREE_TEXT_MODEL_LADDER');
    expect(FREE_TEXT_MODEL_LADDER.length).toBeGreaterThanOrEqual(5);
    expect(FREE_TEXT_MODEL_LADDER.every((m) => m.endsWith(':free'))).toBe(true);
    expect(FREE_TEXT_MODEL_LADDER).toContain('nvidia/nemotron-3-ultra-550b-a55b:free');
  });
});
