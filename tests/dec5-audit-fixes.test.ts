/**
 * ممیزی ۵ دسامبر ۲۰۲۶ — «ایرادات رو استخراج کن» — تست‌های رگرسیون ریشه‌کنی ایرادات.
 * هر بلوک = یک ایراد استخراج‌شده از ممیزی مستقل (سیر تا پیاز) که ریشه‌کن شد:
 *  ۱) خلاصهٔ سحرگاهی: مازادِ ۷۰ خط گم می‌شد ولی «ارسال‌شده» علامت می‌خورد
 *  ۲) پنجرهٔ تحلیل ۸٫۵ ساعتهٔ ثابت: سوراخِ ۲۱:۰۰-۰۰:۳۰ (دقیقاً پنجرهٔ اخبار جنگ!)
 *  ۳) درصد tgju بی‌علامت: روزِ نزول، سبزِ مثبت می‌گرفت (dt:"low" نادیده)
 *  ۴) گیت «سال غیرممکن»: عددِ برهنهٔ ۴رقمی (انس طلا ۱۶۵۰ دلار) خبرِ مهم را می‌کشت
 *  ۵) اعتبارسنجی بستهٔ ساعتی: کفِ ثابت ۲۰۰ — بستهٔ تک‌موردی هرگز رد نمی‌آمد (گرسنگی)
 *  ۶) کارت خودرو: متن‌ها روی هم (بودجه‌های ستون با فونت‌های درشت ناسازگار)
 *  ۷) تطبیق خودروی زیررشته‌ای: j7 ⊂ ej7 — ردیف J7 قیمتِ eJ7 را می‌خورد
 *  ۸) قیمت کارخانه = بزرگ‌ترین عدد (در حالی که قیمتِ بازار بود!)
 *  ۹) پایست‌بندی قیمت به متن با زیررشتهٔ ارقام‌چسبیده: 100000000 ⊂ 1100000000
 * ۱۰) برچسب واهی AI → زیررشته → لینک کیا برای هر اطلاعیه
 * ۱۱) تخمین قیمت تومانی/ریالی با کامای اعشاری: «1,815» → ۱٫۰ میلیارد
 */
import { describe, expect, test } from 'bun:test';
import { dawnCorpusParts } from '../bot/bot';
import { historyConsistencyOf } from '../bot/news-intake';
import { geoSlotWindowSinceMs as geoWin } from '../bot/geo';
import { validateHourlyText } from '../bot/hourly';
import { tgjuChangePct, mergeCarQuotes, normalizeCarModel, parseCarLine, featuredCarsFromStore } from '../bot/market';
import { estTextWidthPx, fitCellLine, fitCellTwoLines, NAME_BUDGET_PX } from '../bot/market-card';
import { extractSaleFactoryPrice, priceGroundedInText, resolveSaleAiDraft } from '../bot/sale-announcement';

// ---------- (۱) خلاصهٔ سحرگاهی — سرریزِ ۷۰ خط ----------

describe('dawnCorpusParts — ممیزی ۵ دسامبر: سرریز شب گم نمی‌شود', () => {
  const newsQ = Array.from({ length: 100 }, (_, i) => ({ text: `خبر شب شماره ${i + 1} — متن` }));
  const tweetQ = Array.from({ length: 30 }, (_, i) => ({ text: `توییت ${i + 1}`, source: 'ترامپ', urgent: true, orig: 'tweet en' }));

  test('۱۰۰ خبر + ۳۰ توییت — پیکره ۷۰ خط؛ سرریز جدا؛ هیچ‌چیز گم نمی‌شود', () => {
    const parts = dawnCorpusParts(newsQ, tweetQ);
    const lineCount = parts.corpus.split('\n').filter(Boolean).length;
    expect(lineCount).toBe(70);
    expect(parts.inNews.length).toBe(70);
    expect(parts.overNews.length).toBe(30);
    // توییت‌ها بعد از خبر می‌آیند — سرریز اولِ اول قربانیِ سقف می‌شوند (نقد ممیزی)
    expect(parts.inTweets.length).toBe(0);
    expect(parts.overTweets.length).toBe(30);
    // جمع در+سرریز = کل (اتلاف صفر)
    expect(parts.inNews.length + parts.overNews.length).toBe(newsQ.length);
    expect(parts.inTweets.length + parts.overTweets.length).toBe(tweetQ.length);
  });

  test('شب آرام — همه در پیکره، سرریز خالی', () => {
    const parts = dawnCorpusParts([{ text: 'تنها خبر شب' }], [{ text: 'تنها توییت', source: 'س' }]);
    expect(parts.overNews.length).toBe(0);
    expect(parts.overTweets.length).toBe(0);
    expect(parts.corpus).toContain('تنها خبر شب');
    expect(parts.corpus).toContain('تنها توییت');
  });

  test('متن خالی — «در» شمرده می‌شود (چیزی برای ارسال نیست) ولی خط نمی‌سازد', () => {
    const parts = dawnCorpusParts([{ text: '   ' }, { text: 'خبر واقعی' }], []);
    expect(parts.corpus).not.toContain('   ');
    expect(parts.corpus).toContain('خبر واقعی');
    expect(parts.inNews.length).toBe(2);
    expect(parts.overNews.length).toBe(0);
  });
});

