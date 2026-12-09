/**
 * ممیزی ۴ دسامبر ۲۰۲۶ — دو رفع بحرانی از تحلیل جامع «از سیر تا پیاز»:
 *
 * ۱) budgetQueueForBundle.maxDrain — سقف تخلیهٔ هر اسلات = ظرفیت واقعی پیکره (۷۲):
 *    شواهد زندهٔ تولید: صفِ بستهٔ خبری روی سقف سخت ۶۰۰ گیر کرده بود (aiFailed —
 *    «تخلیهٔ کامل» سپر انباشت، ۶۰۰ مورد را به یک اسلات می‌داد در حالی که پیکرهٔ تحلیل
 *    فقط ۷۲ مورد می‌خواند؛ اسلات علامت نمی‌خورد، صف هرگز تخلیه نمی‌شد و سرریز با splice
 *    بی‌صدا حذف می‌شد).
 * ۲) offTopicTweetWithoutTranslation — گیت کلیدواژه «پیش از» ترجمهٔ توییت‌ها:
 *    پیش از این «اول ترجمه، بعد گیت» بود؛ اکثریت پست‌های ۳۹ حساب غیرمرتبط‌اند و هر
 *    چرخه (~۱۴۴ بار در روز) فراخوان ترجمهٔ زنجیرهٔ مدل را پیش از دورانداختن می‌خوردند.
 *    خط‌های ناشناخته (سیریلیک/اوکراینی/…) همچنان ترجمه و سپس داوری می‌شوند.
 */
import { describe, expect, test } from 'bun:test';
import { budgetQueueForBundle } from '../bot/bundle';
import { HOURLY_CORPUS_MAX_ITEMS, buildHourlyCorpus } from '../bot/hourly';
import { offTopicTweetWithoutTranslation } from '../bot/bot';

const isPriority = (t: string) => /جنگ|ایران/.test(t);
const item = (n: number, text?: string) => ({ text: text || `خبر شماره ${n} عادی`, ids: [`i${n}`] });

describe('maxDrain — سقف تخلیهٔ هر اسلات (رفع بن‌بست تولید ۴ دسامبر)', () => {
  test('سقف ظرفیت پیکره صادر شده و با پیش‌فرض buildHourlyCorpus یکی است (۷۲)', () => {
    expect(HOURLY_CORPUS_MAX_ITEMS).toBe(72);
    // پیش‌فرض تابع همان ثابت است — سقف تخلیه و ظرفیت پیکره هرگز از هم جدا نمی‌افتند
    const many = Array.from({ length: 200 }, (_, i) => mkMerged(i + 1));
    expect(buildHourlyCorpus(many).split('\n').length).toBe(HOURLY_CORPUS_MAX_ITEMS);
  });

  test('سپر انباشت (صف ≥ ۴۰۰) بدون maxDrain — رفتار قدیم: تخلیهٔ کامل', () => {
    const q = Array.from({ length: 405 }, (_, i) => item(i + 1));
    const b = budgetQueueForBundle(q, { maxItems: 16, isPriority, backlogFlush: 400 });
    expect(b.send.length).toBe(405);
    expect(b.deferred.length).toBe(0);
  });

  test('سپر انباشت با maxDrain=۷۲ — هر اسلات ≤ ۷۲ مورد و مازاد به اسلات بعد (نه حذف)', () => {
    const q = Array.from({ length: 600 }, (_, i) => item(i + 1));
    const b = budgetQueueForBundle(q, { maxItems: 16, isPriority, backlogFlush: 400, maxDrain: HOURLY_CORPUS_MAX_ITEMS });
    expect(b.send.length).toBe(72);
    expect(b.deferred.length).toBe(528);
    // هیچ چیزی گم نمی‌شود — send + deferred = کل صف
    expect(b.send.length + b.deferred.length).toBe(600);
  });

  test('سپر انباشت: اولویت‌دار (جنگ/ایران) جلو می‌پرند — حتی وسط صفِ انباشته', () => {
    const q = [
      item(1), item(2), item(3, 'بازتاب جنگ اوکراین در بازار'), // اولویت‌دار در سوم صف
      ...Array.from({ length: 500 }, (_, i) => item(i + 4)),
    ];
    const b = budgetQueueForBundle(q, { maxItems: 16, isPriority, backlogFlush: 400, maxDrain: 72 });
    expect(b.send.length).toBe(72);
    // خبر جنگی (تنها اولویت‌دار) داخل send است — نه در deferred
    expect(b.send.some((s) => s.text.includes('جنگ'))).toBe(true);
    expect(b.deferred.some((s) => s.text.includes('جنگ'))).toBe(false);
  });

  test('حالت عادی (صف < ۴۰۰) بدون انباشت — سقف ۱۶ و اولویت دست‌نخورده', () => {
    const q = Array.from({ length: 50 }, (_, i) => item(i + 1));
    q[49] = { text: 'حمله موشکی به ایران', ids: ['w'] };
    const b = budgetQueueForBundle(q, { maxItems: 16, isPriority, backlogFlush: 400, maxDrain: 72 });
    expect(b.send.length).toBe(16);
    expect(b.send[0]!.text).toBe('حمله موشکی به ایران'); // اولویت جلو پرید
    expect(b.deferred.length).toBe(34);
    expect(b.send.length + b.deferred.length).toBe(50);
  });

  test('طوفان اولویت (> maxDrain مورد جنگی) — مازاد به تعویق اسلات بعد، نه حذف', () => {
    const q = Array.from({ length: 100 }, (_, i) => item(i + 1, `حمله موشکی شماره ${i + 1} به ایران`));
    const b = budgetQueueForBundle(q, { maxItems: 16, isPriority, backlogFlush: 400, maxDrain: 72 });
    expect(b.send.length).toBe(72);
    expect(b.deferred.length).toBe(28);
    expect(b.send.length + b.deferred.length).toBe(100);
  });

  test('صف کوچک (≤ سقف) — همه می‌روند، maxDrain بی‌اثر', () => {
    const q = Array.from({ length: 10 }, (_, i) => item(i + 1));
    const b = budgetQueueForBundle(q, { maxItems: 16, isPriority, backlogFlush: 400, maxDrain: 72 });
    expect(b.send.length).toBe(10);
    expect(b.deferred.length).toBe(0);
  });
});

