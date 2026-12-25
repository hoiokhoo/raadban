/**
 * خواستهٔ کاربر ۱۱ دسامبر ۲۰۲۶ — پیگیری بستهٔ چهارم پس از گزارش زنده:
 *  ۱) «الآن همچنان اخبار داخلی مثه این: <b>خبرگزاری جمهوری اسلامی (ایرنا)</b> … با منبع
 *     منتشر میشن» → تشخیص منبع داخلی باید در برابر بازنویسی مدل مقاوم باشد (ی/ک عربی،
 *     پرانتز بدون فاصله، نیم‌فاصله) — تطبیق نرم + نرمال‌سازی نویسه.
 *  ۲) «توییتها فاقد عکس شخص توییت زننده است» → استخراج آواتار از تایم‌لاین سیندیکیشن
 *     (آزمون زندهٔ جدا در sandbox؛ اینجا قرارداد «نرمال → ۴۰۰×۴۰۰»).
 *  ۳) «این خبر تکراری ارسال شده — آذربایجان‌غربی با سرمای کم‌سابقه…» → دیدور دوگرامی
 *     نمونهٔ واقعی کاربر: عین متن / خلاصهٔ بازنویسی‌شدهٔ مدل / تغییر چند واژه = تکراری؛
 *     خبر متفاوتِ هم‌استانی = تکراری نیست.
 *  ۴) «تحلیلهای جامع اینفوگرافیک نشدن!» → وصل بودن هر دو مسیر تحلیل (سحرگاهی + ژئو) به
 *     رندر کارت (ادعای سطح کد — رندر واقعی در preview/CI).
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDomesticSourceName, extractAvatarUrl } from '../bot/bot';
import { nearDuplicateFa } from '../bot/hourly';

const BOT_SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');

// ---------- ۱ — تشخیص منبع داخلی مقاوم به بازنویسی ----------

describe('۱۱ دسامبر — منبع داخلی حتی با نویسه/چیدمان متفاوت حذف نقل می‌شود', () => {
  test('نام دقیق sources.json — «خبرگزاری جمهوری اسلامی (ایرنا)» داخلی است', () => {
    expect(isDomesticSourceName('خبرگزاری جمهوری اسلامی (ایرنا)')).toBe(true);
  });

  test('پرانتز بدون فاصله — «خبرگزاری جمهوری اسلامی(ایرنا)» هم داخلی است', () => {
    expect(isDomesticSourceName('خبرگزاری جمهوری اسلامی(ایرنا)')).toBe(true);
  });

  test('نویسهٔ عربی (ي) به‌جای فارسی (ی) — مدل رایج‌ترین بازنویسی', () => {
    expect(isDomesticSourceName('خبرگزاري جمهوري اسلامي (ايرنا)')).toBe(true);
  });

  test('نیم‌فاصله‌ها و فاصله‌های اضافی هم مقاوم‌اند', () => {
    expect(isDomesticSourceName('  ایرنا  ')).toBe(true);
    expect(isDomesticSourceName('خبرگزاری   مهر')).toBe(true);
  });

  test('رسانهٔ فارسی‌زبانِ خارجی داخلی شمرده نمی‌شود (وارونگی قبلی ۱۱ دسامبر)', () => {
    expect(isDomesticSourceName('بی‌بی‌سی فارسی')).toBe(false);
    expect(isDomesticSourceName('TRT فارسی')).toBe(false);
    expect(isDomesticSourceName('خبرگزاری فرانسه (AFP)')).toBe(false);
    expect(isDomesticSourceName('خبرگزاری آناتولی (ترکیه)')).toBe(false);
    expect(isDomesticSourceName('رویترز')).toBe(false);
  });

  test('پیشوند «به نقل از» مدل هم منبع داخلی را نمی‌پوشاند (واژه‌ای، نه زیررشته‌ای)', () => {
    // «فارسی» شامل «فارس» نیست به‌عنوان واژه — مرز واژه‌ای یونیکد
    expect(isDomesticSourceName('سرویس فارسی الجزیره')).toBe(false);
  });
});

// ---------- ۲ — قرارداد آواتار توییت‌زننده ----------

describe('۱۱ دسامبر — آواتار توییت‌زننده (عکس شخص) — قرارداد استخراج', () => {
  test('_normal → _400x400 — نسخهٔ باکیفیت برای کارت', () => {
    const url = extractAvatarUrl('{"profile_image_url":"https://pbs.twimg.com/profile_images/123/abc_normal.jpg"}');
    expect(url).toContain('_400x400.jpg');
  });

  test('_bigger هم به ۴۰۰ می‌رسد؛ دنبالهٔ آشغال چسبیده پاک می‌شود', () => {
    const url = extractAvatarUrl('<img src="https://pbs.twimg.com/profile_images/99/xYz_bigger.jpeg")');
    expect(url).toContain('_400x400.jpeg');
    expect(url).not.toContain(')');
  });

  test('بدون آواتار → undefined صادقانه (کارت آژیر جایگزین می‌گذارد)', () => {
    expect(extractAvatarUrl('')).toBeUndefined();
    expect(extractAvatarUrl('هیچ نشانی اینجا نیست')).toBeUndefined();
  });
});

// ---------- ۳ — دیدور نمونهٔ واقعی کاربر (سرمای آذربایجان‌غربی) ----------

describe('۱۱ دسامبر — خبر تکراری آذربایجان‌غربی با بازنویسی هم حذف می‌شود', () => {
  const orig = 'آذربایجان‌غربی با سرماي کم‌سابقه روبروست و دمای تمام ایستگاه‌های هواشناسی استان به زیر صفر رسیده؛ مسئولان بر ضرورت تبعیض مثبت در تامین انرژی تأکید کردند.';

  test('عین متن = تکراری', () => {
    expect(nearDuplicateFa(orig, orig)).toBe(true);
  });

  test('خلاصهٔ سه‌خطیِ بازنویسی‌شدهٔ مدل از همان رویداد = تکراری (سیگنال ثبتِ خلاصه)', () => {
    const summary = 'آذربایجان‌غربی گرفتار سرمای کم‌سابقه است؛ دمای همه ایستگاه‌های هواشناسی استان زیر صفر رفته است. مقام‌های استان بر ضرورت تبعیض مثبت در تامین انرژی تأکید کرده‌اند.';
    expect(nearDuplicateFa(orig, summary)).toBe(true);
  });

  test('تغییر چند واژه (بازنویسی منبع) = تکراری', () => {
    const variant = 'آذربایجان غربی با سرمای بی‌سابقه مواجه است و دمای همه ایستگاه‌های هواشناسی استان به زیر صفر رسیده؛ مسئولان بر لزوم تبعیض مثبت در تأمین انرژی تأکید کردند.';
    expect(nearDuplicateFa(orig, variant)).toBe(true);
  });

  test('خبر متفاوتِ هم‌استان (قزوین/برق) = تکراری نیست — حذف نادرست ممنوع', () => {
    const other = 'مدیریت بحران قزوین به مراکز پرمصرف انرژی، بانک‌ها و واحدهای تجاری هشدار داد که در صورت تداوم تخلف از دستورالعمل‌های مدیریت مصرف، انشعاب برق اجرا خواهد شد.';
    expect(nearDuplicateFa(orig, other)).toBe(false);
  });
});

// ---------- ۴ — اینفوگرافیک تحلیل‌ها: وصل بودن هر دو مسیر ----------
// (۱۲ دسامبر — مسیر ژئو به اینفوگرافیکِ داده‌محورِ جدید سپرده شد؛ سحرگاهی همان کارت متنی است)

describe('۱۱ دسامبر — تحلیل‌ها در قالب تصویری — ادعای سطح کد', () => {
  test('مسیر سحرگاهی حذف شد (۲۳ دسامبر) — با بستهٔ خبری؛ انتشار تحلیلی تصویری = جمع‌بندی ۲۲:۰۰', () => {
    expect(BOT_SRC).not.toContain('const dawnCards = await renderAnalysisCardPages'); // خلاصهٔ سحرگاهی حذف
    expect(BOT_SRC).toContain('const aiImg = await generateAiInfographic(prompt, CFG.geminiKeys, CFG.openrouterKey)'); // ۱۳ دسامبر — تصویر مولد از متن تحلیل
    expect(BOT_SRC).not.toContain('const infoPages = await renderInfographicPages'); // اینفوگرافیک نموداری خودِ برنامه حذف شد
    expect(BOT_SRC).toContain('maybePublishCycleInfographic'); // چرخه‌های تجمیعی — هفتگی/ماهانه/فصلی/سالانه
  });

  test('ضدتکرار روزانهٔ جمع‌بندی ۲۲:۰۰ — آرشیو روز مصرف می‌شود؛ خبر فردا دوباره نمی‌آید (۲۳ دسامبر)', () => {
    // بستهٔ خبری حذف شد؛ ضدتکرارِ سامانه = مصرف روزانهٔ آرشیو (state.dailyPool = []) در
    // runNightlyAnalysis — خبر امروز فردا ۲۲:۰۰ دوباره پیکره نمی‌شود؛ حافظه شبانه جای متن خام را می‌گیرد
    expect(BOT_SRC).toContain('state.dailyPool = [];');
    expect(BOT_SRC).toContain('if (deliveredIdx.has(g.matchIdx) && g.text) markMsg(g.text)'); // بازگشت ۲۵ دسامبر — علامت خلاصهٔ دیده‌شده
  });
});