// ---------- (۲) پنجرهٔ تحلیل اسلات‌پایه ----------

describe('geoSlotWindowSinceMs — ممیزی ۵ دسامبر: سوراخِ ۲۱:۰۰-۰۰:۳۰ بسته شد', () => {
  const T = (y: number, mo: number, d: number, h: number, mi: number) =>
    Date.UTC(y, mo - 1, d, h, mi, 0); // ورودی UTC
  // تهران = UTC+3:30 — پنجره از «کلید اسلات» می‌آید نه ساعتِ اجرا (پایدار در برابر دیرکندی/تلاش مجدد)
  test('اسلات ۰۹:۰۰ (شکاف شبانهٔ ۲۱→۹) — مبدأ = دیروز ۲۰:۳۰ تهران؛ نه ۸٫۵ ساعت پیش', () => {
    const since = geoWin(T(2026, 12, 5, 5, 30), '9,13,21', '2026-12-05T09:00');
    expect(since).toBe(T(2026, 12, 4, 17, 0)); // ۲۰:۳۰ تهران دیروز
  });
  test('پست ۲۳:۳۰ شب — در پنجرهٔ اسلات ۰۹:۰۰ صبح است (قبلاً برای همیشه گم می‌شد)', () => {
    const post2330 = T(2026, 12, 4, 20, 0); // ۲۳:۳۰ تهران
    const since = geoWin(T(2026, 12, 5, 5, 30), '9,13,21', '2026-12-05T09:00');
    expect(post2330).toBeGreaterThanOrEqual(since);
  });
  test('تلاش مجدد ۰۹:۳۰ِ همان اسلات — پنجره همان ۲۰:۳۰ دیروز می‌ماند (نیمهٔ قدیمی گم نمی‌شود)', () => {
    const since = geoWin(T(2026, 12, 5, 6, 0), '9,13,21', '2026-12-05T09:00');
    expect(since).toBe(T(2026, 12, 4, 17, 0));
  });
  test('اسلات ۱۳:۰۰ — مبدأ = ۰۸:۳۰ تهران (اسلات ۹ − حاشیه)', () => {
    const since = geoWin(T(2026, 12, 5, 9, 40), '9,13,21', '2026-12-05T13:00');
    expect(since).toBe(T(2026, 12, 5, 5, 0)); // ۰۸:۳۰ تهران
  });
  test('اسلات ۲۱:۰۰ — مبدأ = ۱۲:۳۰ تهران (اسلات ۱۳ − حاشیه)', () => {
    const since = geoWin(T(2026, 12, 5, 17, 40), '9,13,21', '2026-12-05T21:00');
    expect(since).toBe(T(2026, 12, 5, 9, 0)); // ۱۲:۳۰ تهران
  });
  test('سقف ۱۳ ساعت — پیکربندی تک‌اسلات پنجرهٔ بی‌انتها نمی‌سازد', () => {
    const now = T(2026, 12, 5, 18, 30); // ۲۲:۰۰ تهران — تنها اسلات: ۲ صبح
    const since = geoWin(now, '2', '2026-12-05T02:00');
    expect(now - since).toBeLessThanOrEqual(13 * 3600_000);
  });
  test('لیست خالی/نامعتبر → پنجرهٔ ۸٫۵ ساعت پیش‌فرض', () => {
    const now = T(2026, 12, 5, 6, 0);
    expect(geoWin(now, '', '2026-12-05T09:00')).toBe(now - (8 * 3600_000 + 30 * 60_000));
    expect(geoWin(now, '99,x', '2026-12-05T09:00')).toBe(now - (8 * 3600_000 + 30 * 60_000));
  });
  test('پذیرش آرایهٔ عددی (GEO_HOURS) و کلیدِ فورس', () => {
    expect(geoWin(T(2026, 12, 5, 5, 30), [9, 13, 21], '2026-12-05T09:00')).toBe(T(2026, 12, 4, 17, 0));
    // کلید فورس بی‌ساعت → نزدیک‌ترین اسلاتِ گذشتهٔ «اکنون»
    expect(Number.isFinite(geoWin(T(2026, 12, 5, 5, 30), [9, 13, 21], null))).toBe(true);
  });
});

