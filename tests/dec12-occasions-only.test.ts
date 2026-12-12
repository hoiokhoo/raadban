/**
 * بخش وقایع — فقط وقایع تقویمی/مذهبی داخل ایران و روزهای بین‌المللی و جهانی
 * خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶: «برای بخش وقایع فردا فقط وقایع تقویمی و مذهبی شهادت و
 * ولادت و... داخل ایران و روزهای بین‌المللی و جهانی اعلام بشن — دیگه وقایع غیرمهم رو حذف کن».
 *
 * پوشش: محتوای سفیدفهرست ANNOUNCED_OCCASION_CATS، حذف وقایع تاریخی (history-ir /
 * history-world) از تطبیق و از بلوک، ماندن رسمی/مذهبی/جهانی با ترتیب درست، و نبودنِ
 * هیچ بلوک «وقایع/رویدادهای جهانی در تاریخ» (ویکی‌پدیا) در هر دو پیام صبحگاهی/شبانگاهی.
 */
import { describe, expect, test } from 'bun:test';
import { tripleDateOf } from '../bot/calendar';
import { matchOccasions, formatOccasionsBlock, buildDailyMessage, ANNOUNCED_OCCASION_CATS, type OccasionHit } from '../bot/daily';
import { HADITH_BANK } from '../bot/hadiths-data';
import { OCCASIONS } from '../bot/occasions-data';

const prayer = { lat: 35.6892, lon: 51.389, method: 'tehran' as const, fajrAngle: 17.7, ishaAngle: 14, maghribMinutes: 15, tz: 'Asia/Tehran' };
const base = { dateKey: '2026-11-12', tz: 'Asia/Tehran', qamariBasis: 'umalqura' as const, city: 'تهران', image: null, prayer, hadith: HADITH_BANK[0]! };

describe('سفیدفهرست اعلام مناسبت‌ها (خواستهٔ ۱۲ دسامبر ۲۰۲۶)', () => {
  test('سفیدفهرست دقیقاً سه دستهٔ مجاز است: رسمی/ملی، مذهبی، روزهای جهانی', () => {
    expect(ANNOUNCED_OCCASION_CATS.has('official')).toBe(true); // وقایع تقویمی داخل ایران
    expect(ANNOUNCED_OCCASION_CATS.has('religious')).toBe(true); // شهادت و ولادت و...
    expect(ANNOUNCED_OCCASION_CATS.has('world')).toBe(true); // روزهای بین‌المللی و جهانی
    expect(ANNOUNCED_OCCASION_CATS.has('history-ir')).toBe(false); // وقایع تاریخی ایران — حذف
    expect(ANNOUNCED_OCCASION_CATS.has('history-world')).toBe(false); // وقایع تاریخی جهان — حذف
  });

  test('بانک وقایع تاریخی هنوز موجود است (خفته) — فقط دیگر اعلام نمی‌شود', () => {
    expect(OCCASIONS.some((o) => o.cat === 'history-world')).toBe(true); // فرود بر ماه، جنگ جهانی و...
    expect(OCCASIONS.some((o) => o.cat === 'world')).toBe(true); // روزهای جهانی اعلام می‌شوند
  });

  test('روزِ فقط-واقعهٔ-تاریخی (فرود بر ماه ۲۰ ژوئیه / جنگ جهانی دوم ۱ سپتامبر / سقوط دیوار برلین ۹ نوامبر) → هیچ اعلامی', () => {
    for (const key of ['2026-07-20', '2026-09-01', '2026-11-09']) {
      const td = tripleDateOf(key, 'Asia/Tehran', 'umalqura');
      const hits = matchOccasions(td);
      expect(hits.every((h) => ANNOUNCED_OCCASION_CATS.has(h.cat))).toBe(true);
      expect(hits.some((h) => h.title.includes('ماه'))).toBe(false);
      expect(hits.some((h) => h.title.includes('جنگ جهانی'))).toBe(false);
      expect(hits.some((h) => h.title.includes('دیوار برلین'))).toBe(false);
    }
  });

  test('رسمی (۱۳ آبان) و جهانی (۱ ژانویه) و مذهبی (۱۰ محرم) اعلام می‌شوند', () => {
    expect(matchOccasions(tripleDateOf('2026-11-04', 'Asia/Tehran', 'umalqura')).some((h) => h.title.includes('دانش‌آموز'))).toBe(true);
    expect(matchOccasions(tripleDateOf('2027-01-01', 'Asia/Tehran', 'umalqura')).some((h) => h.title.includes('میلادی نو'))).toBe(true);
    const tdAshura = {
      dateKey: '2026-07-04',
      weekdayFa: 'شنبه',
      shamsi: '۲۹ تیر ۱۴۰۵',
      qamari: '۱۰ محرم ۱۴۴۸',
      miladi: '۴ ژوئیهٔ ۲۰۲۶',
      keys: { j: { y: 1405, m: 4, d: 29 }, h: { y: 1448, m: 1, d: 10 }, g: { y: 2026, m: 7, d: 4 } },
      qamariBasis: 'umalqura' as const,
    };
    expect(matchOccasions(tdAshura).some((h) => h.cat === 'religious' && h.title.includes('عاشورا'))).toBe(true);
  });

  test('بلوک مناسبت‌ها با hits خام شامل واقعهٔ تاریخی → فقط مجازها، با ترتیب رسمی→مذهبی→جهانی', () => {
    const raw: OccasionHit[] = [
      { cal: 'miladi', m: 7, d: 20, title: 'فرود انسان بر ماه — مأموریت آپولو ۱۱', year: 1969, cat: 'history-world', calLabel: 'میلادی' },
      { cal: 'qamari', m: 1, d: 10, title: 'عاشورای حسینی — شهادت امام حسین (ع)', year: 680, cat: 'religious', calLabel: 'قمری' },
      { cal: 'miladi', m: 3, d: 8, title: 'روز جهانی زن', cat: 'world', calLabel: 'میلادی' },
      { cal: 'shamsi', m: 8, d: 13, title: 'روز ملی دانش‌آموز', year: 1964, cat: 'official', calLabel: 'شمسی' },
    ];
    const block = formatOccasionsBlock(raw, 'فردا', true);
    expect(block).toContain('مناسبت‌های فردا');
    expect(block).toContain('روز ملی دانش‌آموز');
    expect(block).toContain('عاشورا');
    expect(block).toContain('روز جهانی زن');
    expect(block).not.toContain('ماه'); // واقعهٔ تاریخی حذف شد
    expect(block.indexOf('دانش‌آموز')).toBeLessThan(block.indexOf('عاشورا')); // رسمی قبل از مذهبی
    expect(block.indexOf('عاشورا')).toBeLessThan(block.indexOf('روز جهانی زن')); // مذهبی قبل از جهانی
  });
});

