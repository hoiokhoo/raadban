/**
 * ۲۷ دسامبر ۲۰۲۶ — بازطراحی کارت توییت عادی (اسکرین‌شات کاربر از بله):
 * «با اینکه جای خالی زیادی داره اما کادر بندی عکس مناسب نیست و حتما لازمه عکس رو
 *  باز کنم تا توییت رو بخونم؛ در ضمن توییت‌های عادی الآن فاقد عکس هستند؛ به اینها هم
 *  سمت راست خبر عکس شخص توییت‌زننده رو اضافه کن».
 *
 * سه خواسته و سه سنجه:
 *  ۱) فونت درشت — متن توییت font-size=۴۲ (نه ۲۶ قدیمی) → «بدون باز کردن» خواناست؛
 *  ۲) آواتار توییت‌زننده در سمت راست هر ردیف — <image> clipPath دایره‌ای وقتی data URI
 *     هست؛ نبود → نگهدارندهٔ برداری «حرف اول نام» (هیچ ردیف بدون آواتار نمی‌ماند)؛
 *  ۳) جای خالی کف ۶۴۰ با فونت درشت‌تر پر می‌شود (tweetCardLayout) — نه نوار خالی.
 */
import { describe, expect, test } from 'bun:test';
import {
  makeTweetCardSvg,
  tweetCardLayout,
  tweetRowHeight,
  splitTweetItemsForCards,
  type TweetCardItem,
} from '../bot/news-card';
import type { TripleDate } from '../bot/calendar';

const DATE: TripleDate = { weekdayFa: 'جمعه', shamsi: '۶ دی ۱۴۰۵', miladi: '2026-12-27' } as never;

const item = (fa: string, extra: Partial<TweetCardItem> = {}): TweetCardItem => ({
  source: '𝕏 Test',
  fa,
  faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)',
  verified: false,
  ...extra,
});

const dimsOf = (svg: string): { w: number; h: number } => {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 0, h: 0 };
};

describe('۲۷ دسامبر — کارت توییت: فونت درشت + آواتار راست', () => {
  test('فونت متن ۴۲ — توییت بدون باز کردن عکس خوانا می‌شود', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [item('این متن توییت است که در پیش‌نمایش باید بدون باز کردن خوانا باشد.')] });
    expect(svg).toContain('font-size="42"');
    expect(svg).not.toMatch(/fill="#22432f"[^>]*font-size="26"/); // فونت ریز قدیمی حذف
  });

  test('آواتار توییت‌زننده سمت راست ردیف — عکس clipPath دایره', () => {
    const png1px =
      'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmgAA//Z';
    const svg = makeTweetCardSvg({ date: DATE, items: [item('توییت آزمونی', { avatarDataUri: png1px })] });
    expect(svg).toContain('clip-path="url(#avt0)"'); // عکس داخل دایره clip می‌شود
    expect(svg).toContain('xmlns:xlink'); // سازگاری librsvg با href قدیمی
    // آواتار در سمت راست کارت: مرکز دایره در نیمهٔ راست عرض (x > 1080/2)
    const m = svg.match(/<clipPath id="avt0"><circle cx="(\d+)"/);
    expect(m).toBeTruthy();
    expect(Number(m![1])).toBeGreaterThan(540);
  });

  test('نبود آواتار → نگهدارندهٔ حرف اول نام — ردیف هرگز بدون آواتار نمی‌ماند', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [item('توییت آزمونی')] });
    expect(svg).toContain('#2e7d4f'); // دایرهٔ سبز نگهدارنده
    expect(svg).toContain('د'); // حرف اول «دونالد»
  });

  test('جای خالی کف ۶۴۰ با فونت درشت‌تر پر می‌شود — نه نوار خالی (tweetCardLayout)', () => {
    // یک توییت کوتاه: قد طبیعی ~۶۲۰ < کف ۶۴۰ → مقیاس فونت > ۱ تا کف پُر شود
    const short = [item('توییت کوتاه')];
    const lay = tweetCardLayout(short);
    expect(lay.H).toBe(640); // کف ۱۴ دسامبر دست‌نخورده
    expect(lay.scale).toBeGreaterThan(1); // جای خالی → فونتِ درشت‌تر
    const svg = makeTweetCardSvg({ date: DATE, items: short });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 640 }); // قد همان سیاست پیشین
    const fs = svg.match(/<text[^>]*font-size="(\d+)"[^>]*fill="#22432f"/);
    expect(Number(fs![1])).toBeGreaterThan(42); // متنِ کوتاه درشت‌تر از پایه هم می‌شود
  });

  test('محتوای بلند — مقیاس ۱× و قد تابع محتوا (سیاست ۱۴ دسامبر بی‌تغییر)', () => {
    const long = 'متن توییت آزمونی نسبتاً بلند که چند خط می‌شود و در کارت باید کامل بیاید. '.repeat(8);
    const lay = tweetCardLayout([item(long)]);
    expect(lay.scale).toBe(1); // جا برای درشت‌شدن نیست
    expect(lay.H).toBeGreaterThan(640); // قد طبیعیِ تابع محتوا
  });

  test('صفحه‌بندی با ردیف‌های درشت — چند کارت، هیچ توییتی گم نمی‌شود', () => {
    const items = Array.from({ length: 6 }, (_, i) => item(`توییت آزمونی شمارهٔ ${i} با متن کامل و نسبتاً بلند برای چیدمان دوخطی.`));
    const { paged, overflow } = splitTweetItemsForCards(items);
    expect(paged.length).toBeGreaterThan(1);
    expect(overflow.length).toBe(0);
    for (const p of paged) expect(p.length).toBeGreaterThan(0);
  });

  test('tweetRowHeight ردیف آواتار-دار را حساب می‌کند — سربرگ ردیف ۱۴۶ + خط ۶۲', () => {
    const one = tweetRowHeight('سلام');
    const two = tweetRowHeight('متن دو خطی آزمونی که با سی و هشت نویسه در دو خط می‌شود کامل');
    expect(one).toBe(146 + 62 + 54); // ۱ خط: سربرگ آواتار + یک خط + بالشتک
    expect(two).toBeGreaterThan(one);
  });
});
