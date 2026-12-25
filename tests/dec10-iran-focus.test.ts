/**
 * خواستهٔ کاربر — ۱۰ دسامبر ۲۰۲۶ (پرامپت کامل: docs/dec10-iran-focus-prompt.md):
 * «میخوام کلیه ی اخبار رو یه فیلتر اضافه کنی که اگر مرتبط با ایران و عوامل نیابتی ایران مثه
 *  حوثی ها و حزب الله و حشد الشعبی و سپاه و ... نیست اخبار منتشر نشن» + «اخبارهای غیر مهم
 *  خصوصا ورزشی» + «هر 10 دقیقه اخبار داخل صف منتشر بشن» + «کلا پنج تحلیل».
 *
 * پوشش: گیت ۵ (ورزش‌زدایی) + گیت ۶ (ایران‌محوری؛ معافیت شبانگاهی) + اصلاح سپر کلیدواژه
 * (خبر کم‌اهمیتِ کلیدواژه‌دار دیگر نجات نمی‌یابد) + لیبل پنج‌گانهٔ تحلیلی + اسلات ۱۰دقیقه‌ای.
 */
import { describe, expect, test } from 'bun:test';
import { isIranFocusText, isSportsOnlyText } from '../bot/iran-focus';
import { intakeVerdict, filterNewsIntake } from '../bot/news-intake';
import { geoDaypartLabel } from '../bot/geo';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// ---------- گیت ۶ — ایران‌محوری (۱۰ دسامبر) ----------

describe('گیت ایران‌محوری — فقط ایران و محور مقاومت می‌گذرد', () => {
  test('ایران و نهادهای ایران: عبور', () => {
    expect(isIranFocusText('تحریم‌های جدید آمریکا علیه بانک مرکزی ایران اعمال شد')).toBe(true);
    expect(isIranFocusText('سپاه پاسداران رزمایش پدافندی برگزار کرد')).toBe(true);
    expect(isIranFocusText('بورس تهران امروز رشد داشت و دلار به ۹۰ هزار تومان رسید')).toBe(true);
    expect(isIranFocusText('زلزله ۵٫۱ ریشتری اصفهان')).toBe(true);
    expect(isIranFocusText('مذاکرات برجام در وین ادامه یافت')).toBe(true);
    expect(isIranFocusText('تنگه هرمز و رزمایش نیروی دریایی ارتش')).toBe(true);
  });

  test('عوامل نیابتی ایران (محور مقاومت): عبور', () => {
    expect(isIranFocusText('حوثی‌ها نفتکش را در دریای سرخ هدف قرار دادند')).toBe(true);
    expect(isIranFocusText('حزب‌الله لبنان به مواضع ارتش اسرائیل شلیک کرد')).toBe(true);
    expect(isIranFocusText('حشد الشعبی عراق رزمایش برگزار کرد')).toBe(true);
    expect(isIranFocusText('حماس درباره آتش‌بس غزه بیانیه داد')).toBe(true);
    expect(isIranFocusText('گردان‌های القدس در سوریه فعال است')).toBe(true);
    expect(isIranFocusText('مدافعان حرم فاطمیون در سوریه')).toBe(true);
  });

  test('معادل‌های خارجی: عبور (توییت‌های لاتین/عربی/عبری)', () => {
    expect(isIranFocusText('IRGC launches new missile drill near Strait of Hormuz')).toBe(true);
    expect(isIranFocusText('Houthis attack container ship in Red Sea')).toBe(true);
    expect(isIranFocusText('Hezbollah responds to Israeli strikes')).toBe(true);
    expect(isIranFocusText('طهران تشهد برفضای الغربیة')).toBe(true); // عربی
    expect(isIranFocusText('איראן הציגה טיל חדש')).toBe(true); // عبری
  });

  test('بی‌ربط به ایران: رد — کلیدواژه‌های عمومی دیگر کافی نیستند (۱۰ دسامبر)', () => {
    expect(isIranFocusText('جنگ اوکراین و روسیه شدت گرفت و موشک‌ها به کییف رسید')).toBe(false);
    expect(isIranFocusText('قیمت نفت برنت به ۷۰ دلار رسید و اوپک افزایش داد')).toBe(false);
    expect(isIranFocusText('بیت‌کوین از مرز ۱۰۰ هزار دلار عبور کرد')).toBe(false);
    expect(isIranFocusText('صبحانهٔ ترامپ با سرمربی تیم فوتبال')).toBe(false);
    expect(isIranFocusText('انتخابات پارلمانی فرانسه برگزار شد')).toBe(false);
    expect(isIranFocusText('Earthquake magnitude 6.2 strikes Tokyo')).toBe(false);
    expect(isIranFocusText('Real Madrid wins the Champions League')).toBe(false);
  });
});