describe('offTopicTweetWithoutTranslation — گیت کلیدواژه پیش از ترجمهٔ توییت', () => {
  test('توییت انگلیسی بدون کلیدواژه → قطعاً غیرمرتبط، بدون ترجمه', () => {
    expect(offTopicTweetWithoutTranslation('Great game last night, what a match!')).toBe(true);
  });

  test('توییت انگلیسی با کلیدواژهٔ «ایران‌محور» → ترجمه لازم؛ کلیدواژهٔ بی‌ربط (۱۰ دسامبر) → بدون ترجمه رد', () => {
    expect(offTopicTweetWithoutTranslation('New sanctions on Iran announced today')).toBe(false);
    // گیت ایران‌محوری (۱۰ دسامبر): نفت/بیت‌کوینِ بدون ربط به ایران دیگر «خبر» نیست — بدون هزینهٔ ترجمه رد
    expect(offTopicTweetWithoutTranslation('Oil prices surge after OPEC meeting')).toBe(true);
    expect(offTopicTweetWithoutTranslation('Bitcoin hits new all-time high')).toBe(true);
    expect(offTopicTweetWithoutTranslation('Ceasefire talks over Gaza continue')).toBe(false); // غزه = محور مقاومت
    expect(offTopicTweetWithoutTranslation('Iran oil exports hit new low')).toBe(false); // ایران + نفت
  });

  test('توییت فارسی بدون کلیدواژه → قطعاً غیرمرتبط (خط فارسی پوشش‌داده‌شده)', () => {
    expect(offTopicTweetWithoutTranslation('امشب مسابقهٔ فوتزال هفت‌نفره برگزار می‌شود')).toBe(true);
  });

  test('توییت فارسی با کلیدواژه — ایران‌محور → انتشار (false)؛ بی‌ربط → رد (true) — ۱۰ دسامبر', () => {
    expect(offTopicTweetWithoutTranslation('وزیر نفت دربارهٔ صادرات نفت ایران سخن گفت')).toBe(false);
    expect(offTopicTweetWithoutTranslation('وزیر نفت دربارهٔ صادرات نفت سخن گفت')).toBe(true); // بدون ایران
  });

  test('توییت عربی/عبری — خط پوشش‌داده‌شده: حکم قطعی روی خام', () => {
    expect(offTopicTweetWithoutTranslation('مباريات ودية بين الفريقين مساء اليوم')).toBe(true); // عربی بی‌کلیدواژه
    expect(offTopicTweetWithoutTranslation('صاروخ يستهدف إيران')).toBe(false); // عربی کلیدواژه‌دار
    expect(offTopicTweetWithoutTranslation('חג שמח לכולם')).toBe(true); // عبری بی‌کلیدواژه
    expect(offTopicTweetWithoutTranslation('טיל שוגר לעבר איראן')).toBe(false); // عبری کلیدواژه‌دار
  });

  test('خط ناشناخته (سیریلیک/اوکراینی) بدون کلیدواژهٔ لاتین → ترجمه و سپس داوری (مسیر قدیم)', () => {
    expect(offTopicTweetWithoutTranslation('Сьогодні відбувся футбольний матч у Києві')).toBe(false);
    expect(offTopicTweetWithoutTranslation('Вибухи у Києві — детально')).toBe(false); // حتی نظامی — ترجمه داوری می‌کند
  });

  test('خط ناشناخته با واژهٔ لاتینِ کلیدواژه‌دار → گیت خام می‌گیردش', () => {
    expect(offTopicTweetWithoutTranslation('Санкції проти Iran — заява')).toBe(false); // Iran لاتین
  });

  test('متن اصلی (orig) کلیدواژه‌دار → انتشار حتی اگر متن اصلی‌ِ جایگزین نداشته باشد', () => {
    expect(offTopicTweetWithoutTranslation('x', 'Statement on the Iran deal')).toBe(false);
    expect(offTopicTweetWithoutTranslation('بررسی وضعیت بازار امروز')).toBe(true);
  });

  test('متن خالی → false (داوری به مسیر بعدی سپرده می‌شود)', () => {
    expect(offTopicTweetWithoutTranslation('')).toBe(false);
    expect(offTopicTweetWithoutTranslation('   ')).toBe(false);
  });

  test('کلیدواژه‌های برندِ استثنا (ایران‌خودرو/جنگل/حماسه) کلیدواژه حساب نمی‌شوند', () => {
    expect(offTopicTweetWithoutTranslation('تخفیف ویژه ایران‌خودرو در نمایشگاه')).toBe(true);
    expect(offTopicTweetWithoutTranslation('سفر به جنگل‌های شمال — گزارش تصویری')).toBe(true);
  });
});

/** سازندهٔ MergedItem برای تست پیش‌فرض پیکره */
function mkMerged(n: number) {
  return {
    id: `m${n}`,
    text: `متن رویداد ${n}`,
    sources: [`منبع ${n}`],
    ids: [`i${n}`],
    titleKeys: [],
    titleTexts: [],
    verified: false,
  } as never;
}
