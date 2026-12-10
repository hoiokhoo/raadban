/**
 * خواستهٔ کاربر — ۱ دسامبر ۲۰۲۶ (۱۰ آذر ۱۴۰۵):
 * «الان چرا توییتهای اشخاص مهم جداجدا ارسال میشه؟ همرو تو یه پیام بفرست»
 *
 * رفتار تازه: فوری‌های «همین چرخه» (توییت/تروث‌سوشال حاوی جنگ/ایران/جمهوری اسلامی —
 * isBreakingTweetText) دیگر تک‌تک کارت جدا نمی‌گیرند؛ همه در «یک» کارت فوری چندموردی
 * (sendBreakingBatchNow → makeBreakingBatchSvg / renderBreakingBatchCardPng /
 * renderBreakingBatchCardGif در bot/news-card.ts) در «یک» پیام ارسال می‌شوند.
 *  • موردِ تنها → همان تک‌کارت پیشین (sendBreakingNow) — رفتار ۲۰ نوامبر دست‌نخورده؛
 *  • هر مورد جعبهٔ خودش را دارد (منبع + نام فارسی + متن کامل wrapFaFull — هیچ «…»)؛
 *  • ارتفاع با شمارش کامل خطوط همهٔ موارد رشد می‌کند — همان قانون بی‌بریدگی تک‌کارت؛
 *  • نردبان بازگشت صادقانه: کارت گیف → کارت PNG → گیف چراغ مستقل + کپشن کامل → متن کامل؛
 *  • ضدپژواک هم‌چرخه‌ای (آستانهٔ ۰٫۵۵) پیش از جمع‌شدن در بسته حفظ شده است.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  wrapFaFull,
  breakingBatchItemHeight,
  breakingBatchCardHeight,
  breakingBatchPngTooTall,
  makeBreakingBatchSvg,
  renderBreakingBatchCardPng,
  renderBreakingBatchCardGif,
  BREAKING_GIF_MAX_HEIGHT,
} from '../bot/news-card';
import { tripleDateOf } from '../bot/calendar';
import { renderDensityFor } from '../bot/render-scale';
import { isBreakingTweetText } from '../bot/breaking';

const DATE = tripleDateOf('2026-12-01', 'Asia/Tehran', 'umalqura');

/** سه توییت فوری آزمونی از افراد مهم — مضمون جنگ/ایران (خودِ گیت فوری) */
const ITEMS = [
  { source: '🅣 Donald Trump (تروث‌سوشال)', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', text: 'ایران هرگز نباید به سلاح هسته‌ای دست یابد — ما همیشه کنار اسرائیل خواهیم بود و این حق را محفوظ نگه می‌داریم که در برابر هر تهدید از همهٔ ابزارها استفاده کنیم.' },
  { source: '𝕏 Benjamin Netanyahu', faName: 'بنیامین نتانیاهو (نخست‌وزیر رژیم صهیونیستی)', text: 'ارتش ما آمادهٔ هر سناریویی در برابر ایران است؛ عملیات دفاعی ادامه خواهد یافت تا تهدید موشکی به طور کامل از بین برود.' },
  { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در منطقه در پاسخ به تهدیدهای نیروهای ایران در وضعیت آماده‌باش کامل هستند و هر اقدام تهاجمی پاسخ قاطع خواهد داشت.' },
];

describe('بستهٔ فوری — هندسهٔ چندموردی (خالص)', () => {
  test('کلیدواژه‌های فوری — همهٔ موارد آزمون واقعاً فوری‌اند (گیت جنگ/ایران)', () => {
    expect(isBreakingTweetText(ITEMS[0]!.text)).toBe(true);
    expect(isBreakingTweetText(ITEMS[1]!.text)).toBe(true);
    expect(isBreakingTweetText(ITEMS[2]!.text)).toBe(true);
  });

  test('breakingBatchItemHeight — نام فارسی ارتفاع می‌دهد؛ متن بلندتر ارتفاع بیشتر', () => {
    const bare = breakingBatchItemHeight({ source: '𝕏 x', text: 'خبر فوری کوتاه' });
    const withName = breakingBatchItemHeight({ source: '𝕏 x', text: 'خبر فوری کوتاه', faName: 'دونالد ترامپ' });
    expect(withName - bare).toBe(46); // BR_NAME_H
    const long = breakingBatchItemHeight({ source: '𝕏 x', text: Array.from({ length: 120 }, (_, i) => `واژه${i}`).join(' ') });
    expect(long).toBeGreaterThan(withName); // متن کامل → جعبهٔ بلندتر
    // متن تهی → حداقل یک خط (سپر بی‌نهایت)
    expect(breakingBatchItemHeight({ source: '𝕏 x', text: '' })).toBeGreaterThan(0);
  });

  test('breakingBatchCardHeight — سه مورد از یک مورد بلندتر است؛ مورد تهی نادیده؛ صفر مورد → ۰', () => {
    const one = breakingBatchCardHeight([ITEMS[0]!]);
    const three = breakingBatchCardHeight(ITEMS);
    expect(three).toBeGreaterThan(one);
    // دقیقاً: سربرگ + Σ جعبه‌ها + فاصله‌های میان‌جعبه + پانوشت
    expect(three).toBe(
      170 + 14
        + ITEMS.reduce((s, i) => s + breakingBatchItemHeight(i), 0)
        + 2 * 18
        + 54 + 88,
    );
    // مورد تهی همان تک‌مورد است (نادیده گرفته می‌شود)
    expect(breakingBatchCardHeight([ITEMS[0]!, { source: 'x', text: '   ' }])).toBe(one);
    expect(breakingBatchCardHeight([])).toBe(0);
    expect(breakingBatchCardHeight([{ source: 'x', text: '' }])).toBe(0);
  });

  test('سقف PNG — بستهٔ خیلی سنگین (>۸۷۲۰px) صادقانه null می‌رود، نه کارت نیمه‌ساختگی', () => {
    expect(breakingBatchPngTooTall(ITEMS)).toBe(false); // بستهٔ عادی جا می‌شود
    const huge = Array.from({ length: 12 }, () => ({ source: '𝕏 x', text: Array.from({ length: 150 }, (_, i) => `واژه${i}`).join(' ') }));
    expect(breakingBatchCardHeight(huge)).toBeGreaterThan(8720);
    expect(breakingBatchPngTooTall(huge)).toBe(true);
  });
});

describe('بستهٔ فوری — SVG چندموردی (خالص)', () => {
  test('همهٔ منابع و نام‌ها و متن‌های کامل در یک SVG — بدون هیچ «…»', () => {
    const svg = makeBreakingBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).not.toBe('');
    expect(svg).toContain('فوری'); // سربرگ فوری
    for (const it of ITEMS) {
      expect(svg).toContain(it.source);
      expect(svg).toContain(it.faName!);
      // متن کامل جا شده — نه بریده
      const lines = wrapFaFull(it.text.replace(/\s+/g, ' ').trim(), 60);
      expect(svg).toContain(lines[0]!);
      expect(svg).toContain(lines[lines.length - 1]!);
    }
    expect(svg).not.toContain('…');
    // ارتفاع SVG دقیقاً همان شمارش کامل
    expect(svg).toContain(`height="${breakingBatchCardHeight(ITEMS)}"`);
  });

  test('شمارهٔ موارد در پانوشت — «۳ پیام فوری در یک بسته»', () => {
    const svg = makeBreakingBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).toContain('۳ پیام فوری در یک بسته');
  });

  test('فریم متحرک — animFrame همان SVG را با فاز چراغ گردان دیگر می‌سازد (نامنفی)', () => {
    const a = makeBreakingBatchSvg({ items: ITEMS, date: DATE }, 0);
    const b = makeBreakingBatchSvg({ items: ITEMS, date: DATE }, 5);
    expect(a).not.toBe('');
    expect(b).not.toBe('');
    // هر دو همان محتوا و ارتفاع را دارند؛ فقط فاز چراغ گردان فرق می‌کند
    expect(a).toContain(`height="${breakingBatchCardHeight(ITEMS)}"`);
    expect(b).toContain(`height="${breakingBatchCardHeight(ITEMS)}"`);
  });

  test('بدون تاریخ — سربرگ جایگزین «رصدبان — خبر فوری»', () => {
    const svg = makeBreakingBatchSvg({ items: [{ source: '𝕏 x', text: 'ایران' }] });
    expect(svg).toContain('رصدبان — خبر فوری');
  });

  test('لیست تهی/همه‌تهی → رشتهٔ خالی (کارت ساخته نمی‌شود)', () => {
    expect(makeBreakingBatchSvg({ items: [] })).toBe('');
    expect(makeBreakingBatchSvg({ items: [{ source: 'x', text: '' }] })).toBe('');
  });
});