// ---------- گیت ۵ — ورزش‌زدایی (حتی ایرانی) ----------

describe('گیت ورزش — ورزشِ صرف هرگز، رویداد سنگین می‌ماند', () => {
  test('ورزش ایرانی و خارجی: رد', () => {
    expect(isSportsOnlyText('پرسپولیس در نیمهٔ دوم گل زد و قهرمان لیگ برتر شد')).toBe(true);
    expect(isSportsOnlyText('استقلال در دربی تهران به پیروزی رسید')).toBe(true);
    expect(isSportsOnlyText('تراکتور با برد سپاهان صدرنشین شد')).toBe(true);
    expect(isSportsOnlyText('فوتبال: تیم ملی ایران به جام جهانی رسید')).toBe(true); // ورزش = غیرمهم، حتی ملی
    expect(isSportsOnlyText('Chelsea wins Premier League match')).toBe(true);
  });

  test('واژه‌های مبهم تیمی بدون بافت ورزشی: ورزش نیست (فولاد/تراکتور صنعتی)', () => {
    expect(isSportsOnlyText('فولاد مبارکه اصفهان تولید فولاد را افزایش داد')).toBe(false);
    expect(isSportsOnlyText('تراکتور کشاورزی جدید وارد بازار شد')).toBe(false);
  });

  test('رویداد سنگین در ورزشگاه: خبر است، ورزشِ صرف نیست', () => {
    expect(isSportsOnlyText('انفجار در ورزشگاه رخ داد؛ تلفات گزارش شده است')).toBe(false);
    expect(isSportsOnlyText('زلزله هنگام مسابقه ورزشگاه را تخلیه کرد')).toBe(false);
    expect(isSportsOnlyText('اعتراض هواداران در ورزشگاه به خاکریز ختم شد')).toBe(false);
  });
});

// ---------- حکم یکپارچهٔ ورودی — گیت‌های ۵ و ۶ + معافیت شبانگاهی ----------

describe('intakeVerdict — گیت‌های سخت ایران‌محوری در هر حالتی', () => {
  test('ورزش حتی با اهمیت بالا رد می‌شود', () => {
    const v = intakeVerdict('پرسپولیس قهرمان جام حذفی فوتبال ایران شد');
    expect(v.ok).toBe(false);
    expect(v.reason?.startsWith('ورزشی')).toBe(true);
  });

  test('خبر بی‌ربط جهانی (جنگ اوکراین) رد می‌شود — بیرون و داخل پنجرهٔ شب', () => {
    expect(intakeVerdict('موشک‌های روسیه به اوکراین اصابت کرد').ok).toBe(false);
    // داخل پنجرهٔ شب با معافیت — جنگ اوکراین هنوز رد است (درگیرِ ایران/آمریکا/اسرائیل ندارد)
    expect(intakeVerdict('موشک‌های روسیه به اوکراین اصابت کرد', { iranFocus: 'exempt-war-night' }).ok).toBe(false);
  });

  test('زلزلهٔ خارج از ایران: روز رد — شب (معافیت شبانگاهی) رهگذر', () => {
    const z = 'زمین‌لرزه ۶٫۸ ریشتری توکیو ۲۰۰ مجروح بر جای گذاشت';
    expect(intakeVerdict(z).ok).toBe(false); // بیرون پنجرهٔ ۰۰-۰۶ — گیت ایران می‌گیردش
    expect(intakeVerdict(z, { iranFocus: 'exempt-war-night' }).ok).toBe(true); // ۷ دسامبر — داخل پنجره
  });

  test('هرمز و زدوخورد موشکی ایران↔اسرائیل: همیشه رهگذر', () => {
    expect(intakeVerdict('درگیری فعلی تنگه هرمز تشدید شد').ok).toBe(true);
    expect(intakeVerdict('پدافند ایران موشک‌های اسرائیل را رهگیری کرد').ok).toBe(true);
  });

  test('iranFocus=false گیت را خاموش می‌کند (ابزار/تست)', () => {
    expect(intakeVerdict('موشک‌باران شهرهای اوکراین ادامه یافت و خسارات گسترده گزارش شد', { iranFocus: false }).ok).toBe(true); // جنگ ≥۹۵ — فقط گیت ایران است که خاموش می‌شود (متنِ پیشینِ «بورس نیویورک» اکنون با سقف تک‌مفهومیِ سست ۱۵ دسامبر زیر آستانه می‌رود)
  });

  test('سپر کلیدواژه دیگر خبر کم‌اهمیتِ کلیدواژه‌دار را نجات نمی‌دهد (۱۰ دسامبر)', () => {
    // «ایران» دارد (کلیدواژه) اما نشان کم‌اهمیت دارد — سقف ۵۰ — نباید منتشر شود
    const v = intakeVerdict('آغاز ثبت‌نام اعتکاف در شهرستان قم اعلام شد');
    expect(v.ok).toBe(false);
    expect(v.reason?.startsWith('کم‌اهمیت')).toBe(true);
  });

  test('خبر مهم کلیدواژه‌دار همچنان رهگذر است', () => {
    expect(intakeVerdict('حمله موشکی آمریکا به تأسیسات هسته‌ای ایران در کارگاه‌های پدافندی و انهدام گسترده رخ داد').ok).toBe(true);
  });
});

