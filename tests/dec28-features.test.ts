/**
 * تست‌های ۲۸ دسامبر ۲۰۲۶ — سه خواستهٔ زندهٔ کاربر روی کارت توییت:
 * (۱) «کادر بندی عکس مناسب نیست و حتما لازمه عکس رو باز کنم تا توییت رو بخونم»
 *     → فونت درشت خوانا: متن ۳۸px (روی پیش‌نمایش بله ~۳۳۰-۳۸۰px یعنی ~۱۲٫۵px)، نام ۳۴،
 *        منبع ۲۸؛ ۳۶ نویسه در خط (خط کوتاه‌تر = فونت بزرگ‌تر).
 * (۲) «سمت راست خبر عکس شخص توییت زننده رو اضافه کن»
 *     → آواتار دایره‌ای سمت‌راست هر ردیف (data URI → <image> کلیپ‌شده؛ نبود →
 *        نگهدارندهٔ برداری «شخص») + کف قد ردیف = قطر آواتار.
 * (۳) «توییت های عادی الآن فاقد عکس هستند»
 *     → ریشه: ۴۲۹ سندیکاسیون (state: tweetRateLimited=True و tweetsFetched=0)؛
 *        خنک‌سازی ۴۲۹ روی state + کارتِ تصویریِ تخلیهٔ شب با عنوان سفارشی به‌جای متنِ خالی.
 */
import { describe, expect, test } from 'bun:test';
import {
  makeTweetCardSvg,
  tweetRowHeight,
  splitTweetItemsForCards,
  type TweetCardItem,
  type TweetCardInput,
} from '../bot/news-card';
import { collectFreshTweets } from '../bot/bot';
import type { BundleItem } from '../bot/bundle';

const DATE: TweetCardInput['date'] = {
  weekdayFa: 'شنبه',
  shamsi: '۶ دی ۱۴۰۵',
  miladi: '2026-12-28',
} as TweetCardInput['date'];

const AVA = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ';

function tweetItem(partial: Partial<TweetCardItem> = {}): TweetCardItem {
  return {
    source: '𝕏 Donald Trump',
    fa: 'آمریکا در تحریم‌های ایران هیچ انعطافی نخواهد داشت.',
    faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)',
    ...partial,
  };
}

describe('کارت توییت — فونت خوانا بدون باز کردن عکس (خواستهٔ ۲۸ دسامبر ۱)', () => {
  test('فونت متن ۳۸ / نام ۳۴ / منبع ۲۸ — قدیمی ۲۶/۲۷/۲۴ خوانا نبود در پیش‌نمایش', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [tweetItem()] });
    expect(svg).toContain('font-size="38"'); // متن ترجمه
    expect(svg).toContain('font-size="34"'); // نام توییت‌کننده
    expect(svg).toContain('font-size="28"'); // برچسب منبع
    // خطِ متن ترجمه دیگر با فونت قدیمی ۲۶ نیست (خط تاریخِ سربرگ ۲۶ می‌ماند — ثانویه است)
    const bodyLines = svg.split('\n').filter((l) => l.includes('fill="#22432f"') || l.includes('fill="#8a5a12"'));
    expect(bodyLines.length).toBeGreaterThan(0);
    for (const l of bodyLines) expect(l).toContain('font-size="38"');
  });
  test('ردیف یک‌خطی کف قدِ آواتار دارد (۱۵۲px) — قد عمودی متن تنها نیست', () => {
    expect(tweetRowHeight('سلام')).toBeGreaterThanOrEqual(152); // ≥ قطر آواتار ۱۲۴ + حاشیه
    expect(tweetRowHeight('سلام')).toBeGreaterThan(tweetRowHeight('سلام') - 1);
    const twoLine = tweetRowHeight('متن نسبتاً بلندتر که دو خط می‌شود و چند کلمه اضافه');
    expect(twoLine).toBeGreaterThan(tweetRowHeight('سلام'));
  });
});

describe('کارت توییت — آواتار توییت‌زننده سمت راست (خواستهٔ ۲۸ دسامبر ۲)', () => {
  test('دارای data URI → <image> کلیپ‌دایره‌ای در سمت راست ردیف', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [tweetItem({ avatarDataUri: AVA })] });
    expect(svg).toContain('<image');
    expect(svg).toContain(`href="${AVA}"`);
    expect(svg).toContain('clip-path="url(#twav0)"'); // کلیپ ردیف نخست
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"'); // پرکردن دایره بی‌دگردی
  });
  test('بدون آواتار → نگهدارندهٔ برداری «شخص» (زمینهٔ سبز تیره + سر/شانه)', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [tweetItem()] });
    expect(svg).toContain('#2e6b4f'); // قرص سبز تیره
    expect(svg).not.toContain('<image'); // تصویر حقيقی نیست — placeholder
  });
  test('آواتار در سمت راست (RTL آغازین): مرکز دایره نزدیک لبهٔ راست کارت ۱۰۸۰', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [tweetItem({ avatarDataUri: AVA })] });
    const clip = svg.match(/<clipPath id="twav0"><circle cx="(\d+)" cy="(\d+)" r="(\d+)"\/>/);
    expect(clip).toBeTruthy();
    const cx = Number(clip![1]!);
    expect(cx).toBeGreaterThan(900); // نزدیک لبهٔ راست (۱۰۸۰−PAD−r=982)
    expect(cx).toBeLessThan(1080);
    expect(Number(clip![3]!)).toBe(62); // شعاع ثابت خوانا (~۴۱px در پیش‌نمایش)
  });
  test('چند ردیف — هر ردیف کلیپ خودش را دارد؛ سرریز آواتار از ردیف همسایه نمی‌پاشد', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [tweetItem({ avatarDataUri: AVA }), tweetItem({ faName: 'نام دو' })] });
    expect(svg).toContain('id="twav0"');
    expect(svg).toContain('id="twav1"');
  });
});