describe('حذف بلوک‌های وقایع تاریخی از پیام‌های روزانه (خواستهٔ ۱۲ دسامبر)', () => {
  test('پیام صبحگاهی — هیچ بلوک «وقایع امروز در تاریخ» یا «رویدادهای جهانی»؛ مناسبت‌های مجاز سر جایشان', async () => {
    const msg = await buildDailyMessage({ ...base, dateKey: '2026-11-04', kind: 'morning' });
    expect(msg.text).toContain('مناسبت‌های امروز');
    expect(msg.text).toContain('دانش‌آموز'); // ۱۳ آبان — واقعهٔ تقویمی داخل ایران
    expect(msg.text).not.toContain('وقایع امروز در تاریخ');
    expect(msg.text).not.toContain('رویدادهای جهانی');
    expect(msg.text).not.toContain('📜');
    expect(msg.text).not.toContain('🌍');
  });

  test('پیام شبانگاهی — «وقایع فردا در تاریخ» حذف؛ اوقات شرعی فردا و تاریخِ فردا می‌مانند', async () => {
    const msg = await buildDailyMessage({ ...base, kind: 'evening' });
    expect(msg.text).toContain('فردا: جمعه');
    expect(msg.text).not.toContain('وقایع فردا در تاریخ');
    expect(msg.text).not.toContain('رویدادهای جهانی فردا');
    expect(msg.text).not.toContain('📜');
    expect(msg.text).toContain('اوقات شرعی فردا');
  });
});

// ---------- ممیزی داده‌ای همراه همین خواسته — وقایع تقویمی/مذهبیِ اعلامی باید درست باشند ----------

describe('تصحیح داده‌ای مناسبت‌های مذهبی/تقویمی (ممیزی ۱۲ دسامبر ۲۰۲۶)', () => {
  test('شهادت امام موسی کاظم (ع) فقط ۲۵ رجب است — نه ۳ رجب (تاریخ‌گذاری تکراری/غلط پاک شد)', () => {
    const kazim = OCCASIONS.filter((o) => o.title.includes('کاظم'));
    expect(kazim.length).toBe(1); // فقط یک مدخل
    expect(kazim[0]).toMatchObject({ cal: 'qamari', m: 7, d: 25 });
  });

  test('۳ رجب = شهادت امام علی النقی هادی (ع) ۲۵۴ ه‍.ق (ویکی‌پدیا/ویکی‌شیعه)', () => {
    const hadi = OCCASIONS.find((o) => o.cal === 'qamari' && o.m === 7 && o.d === 3);
    expect(hadi?.title).toContain('هادی');
    expect(hadi?.year).toBe(254);
  });

  test('وفات حضرت فاطمه معصومه (س) — ۱۰ ربیع‌الثانی (قمری ماه ۴) ۲۰۱ ه‍.ق (تقویم رسمی)', () => {
    const ma = OCCASIONS.find((o) => o.title.includes('معصومه') && o.title.includes('وفات'));
    expect(ma).toMatchObject({ cal: 'qamari', m: 4, d: 10, year: 201 });
  });

  test('روز بزرگداشت حافظ شیرازی — ۲۰ مهر (شمسی ماه ۷) نه ۲۷ تیر (ویکی‌پدیا «روز حافظ»)', () => {
    const hafez = OCCASIONS.find((o) => o.title.includes('حافظ'));
    expect(hafez).toMatchObject({ cal: 'shamsi', m: 7, d: 20, cat: 'official' });
  });
});