describe('بستهٔ فوری — رندر واقعی (sharp)', () => {
  test('PNG سه‌موردی — رندر می‌شود، ارتفاع درست × تراکم', async () => {
    const card = await renderBreakingBatchCardPng({ items: ITEMS, date: DATE });
    expect(card).not.toBeNull();
    const scale = renderDensityFor(1080, breakingBatchCardHeight(ITEMS)) / 72;
    expect(card!.height).toBe(Math.round(breakingBatchCardHeight(ITEMS) * scale));
    expect(card!.width).toBe(Math.round(1080 * scale));
    expect(card!.png.length).toBeGreaterThan(5000);
  });

  test('بستهٔ بیش از سقف PNG → null صادقانه (مسیر گیف مستقل + متن کامل فراخواننده)', async () => {
    const huge = Array.from({ length: 12 }, () => ({ source: '𝕏 x', text: Array.from({ length: 150 }, (_, i) => `واژه${i}`).join(' ') }));
    expect(await renderBreakingBatchCardPng({ items: huge })).toBeNull();
  });

  test('گیف متحرک سه‌موردی — «یک» پیام متحرک واقعی (امضای GIF)', async () => {
    const gif = await renderBreakingBatchCardGif({ items: ITEMS, date: DATE });
    expect(gif).not.toBeNull();
    expect(gif!.png.slice(0, 3).toString('latin1')).toBe('GIF');
    expect(gif!.png.length).toBeGreaterThan(5000);
    expect(breakingBatchCardHeight(ITEMS)).toBeLessThanOrEqual(BREAKING_GIF_MAX_HEIGHT);
  });

  test('گیفِ بیش از سقف ارتفاع → null سریع (مسیر PNG تک‌پیام)', async () => {
    const huge = Array.from({ length: 12 }, () => ({ source: '𝕏 x', text: Array.from({ length: 150 }, (_, i) => `واژه${i}`).join(' ') }));
    expect(breakingBatchCardHeight(huge)).toBeGreaterThan(BREAKING_GIF_MAX_HEIGHT);
    expect(await renderBreakingBatchCardGif({ items: huge })).toBeNull();
  });
});