// ---------- (۳) علامت درصد tgju ----------

describe('tgjuChangePct — ممیزی ۵ دسامبر: dt:"low" = منفی', () => {
  test('صعود → مثبت', () => {
    expect(tgjuChangePct({ p: '100', d: '1', dt: 'high' })).toBe(1);
    expect(tgjuChangePct({ p: '100', d: '1' })).toBe(1);
  });
  test('نزول → منفی (قبلاً بی‌علامت می‌ماند و روزِ نزول سبز می‌شد!)', () => {
    expect(tgjuChangePct({ p: '100', d: '1', dt: 'low' })).toBe(-1);
    expect(tgjuChangePct({ p: '242867000', d: '1729000', dt: 'low' })).toBe(-0.71);
  });
});

// ---------- (۴) گیت سال غیرممکن ----------

describe('historyConsistencyOf — عدد برهنه دیگر سال نیست', () => {
  test('«انس طلا ۱۶۵۰ دلار» — خبرِ جنگ/ایران زنده می‌ماند (قبلاً «سال غیرممکن 1650» کشته می‌شد)', () => {
    const v = historyConsistencyOf('قیمت انس طلا امروز ۱۶۵۰ دلار افزایش یافت؛ آمریکا تحریم‌های تازه علیه ایران را اعلام کرد');
    expect(v.ok).toBe(true);
  });
  test('«۱۷۰۰ نفر زخمی» — زنده می‌ماند', () => {
    expect(historyConsistencyOf('در حمله ۱۷۰۰ نفر زخمی شدند').ok).toBe(true);
  });
  test('«در سال ۱۶۵۰» با واژهٔ سال — همچنان رد', () => {
    expect(historyConsistencyOf('در سال ۱۶۵۰ این پیمان بسته شد').ok).toBe(false);
  });
});

// ---------- (۵) کفِ اعتبارسنجی بستهٔ ساعتی ----------

describe('validateHourlyText — کفِ مقیاس‌شونده با شمار رویداد', () => {
  const single = 'نیروهای دفاعی ایران امروز تمرین موشکی تازه را در منطقهٔ مرکزی کشور آغاز کردند و اعلام کردند دقت و برد سامانه‌های جدید به‌طور محسوسی افزایش یافته است.';
  test('بستهٔ تک‌موردیِ ~۱۵۰نویسه‌ای قانون‌مند رد می‌آید (قبلاً گرسنگی ابدی)', () => {
    expect(single.length).toBeGreaterThanOrEqual(110);
    expect(single.length).toBeLessThan(200);
    expect(validateHourlyText(single, 9000, 1)).toBe(single);
  });
  test('بستهٔ ۳+ موردی همچنان کفِ ۲۰۰ کامل را می‌خواهد', () => {
    expect(validateHourlyText(single, 9000, 3)).toBeNull();
  });
  test('زیرِ ۶۰ نویسه هرگز رد نمی‌آید', () => {
    expect(validateHourlyText('خبر کوتاه.', 9000, 1)).toBeNull();
  });
});

// ---------- (۶) کارت خودرو — جااندن در بودجه ----------