describe('filterNewsIntake — سطل‌های جدید ورزش/غیرمرتبط', () => {
  test('دسته‌بندی ردها با دلیل شفاف', () => {
    const items = [
      { text: 'پرسپولیس قهرمان لیگ برتر شد' },
      { text: 'جنگ اوکراین تشدید شد' },
      { text: 'سپاه پاسداران رزمایش موشکی برگزار کرد' },
      { text: 'ثبت‌نام اعتکاف در قم آغاز شد' },
    ].map((x) => ({ ...x, id: x.text }));
    const r = filterNewsIntake(items, { threshold: 55, minKeep: 0 });
    expect(r.droppedSports.length).toBe(1);
    expect(r.droppedOffTopic.length).toBe(1);
    expect(r.droppedLowImportance.length).toBe(1);
    expect(r.kept.length).toBe(1);
    expect(r.kept[0]?.text).toContain('سپاه');
  });
});

// ---------- لیبل پنج‌گانهٔ تحلیلی (۱۰ دسامبر) ----------

describe('geoDaypartLabel — پنج بخش: سحرگاهی/صبحگاهی/ظهرگاهی/عصرگاهی/شامگاهی', () => {
  test('اسلات‌های قطعی پنج‌گانه', () => {
    expect(geoDaypartLabel('2026-12-10T05:00')).toBe('سحرگاهی');
    expect(geoDaypartLabel('2026-12-10T09:00')).toBe('صبحگاهی');
    expect(geoDaypartLabel('2026-12-10T13:00')).toBe('ظهرگاهی');
    expect(geoDaypartLabel('2026-12-10T17:00')).toBe('عصرگاهی');
    expect(geoDaypartLabel('2026-12-10T21:00')).toBe('شامگاهی');
  });
  test('ساعت‌های میانی به نزدیک‌ترین بخش', () => {
    expect(geoDaypartLabel('2026-12-10T16:00')).toBe('عصرگاهی');
    expect(geoDaypartLabel('2026-12-10T18:59')).toBe('عصرگاهی');
    expect(geoDaypartLabel('2026-12-10T19:00')).toBe('شامگاهی');
    expect(geoDaypartLabel('2026-12-10T22:30')).toBe('شامگاهی');
    expect(geoDaypartLabel('2026-12-10T03:00')).toBe('شامگاهی'); // بامدادِ پیش از سحر = ادامهٔ شب (هم‌منطق کد اصلی)
  });
});

// ---------- اسلات ۱۰دقیقه‌ای و پنج اسلات تحلیل — پیکربندی ورک‌فلو ----------

describe('پیکربندی ورک‌فلو — تخلیهٔ ۱۰دقیقه‌ای + پنج تحلیل + گیت ایران', () => {
  const wf = readFileSync(resolve(__dirname, '../.github/workflows/bale-bot.yml'), 'utf-8');
  test('اخبار ده‌دقیقه‌ای بازگشت (۲۵ دسامبر) — NEWS_SLOT_MINUTES=10؛ جمع‌بندی ۲۲:۰۰ هم‌زمان', () => {
    expect(wf).toContain("NEWS_SLOT_MINUTES: '10'"); // «من نگفته بودم اخبار ده دقیقه ای عکسدار رو حذف کنی!!!!»
    expect(wf).toContain("NIGHTLY_HOURS: '22:00'"); // «بجاش ساعت ده هر شب … در قالب یه عکس»
  });
  test('GEO_HOURS خاموش — جمع‌آوری هرچرخه‌ای کانال‌های چپ و راست جایگزین اسلات تحلیل ژئو (۲۳ دسامبر)', () => {
    expect(wf).toContain("GEO_HOURS: 'none'");
  });
  test('پرامپت ۱۰ دسامبر در مخزن مستند است', () => {
    expect(readFileSync(resolve(__dirname, '../docs/dec10-iran-focus-prompt.md'), 'utf-8')).toContain('گیت ایران‌محوری');
  });
});