describe('بستهٔ فوری — یکپارچگی خط لوله (ساختاری)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');

  test('هر دو خط توییت بستهٔ فوریِ «یک پیام» را صدا می‌زنند — نه ارسال تکی در حلقه', () => {
    const batchCalls = src.match(/await sendBreakingBatchNow\(/g) ?? [];
    expect(batchCalls.length).toBe(2); // حالت تحلیل + حالت بست/خبر
    // دیگر هیچ ارسال تکیِ مستقیمی در چرخه‌ها نیست — تنها نمای داخلیِ موردِ تنها:
    const single = src.match(/await sendBreakingNow\(/g) ?? [];
    expect(single.length).toBe(0);
    expect(src).toContain('return sendBreakingNow(only.source, only.text, only.faName, only.avatarUrl);');
  });

  test('موردِ تنها همان تک‌کارت پیشین را می‌گیرد (رفتار ۲۰ نوامبر دست‌نخورده)', () => {
    expect(src).toContain('if (clean.length === 1) {');
    expect(src).toContain('return sendBreakingNow(only.source, only.text, only.faName, only.avatarUrl);');
  });

  test('ضدپژواک هم‌چرخه‌ای (۰٫۵۵) پیش از ورود به بسته حفظ شده — هر دو مسیر', () => {
    expect(src).toContain('isSimilarToAny(faText, brCycleSets, 0.55)'); // حالت تحلیل
    expect(src).toContain('isSimilarToAny(fa, brCycleSets, 0.55)'); // حالت بست/خبر
  });

  test('شکست بستهٔ فوری بی‌گم‌شدنی نیست — بازگشت به استخر تحلیل / مسیر عادی صف', () => {
    // حالت تحلیل: مواردِ ارسال‌نشده از brSentIds جا می‌مانند → استخر تحلیل
    expect(src).toContain('موارد به استخر تحلیل برمی‌گردند');
    // ۳ دسامبر: بستهٔ توییت حذف شد؛ موارد ناموفقِ کارت فوری با «پیام متنی فوری همان چرخه»
    // می‌روند (sendUrgentTweetTextNow) — هیچ فوری‌ای تا اسلات بعد معلق نمی‌ماند
    expect(src).toContain('پیام متنی فوری همان لحظه');
    expect(src).toContain('for (const b of brBatch) await sendUrgentTweetTextNow(b.c, b.fa, b.orig);');
    expect(src).toContain('const sendUrgentTweetTextNow = async (c: TweetCandidate');
  });

  test('علامت ارسال فقط پس از موفقیت بسته — نه هنگام جمع‌شدن در بسته', () => {
    expect(src).toContain('summary.breakingSent = (summary.breakingSent || 0) + brBatch.length');
    // حالت تحلیل: علامت‌ها داخل if (brOk)
    expect(src).toContain('const brOk = await sendBreakingBatchNow(brBatch);');
  });
});
