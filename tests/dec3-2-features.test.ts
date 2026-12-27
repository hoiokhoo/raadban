/**
 * خواستهٔ کاربر ۳ دسامبر ۲۰۲۶ — بستهٔ دوم (تست‌های ساختاری و خالص):
 *  ۱) توییت‌ها: «کل توییتهای افراد تاثیر گذار شامل کلمات: ایران یا جنگ یا موشک یا صلح یا تجاوز یا
 *     انهدام یا حماس یا حوثی یا حزب الله یا هرمز یا محاصره یا نفت یا بیتکوین یا هرچی بنظرت به
 *     اینها مربوطه رو هر 10 دقیقه دریافت کن و چک کن و اگر اینها داخلشون بود بلافاصله منتشر کن …
 *     دیگه توییتهای غیر مرتبط و مهم رو نمیخوام بازنشر کنی» — حذف کامل بستهٔ ۲-۳ساعتهٔ توییت.
 *  ۲) «کیفیت عکس قیمت ماشینها خیلی کمه زیادش کن» — متن درشت‌تر + کارت کوتاه‌تر.
 *  ۳) «اطلاعیه فروش خودرو نمیخوام عکس باشه همون متن باشه … لینک بخشنامه رو هم در آخر بزار».
 *  ۴) چهار بخش تحلیلی «فاقد خبر» (۰۵/۰۹/۱۳/۲۱) + بستهٔ خبری تصویری هر ۳۰ دقیقه با عکس خودِ خبر.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isTopicKeywordText, isWarNewsText, isBreakingTweetText } from '../bot/breaking';
import { intakeVerdict, filterNewsIntake } from '../bot/news-intake';
import { periodicSlotKey } from '../bot/bundle';
import { makeMarketCardSvg } from '../bot/market-card';
import { DEFAULT_SYSTEM_GEO, geoDaypartLabel } from '../bot/geo';
import { DEFAULT_SYSTEM_HOURLY } from '../bot/hourly';
import { DEFAULT_SYSTEM_DAWN } from '../bot/bot';
import { renderNewsCardPng } from '../bot/news-card';

const SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
const YML = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');
const BREAKING = readFileSync(resolve(import.meta.dir, '../bot/breaking.ts'), 'utf8');

// ---------- (۱) گیت کلیدواژهٔ موضوعی — ۱۳ واژهٔ کاربر + خویشاوندان ----------

describe('گیت کلیدواژهٔ موضوعی — ۱۳ واژهٔ کاربر (خواستهٔ ۳ دسامبر)', () => {
  test('هر ۱۳ واژهٔ نام‌بردهٔ کاربر — فارسی', () => {
    const words = ['ایران', 'جنگ', 'موشک', 'صلح', 'تجاوز', 'انهدام', 'حماس', 'حوثی', 'حزب الله', 'هرمز', 'محاصره', 'نفت', 'بیتکوین'];
    for (const w of words) {
      expect(isTopicKeywordText(`گزارش تازه درباره ${w} منتشر شد`)).toBe(true);
    }
  });

  test('خویشاوندان نزدیک — «هرچی بنظرت به اینها مربوطه»', () => {
    for (const t of [
      'آتش بس غزه امضا شد', 'رمزارزها امروز صعودی شدند', 'ارز دیجیتال رکورد زد',
      'پدافند اسرائیل موشک‌ها را رهگیری کرد', 'غزه زیر بمباران', 'صهیونیست‌ها اعلام کردند',
      'اوپک تولید نفت را کاهش داد', 'بشکه نفت گران شد', 'تهاجم نظامی جدید',
      'کریپتو سقوط کرد', 'جنگنده‌های دشمن پهپاد شلیک کردند', 'بلوکه شدن تنگه',
    ]) {
      expect(isTopicKeywordText(t)).toBe(true);
    }
  });

  test('چندزبانه — انگلیسی/عربی/عبری', () => {
    expect(isTopicKeywordText('Bitcoin hits new all-time high')).toBe(true);
    expect(isTopicKeywordText('Oil prices surge after OPEC meeting')).toBe(true);
    expect(isTopicKeywordText('Hamas and Israel reach ceasefire in Gaza')).toBe(true);
    expect(isTopicKeywordText('Houthi forces target ship near Hormuz')).toBe(true);
    expect(isTopicKeywordText('Peace talks resume in the region')).toBe(true);
    expect(isTopicKeywordText('هدنة جديدة في غزة')).toBe(true);
    expect(isTopicKeywordText('الحوثي يعلن استهداف سفينة')).toBe(true);
    expect(isTopicKeywordText('نفط الخليج يرتفع')).toBe(true);
    expect(isTopicKeywordText('החיזבאללה תקף בטילים')).toBe(true);
  });

  test('منفی‌های کاذب — واژه‌های مشابه اما بی‌ربط رد می‌شوند', () => {
    for (const t of [
      'هشدار هوای آلوده شهر — warning hardware', // war درون warning
      'جشنواره فیلم فجر با حماسه حماسی آغاز شد', // حماسه/حماسی ≠ حماس
      'السلام علیکم ورحمة الله وبرکاته', // تعارف ≠ صلح
      'ایران‌خودرو پیش‌فروش دیگو را آغاز کرد', // برند تجاری
      'تورم بازار سهام رکورد زد', // اقتصاد عمومی
      'مسابقه دوچرخه‌ای جنگل‌های شمال', // جنگل
    ]) {
      expect(isTopicKeywordText(t)).toBe(false);
    }
  });

  test('گیت موضوعی فراگیرتر از گیت‌های جنگ و فوری است (فراصفت)', () => {
    // نفت/بیتکوین/صلح/حماس فقط در گیت موضوعی‌اند؛ جنگ/ایران در همه
    expect(isTopicKeywordText('نفت گران شد') && !isWarNewsText('نفت گران شد')).toBe(true);
    expect(isTopicKeywordText('صلح نزدیک است') && !isBreakingTweetText('صلح نزدیک است')).toBe(true);
    expect(isWarNewsText('بمباران پهپادی اسرائیل')).toBe(true); // گیت شبانگاهی سر جایش (۷ دسامبر: نظامی + درگیر سه‌گانه)
    expect(isBreakingTweetText('Iran attacked')).toBe(true); // گیت فوری سر جایش
  });

  test('گیت در breaking.ts تعریف و در bot.ts مصرف می‌شود', () => {
    expect(BREAKING).toContain('export function isTopicKeywordText');
    expect(SRC).toContain('isTopicKeywordText(fa)');
    expect(SRC).toContain('isTopicKeywordText,');
  });
});

// ---------- (۲) خط لولهٔ توییت — فقط کلیدواژه‌ای، بلافاصله، بدون بسته ----------

describe('خط لولهٔ توییت — کلیدواژه‌ای بلافاصله (خواستهٔ ۳ دسامبر)', () => {
  test('توییت بدون کلیدواژه/غیرایرانی هرگز منتشر/صف نمی‌شود — فقط «دیده‌شده» علامت می‌خورد (۱۰ دسامبر: کلیدواژه + ایران‌محوری)', () => {
    expect(SRC).toContain('const kwOkTw = isTopicKeywordText(fa) || (orig ? isTopicKeywordText(orig) : false);');
    expect(SRC).toContain('const iranOkTw = isEssentialTweetText(fa) || (orig ? isEssentialTweetText(orig) : false);'); // ۱۰ دسامبر سوما: گیت ضروری (سخت‌گیرانه‌تر از ایران‌محوری)
    expect(SRC).toContain('offTopicTweets++');
    expect(SRC).toContain('هیچ صف، هیچ بسته، هیچ انتشار');
  });

  test('کارت توییت کلیدواژه‌ای همان چرخه — «بلافاصله» (≤ ۱۰ دقیقه)', () => {
    expect(SRC).toContain('kwTweets.push({ idKey, c, fa, orig }); // کارت توییت همین چرخه — «بلافاصله»');
    expect(SRC).toContain('renderTweetCardPng({ date: kwDate, items: paged[kp]!');
  });

  test('بستهٔ جداگانهٔ توییت (۲-۳ساعته) به‌کلی حذف شد', () => {
    expect(SRC).not.toContain('if (tweetSlotKey && !quietNow && tweetQueue.length > 0) {');
    expect(SRC).toContain('بستهٔ جداگانهٔ توییت حذف شد');
    expect(YML).not.toContain('TWEET_OFFSET_HOURS');
    expect(SRC).not.toContain('CFG.tweetOffsetHours');
  });

  test('همهٔ حساب‌ها هر چرخهٔ ۱۰دقیقه‌ای چک می‌شوند — «هر 10 دقیقه دریافت کن و چک کن»', () => {
    expect(YML).toContain("TWEET_ACCOUNTS_PER_CYCLE: '40'");
    expect(SRC).toContain('Math.min(60, Number(process.env.TWEET_ACCOUNTS_PER_CYCLE');
  });

  test('نگه‌داشتنیِ ساعت سکوت به صف سحرگاهی می‌رود (پشتیبان‌های شکست = پیام متنی فوری، نه صف)', () => {
    expect(SRC).toContain('await queueRegularTweet(c, fa, orig, true);');
    expect(SRC).toContain('for (const b of brBatch) await sendUrgentTweetTextNow(b.c, b.fa, b.orig);');
  });
});

// ---------- (۳) بستهٔ خبری تصویری ۳۰دقیقه‌ای با عکس خودِ خبر ----------

describe('بستهٔ خبری ۳۰دقیقه‌ای تصویری — عکس خود خبر + خلاصهٔ ۳خطی (خواستهٔ ۳ دسامبر)', () => {
  test('دورهٔ اسلات ۱۰ دقیقه — تخلیهٔ صف هر ۱۰ دقیقه (خواستهٔ ۱۰ دسامبر؛ ۳۰دقیقه‌ایِ ۳ دسامبر بازطراحی شد)', () => {
    expect(SRC).toContain('newsSlotMinutes'); // دورهٔ اسلات — زنده (بازگشت ۲۵ دسامبر)
    expect(YML).toContain("NEWS_SLOT_MINUTES: '10'"); // بازگشت ۲۵ دسامبر — حذف ۲۳ دسامبر اشتباه بود
    expect(periodicSlotKey('2026-12-03', 10, 0, 30)).toBe('2026-12-03T00:00');
    expect(periodicSlotKey('2026-12-03', 29, 0, 30)).toBe('2026-12-03T00:00');
    expect(periodicSlotKey('2026-12-03', 31, 0, 30)).toBe('2026-12-03T00:30');
    expect(periodicSlotKey('2026-12-03', 59, 0, 30)).toBe('2026-12-03T00:30');
    expect(periodicSlotKey('2026-12-03', 75, 0, 30)).toBe('2026-12-03T01:00');
    expect(periodicSlotKey('2026-12-03', 90, 0, 30)).toBe('2026-12-03T01:30');
  });

  test('مسیر عکس خودِ خبر بازگشت (۲۵ دسامبر) — «من نگفته بودم اخبار ده دقیقه ای عکسدار رو حذف کنی»', () => {
    // عکس خودِ خبر + کپشن خلاصهٔ ۳خطی — مسیر اصلی اخبار ده‌دقیقه‌ای؛ توییتهای کلیدواژه‌ای/فوری
    // و اطلاعیهٔ فروش (عکس‌دار) نیز مستقل ماندند. (۲۸ دسامبر: همان نقطه حالا ویدیوی خودِ خبر را
    // هم جدا می‌کند — const mi؛ رجوع مستقیم قبلی به imageUrl به تفکیک ویدیو/عکس بازنویسی شد.)
    expect(SRC).toContain('sendBalePhotoLadder(CFG.token, t, ph.imageUrl, cap)');
    expect(SRC).toContain('const mi = mergedItems[g.matchIdx]');
    expect(SRC).toContain('if (mi?.videoUrl)');
    expect(SRC).toContain('renderNightlyImagePng('); // انتشار تصویری یک‌صفحه‌ای ۲۲:۰۰ — هم‌زمان
  });

  test('هیچ بست خام در مسیر خبر — اسلات انتشار زنده؛ تحلیل مدل هر اسلات + کارت‌های تصویری', () => {
    const saleStart = SRC.indexOf('export async function runSaleAlerts');
    expect(SRC).toContain('const newsSlotKey = dailyCapReached'); // اسلات انتشار زنده (بازگشت ۲۵ دسامبر)
    expect(SRC).not.toContain('renderFullTextCardPages(overview'); // کارت بنفش سرریز بسته حذف ماند
    expect(SRC).not.toContain('درین صف انتشار بدون انتشار'); // درین‌صف (مصرف بی‌انتشار) حذف شد
    expect(saleStart).toBeGreaterThan(0); // اطلاعیهٔ فروش مستقل ماند
  });

  test('خبر کلیدواژه‌دارِ «ایران‌محور و مهم» از گیت اهمیت عبور می‌کند — ۳ دسامبر + اصلاح ۱۰ دسامبر (ایران‌محوری و نشانِ کم‌اهمیت)', () => {
    expect(intakeVerdict('جنگ تجاری نفت علیه ایران شدت گرفت', { threshold: 90 })).toEqual(expect.objectContaining({ ok: true }));
    expect(intakeVerdict('نمایشگاه گل و گیاه استان', { threshold: 55 }).ok).toBe(false);
    expect(intakeVerdict('جنگ تجاری نفت شدت گرفت', { threshold: 90 }).ok).toBe(false); // بی‌ایران — ۱۰ دسامبر
    const r = filterNewsIntake(
      [{ text: 'هرمز دوباره بسته شد' }, { text: 'ثبت‌نام مسابقه فرهنگی استان اصفهان' }, { text: 'بیتکوین صعود کرد' }],
      { threshold: 55, minKeep: 0 },
    );
    expect(r.kept.length).toBe(1); // فقط هرمز — بیت‌کوینِ بی‌ایران دیگر نمی‌گذرد
    expect(r.droppedLowImportance.length).toBe(1); // مسابقهٔ اصفهان = ایران‌دار اما کم‌اهمیت
    expect(r.droppedOffTopic.length).toBe(1); // بیت‌کوینِ بی‌ایران — گیت ۶ (۱۰ دسامبر)
  });

  test('پرامپت ساعتی: خلاصهٔ ۳خطی ساده، بدون بخش تحلیل', () => {
    expect(DEFAULT_SYSTEM_HOURLY).toContain('زبان ساده');
    expect(DEFAULT_SYSTEM_HOURLY).toContain('بخش تحلیل و هر متن اضافهٔ دیگر ممنوع');
    expect(DEFAULT_SYSTEM_HOURLY).not.toContain('🔍 تحلیل\n');
  });
});

// ---------- (۴) چهار بخش تحلیلی «فاقد خبر» ----------

describe('پنج بخش تحلیلی — سحرگاهی ۰۵ / صبحگاهی ۰۹ / ظهرگاهی ۱۳ / عصرگاهی ۱۷ / شامگاهی ۲۱ (۱۰ دسامبر)', () => {
  test('اسلات‌های ورک‌فلو', () => {
    expect(YML).toContain("GEO_HOURS: 'none'"); // ۲۳ دسامبر — جمع‌آوری هرچرخه‌ای به آرشیو
    expect(YML).not.toContain("DAWN_SUMMARY_HHMM: '"); // خلاصهٔ سحرگاهی با بستهٔ خبری حذف شد (۲۳ دسامبر)
    expect(YML).toContain("NIGHTLY_HOURS: '22:00'"); // جمع‌بندی شبانهٔ یک‌صفحه‌ای تصویری
  });

  test('برچسب پنج‌گانه', () => {
    expect(geoDaypartLabel('2026-12-03T05:00')).toBe('سحرگاهی');
    expect(geoDaypartLabel('2026-12-03T09:00')).toBe('صبحگاهی');
    expect(geoDaypartLabel('2026-12-03T13:00')).toBe('ظهرگاهی');
    expect(geoDaypartLabel('2026-12-03T17:00')).toBe('عصرگاهی');
    expect(geoDaypartLabel('2026-12-03T21:00')).toBe('شامگاهی');
  });

  test('پرامپت‌های تحلیلی «فاقد خبر» — فقط تحلیل بی‌طرفانه به زبان ساده', () => {
    for (const p of [DEFAULT_SYSTEM_GEO, DEFAULT_SYSTEM_DAWN]) {
      expect(p).toContain('فقط تحلیل');
      expect(p).toContain('هیچ فهرست رویداد');
      expect(p).toContain('زبان ساده');
      expect(p).toContain('بی‌طرفی مطلق');
      expect(p).not.toContain('🗂 رویدادهای کلیدی');
      expect(p).not.toContain('📌 رویدادهای کلیدی شب');
    }
  });
});

// ---------- (۵) کیفیت کارت قیمت خودرو ----------

describe('کیفیت کارت قیمت خودرو — متن درشت‌تر (خواستهٔ ۳ دسامبر: «زیادش کن»)', () => {
  test('چیدمان بدون هم‌پوشانی — ممیزی ۵ دسامبر: هر سلول فقط در بودجهٔ ستونش (فونت‌های همپوشان‌ساز ۲۸ حذف شدند)', () => {
    const svg = makeMarketCardSvg({
      date: { weekdayFa: 'دوشنبه', shamsi: '۱۴۰۵/۰۹/۱۲', miladi: '2026-12-03' } as never,
      slotLabel: 'گزارش روزانه (ساعت ۱۵)',
      quotes: Array.from({ length: 8 }, (_, i) => ({
        key: `car:m${i}`, title: `خودروی ${i}`, value: 1e9, unit: 'toman', srcLabel: 'باما', emoji: '🚗',
        changePct: i, factoryToman: i % 2 ? 8e8 : undefined,
      })),
    });
    // ممیزی ۵ دسامبر — فونت ۲۸ در ستون‌های ۱۵۰-۱۸۷px فیزیکاً نمی‌گنجید (نام ۱۳نویسه‌ای = ۲۷۲px!)
    // و متن‌ها روی هم چاپ می‌شدند. چیدمان دوخطیِ بودجه‌محور: ۲۲ نام/بازار، ۱۸ درصد، ۱۹ کارخانه، ۱۵ اختلاف
    expect(svg).toContain('font-size="22"'); // نام (دوخطی) + ارزش بازار
    expect(svg).toContain('font-size="18"'); // درصد ۲۴ساعته (خط دوم بازار)
    expect(svg).toContain('font-size="19"'); // قیمت کارخانه
    expect(svg).toContain('font-size="15"'); // خط اختلاف
    expect(svg).toContain('font-size="24"'); // سرستون‌ها
    // فونت ۲۸ فقط در خط تاریخ سربرگ مانده — در ردیف‌های جدول دیگر نیست (هم‌پوشانی‌ساز بود)
    expect(svg).not.toContain('font-size="23"');
    expect(svg).not.toContain('font-size="21"');
  });
});

// ---------- (۶) اطلاعیهٔ فروش — کارت تصویری + بخشنامه (بازگشت ۱۰ دسامبر) ----------

describe('اطلاعیهٔ فروش خودرو — کارت تصویری اول + پشتیبان متنی (خواستهٔ ۱۰ دسامبر: «از حالت عکس در اومدن! درستشون کن»)', () => {
  test('کارت بنفش «متن کامل» اول + لینک‌ها در کپشن + پشتیبان متنی کامل', () => {
    const start = SRC.indexOf('export async function runSaleAlerts');
    const end = SRC.indexOf('// ---------- پیام‌های روزانه', start);
    const block = SRC.slice(start, end);
    // کارت تصویری بازگشت — خواستهٔ ۱۰ دسامبر (فرمان متن‌سادگیِ ۳ دسامبر لغو شد)
    expect(block).toContain('renderFullTextCardPages');
    expect(block).toContain("title: 'اطلاعیه فروش خودرو'");
    expect(block).toContain('sendBalePhotoBytes(CFG.token, t, salePages.pages[pi]!.png');
    // لینک‌های قابل‌کلیک در کپشن عکس — سامانهٔ فروش + بخشنامه (خواستهٔ ۳ دسامبر حفظ شد)
    expect(block).toContain('لینک فروش/ثبت‌نام: ${portal.url}');
    expect(block).toContain('📎 بخشنامه: https://t.me/${p.dataPost}');
    // پشتیبان متنی کامل — شکست رندر/ارسال هیچ اطلاعیه‌ای را گم نمی‌کند
    expect(block).toContain('if (!saleCardOk) {');
    expect(block).toContain('sendBaleMessage(CFG.token, t, msg)');
  });

  test('سه خط زیر متن + بخشنامه در آخر — «هر سه رو بزار … لینک بخشنامه رو هم در آخر بزار»', () => {
    const start = SRC.indexOf('export async function runSaleAlerts');
    const end = SRC.indexOf('// ---------- پیام‌های روزانه', start);
    const block = SRC.slice(start, end);
    expect(block).toContain('const linkLine = portal');
    expect(block).toContain('لینک خرید/ثبت‌نام');
    expect(block).toContain('قیمت فروش کارخانه');
    expect(block).toContain('قیمت بازار آزاد');
    expect(block).toContain('const bulletinLine = `📎 بخشنامه: https://t.me/${esc(p.dataPost)}`');
    const msgAt = block.indexOf('const msg = [');
    const msgEnd = block.indexOf('].join(', msgAt);
    const msgBody = block.slice(msgAt, msgEnd);
    // در «آرایهٔ پیام»: متن ← لینک/کارخانه/بازار (زیر متن) ← بخشنامه (در آخر)
    expect(msgBody.indexOf('linkLine,')).toBeGreaterThan(msgBody.indexOf('esc(clean.slice'));
    expect(msgBody.indexOf('factoryLine,')).toBeGreaterThan(msgBody.indexOf('esc(clean.slice'));
    expect(msgBody.indexOf('marketLine,')).toBeGreaterThan(msgBody.indexOf('esc(clean.slice'));
    expect(msgBody.indexOf('bulletinLine,')).toBeGreaterThan(msgBody.indexOf('linkLine,'));
    expect(msgBody.indexOf('bulletinLine,')).toBeGreaterThan(msgBody.indexOf('marketLine,'));
  });
});

// ---------- (۷) پشتیبان صادقانه — کارت خبر واقعی رندر می‌شود ----------

describe('پشتیبان تصویری — کارت خبر سرمه‌ای همچنان رندر می‌شود', () => {
  test('کارت خبر با خلاصهٔ ۳خطی رندر واقعی', async () => {
    const card = await renderNewsCardPng({
      date: { weekdayFa: 'چهارشنبه', shamsi: '۱۴۰۵/۰۹/۱۲', miladi: '2026-12-03' } as never,
      items: [
        { text: 'موشک‌های جدید در رزمایش امروزی از پایگاهی در جنوب کشور رونمایی شدند.', tick: true, source: 'ایسنا' },
        { text: 'بیتکوین با عبور از مرز تازه به بالاترین قیمت تاریخ خود رسید.', tick: false, source: 'کریپتونیوز' },
      ],
    });
    expect(card).not.toBeNull();
    expect(card!.width).toBeGreaterThanOrEqual(1080); // ۳× = ۳۲۴۰
    expect(card!.png.length).toBeGreaterThan(10_000);
  });
});
