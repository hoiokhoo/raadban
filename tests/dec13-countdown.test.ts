/**
 * روزشمار تا اولین مناسبت ایرانی/اسلامی پیش‌رو (خواستهٔ کاربر ۱۳ دسامبر ۲۰۲۶):
 * «میخوام در زیر وقایع فردا یه روزشمار تا اولین واقعه تقویمی ایرانی اسلامی هم باشه —
 *  مثلا ... روز مانده تا شب یلدا یا روز پدر و تولد امام علی ع»
 *
 * پوشش: تابع خالص روزشمار (شروع از پس‌فردا، فیلتر ایرانی/اسلامی، تجمیع هم‌روزها،
 * افق ۴۰۰ روزی، ورودی نامعتبر)، ورودی «شب یلدا» در بانک، فیلتر روزهای جهانی از
 * روزشمار، خط پیام شبانگاهی و جای‌گذاری آن زیر بلوک وقایع فردا، و نبودِ آن در پیام صبحگاهی.
 */
import { describe, expect, test } from 'bun:test';
import { tripleDateOf, shiftDateKey } from '../bot/calendar';
import { HADITH_BANK } from '../bot/hadiths-data';
import { OCCASIONS, type Occasion } from '../bot/occasions-data';
import {
  nextIranianOccasionCountdown,
  countdownTitle,
  formatCountdownLine,
  matchOccasions,
  buildDailyMessage,
  buildEveningMessage,
  type OccasionCountdown,
  type OccasionHit,
} from '../bot/daily';

const TZ = 'Asia/Tehran';
const BASIS = 'umalqura' as const;
const hit = (o: Partial<OccasionHit> & { title: string }): OccasionHit =>
  ({ cal: 'shamsi', m: 1, d: 1, cat: 'official', calLabel: 'شمسی', ...o }) as OccasionHit;
const occ = (o: Partial<Occasion> & { title: string }): Occasion =>
  ({ cal: 'shamsi', m: 1, d: 1, cat: 'official', ...o }) as Occasion;

// ---------- عنوان پیوسته ----------

describe('countdownTitle — تجمیع مناسبت‌های هم‌روز', () => {
  test('تک‌عنوان', () => {
    expect(countdownTitle([hit({ title: 'روز پژوهش' })])).toBe('روز پژوهش');
  });
  test('دو‌عنوان با « و »', () => {
    expect(countdownTitle([hit({ title: 'الف' }), hit({ title: 'ب' })])).toBe('الف و ب');
  });
  test('سه‌عنوان با «، ... و» و ترتیب رسمی←مذهبی', () => {
    expect(
      countdownTitle([
        hit({ cat: 'religious', cal: 'qamari', calLabel: 'قمری', title: 'ب' }),
        hit({ title: 'الف' }),
        hit({ m: 2, title: 'ج' }),
      ]),
    ).toBe('الف، ج و ب');
  });
  test('روزهای جهانی (world) و وقایع تاریخی در روزشمار نمی‌آیند', () => {
    expect(
      countdownTitle([
        hit({ cat: 'world', cal: 'miladi', calLabel: 'میلادی', title: 'روز جهانی زن' }),
        hit({ cat: 'history-ir', title: 'واقعهٔ تاریخی' }),
        hit({ cat: 'history-world', cal: 'miladi', calLabel: 'میلادی', title: 'فرود بر ماه' }),
      ]),
    ).toBe('');
    expect(
      countdownTitle([hit({ title: 'روز رسمی' }), hit({ cat: 'world', cal: 'miladi', calLabel: 'میلادی', title: 'روز جهانی' })]),
    ).toBe('روز رسمی');
  });
});

// ---------- خط پیام ----------

describe('formatCountdownLine — خط «⏳ N روز مانده تا ...»', () => {
  test('با ارقام فارسی و پررنگ', () => {
    const cd: OccasionCountdown = { days: 10, title: 'شب یلدا', hits: [hit({ m: 10, title: 'شب یلدا' })] };
    expect(formatCountdownLine(cd)).toBe('⏳ <b>۱۰ روز مانده تا شب یلدا</b>');
  });
  test('null یا بی‌عنوان → خط نمی‌آید', () => {
    expect(formatCountdownLine(null)).toBe('');
    expect(formatCountdownLine({ days: 5, title: '', hits: [] })).toBe('');
  });
});

