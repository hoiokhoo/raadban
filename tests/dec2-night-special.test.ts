/**
 * خواستهٔ کاربر — ۳ دسامبر ۲۰۲۶:
 * «عنوان خبر خاص رو عوض کن بزار اخبار جنگ - لازم نیست هیچ خبری رو صف کنی - کلا این بخش اخبار
 * فقط مختص 11 شب الی 5 صبح هستن - اگر در اون ساعات اخباری از زد و خورد موشکی و پدافندی بین
 * ایران اسرایی و آمریکا بود میخوام ظرف حداکثر 10 دقیقه بدون آلارم متحرک و به شکل آلارم قرمر
 * ثابت با پس زمینه قرمز کمرنگ نمایش داده بشه - چون اون تایم اسکوته و نباید هیچ خبری بیاد باید
 * این اخبار هم واقعی و مهم باشن و از کانالهای اخبار جنگ و خبرگزاریهای داخلی و بین المللی با
 * حذف تکراری و غیر مهم بیان»
 *
 * ۷ دسامبر ۲۰۲۶: پنجره ۱۲ شب تا ۶ صبح («تایم بندی بخش اخبار خاص میخوام از 12 شب باشه تا
 * 6 صبح و خارج از این بازه نمیخوام از این اخبار ارسال بشه») + دامنهٔ سه‌گانه + تغییر نام به
 * «اخبار فوری شبانگاهی». پوشش: هندسهٔ پنجرهٔ ۰۰→۰۶ + envHour (صفر صریح) + داوری JSON + مسیریابی
 * دوجهتهٔ بدون صف + یکپارچگی ساختاری خط لولهٔ خبر و توییت (گیت پنجره، حذف کامل صف) +
 * ورک‌فلو (WAR_NIGHT_* ۲۳/۵) + ریتم ~۱۰دقیقه‌ای (زنجیره + کرون) برای «حداکثر ۱۰ دقیقه».
 * ادامهٔ پوشش کارت/آلارم قرمز ثابت و گیت کلیدواژه: tests/dec1-quiet-special.test.ts.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  isQuietHour,
  envHour,
  validateWarAnalysis,
  routeWarCandidates,
  mergeSentState,
  DEFAULT_WAR_ANALYST_PROMPT,
  type WarVerdict,
} from '../bot/bot';

// ---------- پنجرهٔ اخبار فوری شبانگاهی — هندسهٔ خالص (۰۰ تا ۰۶ — ۷ دسامبر) ----------

describe('پنجرهٔ اخبار فوری شبانگاهی (WAR_NIGHT ۰→۶) — isQuietHour', () => {
  const NIGHT: [number, number] = [0, 6];

  test('شب از ۰۰:۰۰ (۱۲ شب) آغاز می‌شود — ۲۳:۵۹ شب قبل هنوز بیرون است', () => {
    expect(isQuietHour(23 * 60 + 59, ...NIGHT)).toBe(false); // شبِ قبلِ نیمه‌شب
    expect(isQuietHour(0, ...NIGHT)).toBe(true); // اولین دقیقه — ۱۲ شب
  });

  test('تمام نیمه‌شب تا بامداد داخل پنجره است', () => {
    expect(isQuietHour(59, ...NIGHT)).toBe(true);
    expect(isQuietHour(3 * 60, ...NIGHT)).toBe(true);
    expect(isQuietHour(5 * 60 + 59, ...NIGHT)).toBe(true); // ۰۵:۵۹ — آخرین دقیقه
  });

  test('بامدادِ ۰۶:۰۰ پنجره می‌بندد — روزِ کامل بیرون است', () => {
    expect(isQuietHour(6 * 60, ...NIGHT)).toBe(false); // ۶ صبح — پایان
    expect(isQuietHour(12 * 60, ...NIGHT)).toBe(false); // ظهر
    expect(isQuietHour(21 * 60, ...NIGHT)).toBe(false); // شبانگاهی ۲۱ — خواستهٔ ۲ دسامبر ملغی شد
  });

  test('برابری آغاز/پایان = پنجرهٔ خاموش', () => {
    expect(isQuietHour(0, 23, 23)).toBe(false);
    expect(isQuietHour(23 * 60, 23, 23)).toBe(false);
  });
});

// ---------- envHour — مقدار صریح صفرِ نیمه‌شب هم پذیرفته می‌شود ----------

describe('envHour — پنجرهٔ شب جنگ قابل تنظیم با محیط', () => {
  test('بدون متغیر → پیش‌فرض؛ رشتهٔ خالی/زباله/بیرون بازه → پیش‌فرض', () => {
    const saved = { ...process.env };
    delete process.env.TEST_WAR_NIGHT;
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(23);
    process.env.TEST_WAR_NIGHT = '';
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(23);
    process.env.TEST_WAR_NIGHT = '   ';
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(23);
    process.env.TEST_WAR_NIGHT = 'abc';
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(23);
    process.env.TEST_WAR_NIGHT = '99'; // بیرون از ۰..۲۴
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(23);
    // بازگرداندن محیط
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  });

  test('صفرِ صریح (نیمه‌شب) پذیرفته می‌شود — الگوی Number||dflt این را می‌بلعید', () => {
    process.env.TEST_WAR_NIGHT = '0';
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(0);
    process.env.TEST_WAR_NIGHT = '22';
    expect(envHour('TEST_WAR_NIGHT', 23)).toBe(22);
    delete process.env.TEST_WAR_NIGHT;
  });
});

// ---------- داوری تحلیل‌گر اخبار جنگ — JSON خالص ----------

describe('validateWarAnalysis — پاسخ تحلیلگر هوش مصنوعی', () => {
  test('شکل {items:[…]} با war و summaryFa', () => {
    const v = validateWarAnalysis({ items: [
      { n: 1, war: true, summaryFa: 'موشک کروز امروز از جنوب کشور شلیک شد؛ هدف مواضع دشمن اعلام شده است.' },
      { n: 2, war: false, summaryFa: 'مسابقهٔ فوتبال با توپ‌های مشابه...' },
    ] });
    expect(v).not.toBeNull();
    expect(v!.length).toBe(2);
    expect(v![0]!.war).toBe(true);
    expect(v![0]!.summaryFa).toContain('موشک');
    expect(v![1]!.war).toBe(false);
  });

  test('آرایهٔ خام و کلید t و رشته‌ای war هم پذیرفته می‌شوند', () => {
    expect(validateWarAnalysis([{ n: 1, war: true }])!.length).toBe(1);
    expect(validateWarAnalysis({ t: [{ n: 1, war: 'true' }] })![0]!.war).toBe(true);
    expect(validateWarAnalysis([{ n: 1, isWar: true }])![0]!.war).toBe(true);
  });

  test('مدخل نامعتبر حذف؛ n بیرون بازه حذف؛ خالی/زباله → null', () => {
    expect(validateWarAnalysis({ items: [{ n: 0, war: true }, { n: 201, war: true }] })).toBeNull(); // بدون مدخل معتبر
    expect(validateWarAnalysis({ items: [{ n: 1, war: false, summaryFa: 'فوتبال' }] })).not.toBeNull(); // خلاصه هست
    expect(validateWarAnalysis('نویشه')).toBeNull();
    expect(validateWarAnalysis(null)).toBeNull();
    expect(validateWarAnalysis({})).toBeNull();
  });

  test('پرامپت تحلیل‌گر شبانگاهی — قرارداد JSON و دامنهٔ سه‌گانهٔ ۷ دسامبر صریح است', () => {
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('"war"');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('summaryFa');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('ورزش'); // مثبت کاذب کلیدواژه
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('بسیار خاص و مهم'); // عین خواستهٔ کاربر ۷ دسامبر
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زد و خورد موشکی'); // دامنهٔ ۱
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('تنگهٔ هرمز'); // دامنهٔ ۲
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زلزله و بلایای طبیعی'); // دامنهٔ ۳
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('اخبار فوری شبانگاهی'); // نام تازهٔ بخش
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('شک دارید → war=false'); // دقت مقدم بر احتیاط
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('پدافند');
  });
});

// ---------- مسیریابی دوجهته — جنگ همان چرخه، غیرجنگی عادی (صف وجود ندارد) ----------

describe('routeWarCandidates — جنگ→همان چرخه، غیرجنگی→عادی؛ بدون هیچ صفی', () => {
  const cands = [
    { id: 1, text: 'شلیک موشک بالستیک به پایگاه دشمن' },
    { id: 2, text: 'انفجار مهیب در بندر' },
    { id: 3, text: 'بازی فوتبال با توپ‌های ام‌کیو نوجوانان' },
  ];
  const verdicts: WarVerdict[] = [
    { war: true, summaryFa: 'موشک بالستیک به سمت پایگاه دشمن شلیک شد؛ منبع رسمی تأیید کرده و تلفات اعلام نشده است.' },
    { war: true }, // بدون خلاصه
    { war: false, summaryFa: 'رویداد ورزشی است' },
  ];

  test('جنگی → همان چرخه؛ غیرجنگی → عادی؛ خلاصهٔ تحلیلی جای متن می‌نشیند', () => {
    const r = routeWarCandidates(cands, verdicts);
    expect(r.war.length).toBe(2);
    expect(r.regular.length).toBe(1);
    expect(r.regular[0]!.id).toBe(3);
    expect(r).not.toHaveProperty('queued'); // صف جنگی وجود ندارد — «لازم نیست هیچ خبری رو صف کنی»
    // خلاصهٔ تحلیلی (≥۳۰ نویسه) جایگزین متن خام می‌شود — «اول تحلیل کن»
    expect(r.war[0]!.text).toContain('موشک بالستیک به سمت پایگاه');
    expect(r.war[0]!.text).not.toBe(cands[0]!.text);
    // بدون خلاصه → همان متن ترجمه‌شده
    expect(r.war[1]!.text).toBe(cands[1]!.text);
  });

  test('حکم غایب (شکست مدل) → war محافظه‌کارانه — چیزی گم نمیشود، اما بازهم صف وجود ندارد', () => {
    const none: WarVerdict[] = [];
    const r = routeWarCandidates(cands, none);
    expect(r.war.length).toBe(3); // همه-war
    expect(r.regular.length).toBe(0);
  });

  test('خلاصهٔ کوتاهتر از ۳۰ نویسه کنار گذاشته می‌شود — متن اصلی می‌ماند', () => {
    const short = [{ text: 'انفجار در هرمز' }];
    const v: WarVerdict[] = [{ war: true, summaryFa: 'کوتاه' }];
    const r = routeWarCandidates(short, v);
    expect(r.war[0]!.text).toBe('انفجار در هرمز');
  });
});

// ---------- state — صف جنگ به‌کلی حذف شد ----------

describe('mergeSentState — دیگر کلید specialQueue ندارد (صف حذف شد)', () => {
  test('ادغام state بدون صف جنگ — کلید specialQueue در خروجی نیست', () => {
    const st = {
      sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {},
    } as Parameters<typeof mergeSentState>[0];
    const merged = mergeSentState(st, ['a'], ['t'], Date.now());
    expect(merged).not.toHaveProperty('specialQueue');
  });
});

// ---------- یکپارچگی ساختاری خط لوله + ورک‌فلو ----------

describe('یکپارچگی خط لوله و ورک‌فلو (ساختاری)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
  const yml = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

  test('تحلیل اول + گیت پنجرهٔ شب در هر دو خط خبر و توییت', () => {
    expect(src).toContain('warNightNow && ordered.length > 0'); // گیت پنجره در خط خبر — بیرون پنجره کل بخش خاموش
    expect(src).toContain('await analyzeWarCandidates(warNewsCands.map((c) => c.text))');
    expect(src).toContain('await analyzeWarCandidates(warCandTw.map((b) => b.fa))');
    expect(src).toContain('const route = routeWarCandidates(warNewsCands, verdicts);');
    expect(src).toContain('if (isWarKw && warNightNow) {'); // گیت پنجره در خط توییت
    expect(src).toContain('if (isRed && !quietNow && !isWarKw) {'); // ۷ دسامبر: دامنهٔ سه‌گانه بیرون پنجره هرگز قرمز نمی‌شود
  });

  test('صف جنگ به‌کلی حذف شد — «لازم نیست هیچ خبری رو صف کنی»', () => {
    expect(src).not.toContain('specialQueue');
    expect(src).not.toContain('trimSpecialQueue');
    expect(src).not.toContain('flushSpecialNightQueue');
    expect(src).not.toContain('queueSpecial');
    // شکست ارسال → مسیر عادی همین چرخه (نه صف شب)
    expect(src).toContain('موارد به مسیر عادی همین چرخه رفتند');
  });

  test('پیکربندی پنجرهٔ ۰۰→۰۶ (۷ دسامبر: «از 12 شب تا 6 صبح») و پیش‌فرض‌ها', () => {
    expect(src).toContain("warNightStartHour: envHour('WAR_NIGHT_START_HOUR', 0)");
    expect(src).toContain("warNightEndHour: envHour('WAR_NIGHT_END_HOUR', 6)");
    expect(src).not.toContain('SPECIAL_NIGHT');
  });

  test('ورک‌فلو — پنجرهٔ ۰/۶ پیکربندی شده (۷ دسامبر)؛ متغیرهای قدیمی حذف', () => {
    expect(yml).toContain("WAR_NIGHT_START_HOUR: '0'");
    expect(yml).toContain("WAR_NIGHT_END_HOUR: '6'");
    expect(yml).not.toContain('SPECIAL_NIGHT_START_HOUR');
    expect(yml).not.toContain('SPECIAL_NIGHT_END_HOUR');
  });

  test('ریتم «حداکثر ۱۰ دقیقه» — زنجیرهٔ ۱۰دقیقه‌ای + کرون فهرست صریح؛ ارسال در همان چرخه', () => {
    expect(yml).toContain("cron: '3,13,23,33,43,53 * * * *'"); // هر ۱۰ دقیقه
    expect(yml).toContain('BOT_DISPATCH_TOKEN'); // زنجیره موتور اصلی (کرون ناپایدار)
    expect(yml).toContain('SLEEP_S=$(( NEXT - NOW_S ))'); // خواب تطبیقی تا مرز ۱۰دقیقه‌ای بعدی
    // ارسال جنگ «همان چرخه» است — کشف در چرخهٔ ۱۰دقیقه‌ای → حداکثر ۱۰ دقیقه تا نمایش
    expect(src).toContain('آلارم قرمز ثابت، همان چرخه');
    expect(src).toContain('حداکثر ۱۰ دقیقه');
  });

  test('سهمیهٔ گیتهاب — رژیم نامحدود عمومی حفظ شد؛ هیچ زمان‌بندی تازه‌ای اضافه نشد', () => {
    expect(yml).toContain('رایگان و نامحدود'); // ممیزی سهمیه ۲ دسامبر همچون‌هست
    expect(yml).toContain('#212618'); // مرجع ناپایداری کرون
    expect(yml).toContain('timeout-minutes: 30');
    expect(yml).not.toContain('sleep 420'); // خواب ثابت حذف مانده
    const crons = yml.match(/cron: '[^']+'/g) ?? [];
    expect(crons.length).toBe(1); // فقط همان کرون ۱۰دقیقه‌ای — بار زمان‌بندی جدیدی نیست
  });
});