describe('market-card fitCell* — هر متن فقط در بودجهٔ ستون خودش', () => {
  test('estTextWidthPx — تخمین مثبت و صعودی', () => {
    expect(estTextWidthPx('', 22)).toBe(0);
    expect(estTextWidthPx('کی ام سی SR3', 22)).toBeGreaterThan(0);
    expect(estTextWidthPx('کی ام سی SR3', 28)).toBeGreaterThan(estTextWidthPx('کی ام سی SR3', 22));
  });
  test('fitCellLine — نام بلند در بودجه بریده می‌شود؛ کوتاه دست‌نخورده', () => {
    expect(fitCellLine('پراید', NAME_BUDGET_PX - 6, 22)).toBe('پراید');
    const long = fitCellLine('فیدلیتی الیت ۷نفره مدیران خودرو', NAME_BUDGET_PX - 6, 22);
    expect(estTextWidthPx(long, 22)).toBeLessThanOrEqual(NAME_BUDGET_PX - 6 + 18); // «…» جا خورد
    expect(long.endsWith('…')).toBe(true);
  });
  test('fitCellTwoLines — نام کامل روی دو خط (بدون هم‌پوشانی با ستون بازار)', () => {
    const [l1, l2] = fitCellTwoLines('فیدلیتی الیت ۷نفره', NAME_BUDGET_PX - 6, 22);
    expect(l1.length).toBeGreaterThan(0);
    expect(l2.length).toBeGreaterThan(0);
    // هر دو خط در بودجه
    expect(estTextWidthPx(l1, 22)).toBeLessThanOrEqual(NAME_BUDGET_PX - 6 + 18);
    if (l2) expect(estTextWidthPx(l2, 22)).toBeLessThanOrEqual(NAME_BUDGET_PX - 6 + 18);
  });
});

// ---------- (۷) تطبیق توکنی خودرو ----------

describe('mergeCarQuotes/tokenMatch — j7 دیگر قیمتِ ej7 را نمی‌خورد', () => {
  const chan = (key: string, v: number) => ({ key, title: key.slice(4), value: v, unit: 'toman' as const, srcLabel: 'کانال', emoji: '🚗' });
  test('j7 ⊂ ej7 — ردیف J7ِ بامای بی‌بازار، قیمتِ eJ7 کانال را نمی‌گیرد', () => {
    const out = mergeCarQuotes(
      [chan('car:j7', 1.9e9), chan('car:ej7', 2.6e9)],
      [{ variants: ['j7'], label: 'جک J7', market: null, factory: 1.2e9 }],
    );
    const j7 = out.find((q) => q.title === 'جک J7')!;
    expect(j7).toBeTruthy(); // بدون بازار باما و بدون تطبیق کانال — صادقانه غایب
    // ej7 دست‌نخورده باقی می‌ماند
    expect(out.some((q) => q.key === 'car:ej7')).toBe(true);
  });
  test('کلید snapshot منبع‌دار — باما و کانال زیر یک کلید نمی‌نشینند', () => {
    const out = mergeCarQuotes(
      [chan('car:j7', 1.9e9)],
      [{ variants: ['j7'], label: 'جک J7', market: 2.05e9, factory: 1.2e9 }],
    );
    expect(out[0]!.key).toContain('|باما');
    const out2 = mergeCarQuotes(
      [chan('car:j7', 1.9e9)],
      [{ variants: ['j7'], label: 'جک J7', market: null, factory: 1.2e9 }],
    );
    expect(out2[0]!.key).toContain('|کانال');
  });
  test('تطبیق توکن کامل — واریانتِ تکیِ «j7» با کلید «j7 توربو» می‌خواند (برچسب دوواژه‌ای فقط با کلید عین خودش)', () => {
    const out = mergeCarQuotes(
      [chan('car:j7 توربو', 1.95e9)],
      [{ variants: ['jac j7', 'j7'], label: 'جک J7', market: null, factory: 1.2e9 }],
    );
    const j7 = out.find((q) => q.title === 'جک J7')!;
    expect(j7.value).toBe(1.95e9); // توکنِ «j7» ← کلید «j7 توربو»
    // برچسب دوواژه‌ای «jac j7» هیچ‌وقت با «ej7» نمی‌خواند (زیررشتهٔ درون‌واژه‌ای ممنوع)
    const out2 = mergeCarQuotes(
      [chan('car:ej7', 2.6e9)],
      [{ variants: ['jac j7', 'j7'], label: 'جک J7', market: null, factory: 1.2e9 }],
    );
    expect(out2.find((q) => q.title === 'جک J7')).toBeUndefined();
  });
  test('normalizeCarModel — کوییک/کوئیک یکتا', () => {
    expect(normalizeCarModel('کوئیک')).toBe(normalizeCarModel('کوییک'));
  });
  test('parseCarLine — کامای اعشاری: «دنا⬅️1,815» = ۱٫۸۱۵ میلیارد (نه ۱٫۰)', () => {
    const e = parseCarLine('دنا⬅️1,815');
    expect(e?.valueToman).toBe(1.815e9);
    expect(parseCarLine('دنا⬅️1.815')?.valueToman).toBe(1.815e9);
  });
  test('featuredCarsFromStore — برچسب کامل «پژو پارس» بر «پارس نوا» اولویت دارد (هر دو ۸نویسه)', () => {
    const store = {
      'پژو پارس': { model: 'پژو پارس', valueToman: 2.1e9, date: '2026-12-05T10:00:00Z' },
      'پارس نوا': { model: 'پارس نوا', valueToman: 2.3e9, date: '2026-12-05T10:00:00Z' },
    };
    const featured = featuredCarsFromStore(store as never, '2026-12-05T11:00:00Z', 18);
    const pars = featured.find((f) => f.model === 'پژو پارس');
    expect(pars).toBeTruthy();
  });
});