// ---------- روزشمار با بانک واقعی ----------

describe('nextIranianOccasionCountdown — بانک واقعی', () => {
  test('یلدا در بانک است — شمسی ۱۰/۱ دستهٔ رسمی', () => {
    const td = tripleDateOf('2026-12-22', TZ, BASIS);
    const hits = matchOccasions(td);
    expect(hits.some((h) => h.title === 'شب یلدا — بلندترین شب سال' && h.cat === 'official' && h.cal === 'shamsi')).toBe(true);
  });
  test('از ۱۲ دسامبر → اولین مناسبت «روز پژوهش» در ۴ روز بعد', () => {
    const cd = nextIranianOccasionCountdown('2026-12-12', TZ, BASIS);
    expect(cd).not.toBeNull();
    expect(cd!.days).toBe(4);
    expect(cd!.title).toBe('روز پژوهش');
  });
  test('از ۱۶ دسامبر → «شب یلدا» و «روز پدر» هم‌روز تجمیع می‌شوند (مثال دقیق کاربر)', () => {
    const cd = nextIranianOccasionCountdown('2026-12-16', TZ, BASIS);
    expect(cd).not.toBeNull();
    expect(cd!.days).toBe(6);
    expect(cd!.title).toContain('شب یلدا');
    expect(cd!.title).toContain('میلاد امام علی (ع) — روز پدر');
    // هر دو دسته: رسمی (یلدا) و مذهبی (روز پدر) — با ترتیب رسمی اول
    expect(cd!.hits.map((h) => h.cat)).toEqual(['official', 'religious']);
  });
  test('روزهای جهانی از روزشمار حذف‌اند — از ۲۲ دسامبر کریسمس (۳ روز بعد) نادیده و ۹ دی هدف است', () => {
    // کریسمس (میلادی ۱۲/۲۵ — world) در k=۳ است؛ اگر فیلتر نبود روزشمار همان را می‌گرفت.
    // هدف درست: روز همدلی ملت و رهبری (۹ دی) در k=۸
    const cd = nextIranianOccasionCountdown('2026-12-22', TZ, BASIS);
    expect(cd).not.toBeNull();
    expect(cd!.days).not.toBe(3); // کریسمس نادیده شد
    expect(cd!.days).toBe(8);
    expect(cd!.title).toBe('روز همدلی ملت و رهبری (۹ دی)');
    // صحت‌سنجی تقویم قمری در اسکن: ۲۲ دسامبر + ۱۲ = ۳ ژانویهٔ ۲۰۲۷ = ۲۵ رجب
    expect(tripleDateOf(shiftDateKey('2026-12-22', 12), TZ, BASIS).keys.h).toEqual({ y: 1448, m: 7, d: 25 });
  });
  test('فاصله همیشه ≥ ۲ است — مناسبتِ فردا در روزشمار تکرار نمی‌شود', () => {
    const cd = nextIranianOccasionCountdown('2026-12-15', TZ, BASIS);
    // ۱۶ دسامبر (فردا) = روز پژوهش — باید رد شود؛ هدف = یلدا/روز پدر در ۲۲ دسامبر
    expect(cd!.days).toBe(7);
    expect(cd!.title).toContain('شب یلدا');
  });
});

// ---------- روزشمار با بانک ساختگی (لبه‌ها) ----------

