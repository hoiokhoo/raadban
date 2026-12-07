/**
 * خواستهٔ کاربر — ۷ دسامبر ۲۰۲۶:
 * «تایم بندی بخش اخبار خاص میخوام از 12 شب باشه تا 6 صبح و خارج از این بازه نمیخوام از این
 * اخبار ارسال بشه — در ضمن الآن دیدم خبرهاشو متاسفانه اخباری غیر از بخش مدنظرم داخلش بود —
 * گفتم میخوام این بخش اخبار که در زمان استراحت ارسال میشن فقط اخبار بسیار خاص و مهم در مورد
 * زدوخورد موشکی بین ایران و آمریکا و اسراییل و زدوخوردهای فعلی تنگه هرمز باشه یا اخباری که
 * در مورد زلزله و بلایای طبیعی ممکنه پیش بیاد و منتظر بشه — فقط همین. اسم این بخش رو هم
 * بجای اخبار خاص بزن اخبار فوری شبانگاهی. دیگه هم نمیخواد آلارم متحرک داشته باشه.»
 *
 * پوشش: پنجرهٔ ۰۰→۰۶ (۱۲ شب تا ۶ صبح) + دامنهٔ سه‌گانه + عنوان «اخبار فوری شبانگاهی»
 * (کارت/آلارم/کپشن) + حذف کامل آلارم متحرک از هر مسیر فوری + گیت قرمزِ توییت برای دامنهٔ
 * سه‌گانه بیرون پنجره + ورک‌فلو WAR_NIGHT ۰/۶. (گیت کامل: tests/dec1-quiet-special.test.ts.)
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isUrgentNightlyText, isWarNewsText, makeWarAlarmSvg } from '../bot/breaking';
import { makeWarBatchSvg } from '../bot/news-card';
import { isQuietHour, DEFAULT_WAR_ANALYST_PROMPT } from '../bot/bot';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-07', 'Asia/Tehran', 'umalqura');

// ---------- پنجرهٔ ۱۲ شب تا ۶ صبح — «خارج از این بازه نمیخوام از این اخبار ارسال بشه» ----------

describe('پنجرهٔ اخبار فوری شبانگاهی — ۰۰:۰۰ تا ۰۶:۰۰', () => {
  test('۱۲ شب آغاز؛ ۵:۵۹ بامداد آخرین دقیقه؛ ۶ صبح بسته', () => {
    expect(isQuietHour(23 * 60 + 59, 0, 6)).toBe(false); // شبِ قبل — هنوز بازه شروع نشده
    expect(isQuietHour(0, 0, 6)).toBe(true); // ۱۲ شب — اولین دقیقه
    expect(isQuietHour(30, 0, 6)).toBe(true); // ۰۰:۳۰
    expect(isQuietHour(3 * 60, 0, 6)).toBe(true); // ۳ بامداد
    expect(isQuietHour(5 * 60 + 59, 0, 6)).toBe(true); // ۰۵:۵۹ — آخرین دقیقه
    expect(isQuietHour(6 * 60, 0, 6)).toBe(false); // ۶ صبح — بیرونِ بازه
    expect(isQuietHour(12 * 60, 0, 6)).toBe(false); // ظهر
    expect(isQuietHour(23 * 60, 0, 6)).toBe(false); // ۱۱ شب — بیرونِ بازه
  });
});

// ---------- دامنهٔ سه‌گانه — «فقط همین» ----------

describe('گیت دامنهٔ سه‌گانه — isUrgentNightlyText (نام قدیمی: isWarNewsText)', () => {
  test('هم‌نامی — isWarNewsText همان تابع دامنهٔ سه‌گانه است', () => {
    expect(isWarNewsText).toBe(isUrgentNightlyText);
  });

  test('۱) زدوخورد موشکی ایران/آمریکا/اسرائیل — نظامی + درگیر در همان متن', () => {
    expect(isUrgentNightlyText('سپاه پاسداران موشک‌های بالستیک را به پایگاه آمریکا شلیک کرد')).toBe(true);
    expect(isUrgentNightlyText('پدافند اسرائیل به حملهٔ پهپادی پاسخ داد')).toBe(true);
    expect(isUrgentNightlyText('رهگیری موشک کروز ایرانی توسط ناو آمریکایی')).toBe(true);
  });

  test('۲) زدوخورد فعلی تنگهٔ هرمز — به‌تنهایی', () => {
    expect(isUrgentNightlyText('تبادل آتش در تنگه هرمز گزارش شد')).toBe(true);
    expect(isUrgentNightlyText('Iranian fast boats shadow US destroyer near Hormuz')).toBe(true);
  });

  test('۳) زلزله و بلایای طبیعی — به‌تنهایی («منتظر بشه»)', () => {
    expect(isUrgentNightlyText('زمین‌لرزهٔ ۵/۸ ریشتری تهران')).toBe(true);
    expect(isUrgentNightlyText('سیل مهیاب استان هرمزگان')).toBe(true);
    expect(isUrgentNightlyText('Magnitude 6 earthquake felt across the region')).toBe(true);
  });

  test('خارج از سه دامنه — هرگز کاندیدا نمی‌شود (ایرادی که کاربر دید)', () => {
    expect(isUrgentNightlyText('موشک‌باران نیروهای اوکراینی در جبههٔ شرقی')).toBe(false); // جنگِ غیر سه‌گانه
    expect(isUrgentNightlyText('حملهٔ آمریکا به مواضع حوثی‌ها در صنعا')).toBe(false); // آمریکا-حوثی، نه ایران/اسرائیل
    expect(isUrgentNightlyText('رزمایش پدافندی روسیه آغاز شد')).toBe(false);
    expect(isUrgentNightlyText('فیلم سینمایی جدید دربارهٔ جنگ موشکی اکران شد')).toBe(false); // جنگ+ایران‌ ندارد؛ سینما
    expect(isUrgentNightlyText('بازگشت بازیکن به تیم جنگنده‌ها')).toBe(false); // ورزشی
  });
});

// ---------- پرامپت تحلیل‌گر — دقت مقدم بر احتیاط ----------

describe('پرامپت تحلیل‌گر اخبار فوری شبانگاهی', () => {
  test('سه دامنه + «فقط همین» + قاعدهٔ شک', () => {
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('اخبار فوری شبانگاهی');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زد و خورد موشکی/پدافندی'); // دامنهٔ ۱
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('تنگهٔ هرمز'); // دامنهٔ ۲
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زلزله و بلایای طبیعی'); // دامنهٔ ۳
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('فقط و فقط');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('اگر شک دارید → war=false');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('جنگ اوکراین و روسیه'); // مثال صریحِ بیرونِ دامنه
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('حوثی‌ها'); // حملهٔ آمریکا به حوثی‌ها = war=false
  });
});

// ---------- عنوان کارت/آلارم — «اخبار فوری شبانگاهی» ----------

describe('عنوان بخش — اخبار فوری شبانگاهی', () => {
  const ITEMS = [
    { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی موشک مهاجم را در آسمان استان برمه منهدم کرد.' },
    { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا', text: 'نیروهای ما در حال رصد تنگه هرمز هستند.' },
  ];

  test('کارت — عنوان، پانوشت و جایگزین تاریخ همهٔ «اخبار فوری شبانگاهی»', () => {
    const svg = makeWarBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).toContain('اخبار فوری شبانگاهی');
    expect(svg).not.toContain('اخبار جنگ');
    expect(svg).not.toContain('خبر خاص');
    expect(svg).toContain('۲ خبر فوری شبانگاهی در یک بسته');
    expect(makeWarBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — اخبار فوری شبانگاهی');
  });

  test('آلارم مستقل — عنوان «فوری»، ایستا، بدون هیچ انیمیشن', () => {
    const svg = makeWarAlarmSvg();
    expect(svg).toContain('فوری');
    expect(svg).not.toContain('<animate');
    expect(svg).not.toContain('beam'); // پرتو چرخان — امضای چراغ گردان متحرک
  });
});

// ---------- بدون آلارم متحرک — هیچ گیفی در مسیرهای فوری/شبانگاهی ----------

describe('حذف کامل آلارم متحرک («دیگه هم نمیخواد آلارم متحرک داشته باشه»)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');

  test('مسیرهای فوری/شبانگاهی دیگر هیچ رندر گیفی را صدا نمی‌زنند', () => {
    expect(src).not.toContain('renderBreakingGif(');
    expect(src).not.toContain('renderBreakingCardGif(');
    expect(src).not.toContain('renderBreakingBatchCardGif(');
  });

  test('نردبان هر دو مسیر: کارت PNG ثابت → آلارم ثابت → متن — بدون sendBaleGifBytes فوری', () => {
    // آلارم ثابت جای گیف نشسته است (دو مسیر: تک‌موردی + بسته)
    expect(src.match(/renderWarAlarmPng\(\)/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(src).toContain("sendBalePhotoBytes(CFG.token, t, alarm.png, 'raadban-breaking-alarm.png'");
    expect(src).not.toContain("'raadban-breaking.gif'");
    expect(src).not.toContain("'raadban-breaking-card.gif'");
    expect(src).not.toContain("'raadban-breaking-batch.gif'");
  });

  test('بیرون پنجرهٔ ۰۰-۰۶، توییتِ دامنهٔ سه‌گانه هرگز قرمزِ فوری نمی‌شود', () => {
    expect(src).toContain('if (isRed && !quietNow && !isWarKw) {');
  });
});

// ---------- ورک‌فلو ----------

describe('ورک‌فلو — پنجرهٔ ۰۰/۶ پیکربندی شده', () => {
  const yml = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

  test('WAR_NIGHT از ۱۲ شب تا ۶ صبح — هم‌قد ساعت سکوت', () => {
    expect(yml).toContain("WAR_NIGHT_START_HOUR: '0'");
    expect(yml).toContain("WAR_NIGHT_END_HOUR: '6'");
    expect(yml).not.toContain("WAR_NIGHT_START_HOUR: '23'");
    expect(yml).not.toContain("WAR_NIGHT_END_HOUR: '5'");
  });
});