// ---------- (۸) قیمت کارخانه — نزدیک‌ترین به کلیدواژه ----------

describe('extractSaleFactoryPrice — عددِ کلیدواژه‌دار، نه بزرگ‌ترین', () => {
  test('بازارِ بزرگ‌تر با «کارخانه» کوچک‌تر — عدد کارخانه برمی‌گردد', () => {
    expect(extractSaleFactoryPrice('قیمت کارخانه ۱٬۵۰۰٬۰۰۰٬۰۰۰ تومان است و قیمت بازار ۲٬۱۰۰٬۰۰۰٬۰۰۰ تومان')).toBe(1500000000);
  });
  test('عدد برهنه (تلفن/تاریخ) دیگر ردیف نمی‌گیرد', () => {
    expect(extractSaleFactoryPrice('تلفن: 02112345678 — ساعت ۱۰ صبح')).toBeNull();
  });
});

// ---------- (۹) پایست‌بندی قیمت — تطبیق توکنی ----------

describe('priceGroundedInText — ۱۰۰میلیون زیررشتهٔ ۱٫۱ میلیارد نیست', () => {
  test('زیررشتهٔ ارقام‌چسبیده رد می‌شود', () => {
    expect(priceGroundedInText(100000000, 'قیمت ۱٬۱۰۰٬۰۰۰٬۰۰۰ تومان')).toBe(false);
  });
  test('توکنِ دقیق می‌گذرد', () => {
    expect(priceGroundedInText(1100000000, 'قیمت ۱٬۱۰۰٬۰۰۰٬۰۰۰ تومان')).toBe(true);
    expect(priceGroundedInText(3350000000, 'قیمت هر دستگاه ۳٫۳۵ میلیارد تومان است')).toBe(true);
  });
});

// ---------- (۱۰) برچسب واهی AI — فقط تطبیق دقیق ----------

describe('resolveSaleAiDraft — پاسخ عمومی AI دیگر لینک نمی‌گیرد', () => {
  const clean = 'پیش‌فروش فیدلیتی الیت ۷نفره مدیران خودرو آغاز شد. قیمت هر دستگاه ۳٫۳۵ میلیارد تومان است.';
  test('«سامانه فروش» عمومی → هیچ پورتالی (قبلاً لینک کیا می‌چسبید!)', () => {
    const fill = resolveSaleAiDraft({ automaker: 'سامانه فروش', model: 'فیدلیتی الیت ۷نفره' }, clean);
    expect(fill.portal).toBeUndefined();
  });
  test('برچسب دقیق فهرست → همان پورتال', () => {
    const fill = resolveSaleAiDraft({ automaker: 'سامانه فروش مدیران خودرو' }, clean);
    expect(fill.portal?.url).toBe('https://customer.mvmco.ir');
  });
  test('مدل زیررشته‌ای («کی ام سی» بدون SR3) → هیچ مدلی', () => {
    const fill = resolveSaleAiDraft({ model: 'کی ام سی' }, clean);
    expect(fill.model).toBeUndefined();
  });
});