describe('nextIranianOccasionCountdown — لبه‌ها با بانک ساختگی', () => {
  const synthetic: Occasion[] = [
    occ({ m: 9, d: 22, title: 'مناسبت فردا' }), // k=۱ — باید رد شود
    occ({ m: 9, d: 23, cat: 'world', cal: 'miladi' as never, title: 'روز جهانی نزدیک' }), // میلادی — نادیده
    occ({ m: 9, d: 24, title: 'مناسبت پس‌فردا' }), // k=۳ — هدف
  ];
  test('شروع از پس‌فردا و ردّ مناسبت فردا', () => {
    const cd = nextIranianOccasionCountdown('2026-12-12', TZ, BASIS, 400, synthetic);
    expect(cd!.days).toBe(3);
    expect(cd!.title).toBe('مناسبت پس‌فردا');
  });
  test('بانک خالی → null (هیچ عدد ساختگی)', () => {
    expect(nextIranianOccasionCountdown('2026-12-12', TZ, BASIS, 400, [])).toBeNull();
  });
  test('افق کوتاه‌تر از نزدیک‌ترین مناسبت → null', () => {
    expect(nextIranianOccasionCountdown('2026-12-12', TZ, BASIS, 2, synthetic)).toBeNull();
  });
  test('ورودی نامعتبر → null', () => {
    expect(nextIranianOccasionCountdown('garbage', TZ, BASIS)).toBeNull();
    expect(nextIranianOccasionCountdown('', TZ, BASIS)).toBeNull();
    expect(nextIranianOccasionCountdown('2026-13-99', TZ, BASIS)).toBeNull();
  });
});

// ---------- جای‌گذاری در پیام شبانگاهی ----------

describe('روزشمار در پیام شبانگاهی — زیر بلوک وقایع فردا', () => {
  const bank = { morning: HADITH_BANK[0], evening: HADITH_BANK[HADITH_BANK.length - 1] };
  const prayer = { lat: 35.6892, lon: 51.389, method: 'tehran' as const, fajrAngle: 17.7, ishaAngle: 14, maghribMinutes: 15, tz: TZ };

  test('پیام شبانگاهیِ ۱۲ دسامبر — «۴ روز مانده تا روز پژوهش» زیر وقایع فردا و پیش از اوقات شرعی', async () => {
    const msg = await buildDailyMessage({
      kind: 'evening', dateKey: '2026-12-12', tz: TZ, qamariBasis: BASIS, city: 'تهران',
      prayer, hadith: bank.evening, image: null,
    });
    expect(msg.text).toContain('⏳');
    expect(msg.text).toContain('۴ روز مانده تا روز پژوهش');
    // جای‌گذاری: پس از تاریخِ فردا و پیش از اوقات شرعی فردا
    const iDate = msg.text.indexOf('فردا:');
    const iCd = msg.text.indexOf('روز مانده تا');
    const iPrayer = msg.text.indexOf('اوقات شرعی فردا');
    expect(iDate).toBeGreaterThanOrEqual(0);
    expect(iCd).toBeGreaterThan(iDate);
    expect(iPrayer).toBeGreaterThan(iCd);
  });
  test('پیام صبحگاهی — روزشمار ندارد (فقط وقایع فردا)', async () => {
    const msg = await buildDailyMessage({
      kind: 'morning', dateKey: '2026-12-12', tz: TZ, qamariBasis: BASIS, city: 'تهران',
      prayer, hadith: bank.morning, image: null,
    });
    expect(msg.text).not.toContain('⏳');
    expect(msg.text).not.toContain('روز مانده تا');
  });
  test('بدون مناسبت در دسترس (بانک خالی) — خط روزشمار کلًا نمی‌آید', () => {
    const msg = buildEveningMessage({
      tomorrow: tripleDateOf('2026-12-13', TZ, BASIS),
      tomorrowOccasions: [],
      prayerTimes: null,
      hadith: bank.evening,
      image: null,
      city: 'تهران',
      dateKey: '2026-12-12',
      tz: TZ,
      kind: 'evening',
      qamariBasis: BASIS,
      countdown: null,
    });
    expect(msg.text).not.toContain('⏳');
    expect(msg.text).toContain('محاسبهٔ نجومی در دسترس نبود');
  });
  test('روزشمار به‌صورت اختیاری — ctx بدون countdown هم کار می‌کند (سازگاری رو به عقب)', () => {
    const msg = buildEveningMessage({
      tomorrow: tripleDateOf('2026-12-13', TZ, BASIS),
      tomorrowOccasions: [],
      prayerTimes: null,
      hadith: bank.evening,
      image: null,
      city: 'تهران',
      dateKey: '2026-12-12',
      tz: TZ,
      kind: 'evening',
      qamariBasis: BASIS,
    });
    expect(msg.text).not.toContain('⏳');
    expect(msg.text).toContain('اوقات شرعی فردا');
  });
});