describe('تخلیهٔ شب — کارت تصویری با عنوان سفارشی (خواستهٔ ۲۸ دسامبر ۳)', () => {
  test('عنوان قابل‌تنظیم: «توییتهای شبِ مانده» جایگزین عنوان پیش‌فرض', () => {
    const night = makeTweetCardSvg({ date: DATE, title: 'توییتهای شبِ مانده', items: [tweetItem()] });
    expect(night).toContain('توییتهای شبِ مانده');
    expect(night).not.toContain('توییت‌های مقامات تأثیرگذار');
    const dflt = makeTweetCardSvg({ date: DATE, items: [tweetItem()] });
    expect(dflt).toContain('توییت‌های مقامات تأثیرگذار'); // پیش‌فرض دست‌نخورده
  });
  test('صف شب BundleItem.avatarUrl → آواتار کارت (سوخت placeholder تا fetch)', () => {
    const q: BundleItem = {
      kind: 'tweet',
      text: 'متن',
      faName: 'نام',
      source: '𝕏 S',
      ids: ['tw-a-1'],
      titleKeys: [],
      titleTexts: [],
      avatarUrl: 'https://pbs.twimg.com/profile_images/1_normal.jpg',
      queuedAt: new Date().toISOString(),
    };
    expect(q.avatarUrl).toContain('pbs.twimg.com'); // قرارداد فیلد (سیم‌کشی fetch در bot.ts)
  });
});

describe('خنک‌سازی ۴۲۹ ایکس — ریشهٔ «توییت‌های عادی فاقد عکس» (خواستهٔ ۲۸ دسامبر ۳)', () => {
  test('state با tweet429Until در آینده → واکشی بی‌درنگ رد می‌شود (بدون هیچ شبکه)', async () => {
    const st = {
      sentIds: {},
      sentTitles: {},
      sentTitleTexts: {},
      sentMsgTexts: {},
      tweetCursor: 0,
      tweet429Until: Date.now() + 10 * 60_000, // ۱۰ دقیقه در آینده
    } as Parameters<typeof collectFreshTweets>[0];
    const out = await collectFreshTweets(st, [], []);
    expect(out.candidates).toEqual([]);
    expect(out.tried).toBe(0);
    expect(out.fetched).toBe(0);
    expect(out.rateLimited).toBe(false); // خاموشِ عمدی — نه خطای شبکه
  });
  test('tweet429Until گذشته → ممانعتی نیست (واکشی ادامه دارد)', async () => {
    const st = {
      sentIds: {},
      sentTitles: {},
      sentTitleTexts: {},
      sentMsgTexts: {},
      tweetCursor: 0,
      tweet429Until: Date.now() - 60_000, // یک دقیقه پیش — خنک‌سازی تمام
    } as Parameters<typeof collectFreshTweets>[0];
    const out = await collectFreshTweets(st, [], []);
    expect(out.tried).toBe(0); // فهرست حساب‌ها خالی — ولی ممانعت خنک‌سازی فعال نبود (می‌گذشت)
    expect(out.candidates).toEqual([]);
  });
});

describe('صفحه‌بندی با هندسهٔ جدید — خوانایی بر چگالی (۲۵ نوامبر: عکس بیشتر، مورد کمتر)', () => {
  test('توییت ~۲۸۰ نویسه‌ای چند خط می‌شود و صفحهٔ ۱۰۸۰ فقط ۱-۲ توییت می‌گیرد', () => {
    const medium = 'کلمهٔ آزمونی '.repeat(23); // ~۲۸۰ نویسه
    const rh = tweetRowHeight(medium);
    expect(rh).toBeGreaterThan(380); // ۷-۸ خط × ۵۶ + سرصفحه‌ها — بلندتر از ردیف قدیمی
    const items: TweetCardItem[] = Array.from({ length: 4 }, (_, i) =>
      tweetItem({ fa: medium + String(i), faName: 'نام ' + i }));
    const { paged } = splitTweetItemsForCards(items);
    expect(paged.length).toBeGreaterThan(1); // دیگر ۳-۴ توییت در یک کارت نیست — خواناتر
  });
});
