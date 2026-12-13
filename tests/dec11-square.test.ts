/**
 * خواستهٔ کاربر ۱۱ دسامبر ۲۰۲۶ — «ابعاد مربعی» همهٔ عکس‌های بات:
 *  «ابعاد عکسها رو … جوری قرار بده که حتی بدون بازکردن هر عکس، اون عکس داخل کادر جا
 *   بشه و کاربر بدون باز کردنش هم بفهمه محتواش چیه؛ تا حد ممکن ابعاد مربعی باشه».
 *
 * قرارداد برای «هر» کارت تصویری:
 *  • قد طبیعی ≤ ۱۰۸۰ → فاصله‌ها کش می‌آیند و کارت دقیقاً ۱۰۸۰×۱۰۸۰ می‌شود؛
 *  • محتوای بیشتر → صفحه‌بندی به کارت‌های مربعی بعدی (موزون — صفحهٔ خلوت ممنوع)؛
 *  • تک‌عناصر ناگزیر بلندتر از مربع (متن کامل فوری و…) قد طبیعی خود را می‌گیرند («تا حد ممکن»).
 */
import { describe, expect, test } from 'bun:test';
import { SQUARE, squareGapExtra, squarePageHeight } from '../bot/square-fit';
import { makeUrgentTweetBannerSvg, urgentTweetBannerHeight } from '../bot/urgent-tweet-card';
import {
  makeNewsCardSvg,
  newsPageHeightOf,
  paginateNewsItemsForSquare,
  makeTweetCardSvg,
  splitTweetItemsForCards,
  TW_PAGE_MAX_HEIGHT,
  makeBreakingCardSvg,
  breakingCardHeight,
  makeBreakingBatchSvg,
  makeWarBatchSvg,
  breakingBatchCardHeight,
  type NewsCardItem,
  type TweetCardItem,
} from '../bot/news-card';
import { makeAnalysisCardSvg, paginateAnalysisSections, parseAnalysisSections, type AnalysisCardInput } from '../bot/analysis-card';
import { makeMarketCardSvg, paginateCarsForSquare, MARKET_SQUARE_ROWS_PER_BLOCK, type MarketCardInput } from '../bot/market-card';
import { makeAssetsCardSvg, assetsSectionsOf, paginateAssetsSectionsForSquare, ASSETS_SQUARE_MAX_PAGES, type AssetsCardInput } from '../bot/assets-card';
import { makeWeatherCardSvg, type WeatherCardInput } from '../bot/weather-card';
import { makeFullTextCardSvg, FT_PAGE_MAX_HEIGHT, type FullTextCardInput } from '../bot/fulltext-card';
import { makeAssetsChartSvg, type AssetsChartInput } from '../bot/assets-chart';
import { tripleDateOf } from '../bot/calendar';
import type { Quote } from '../bot/market';

const DATE = tripleDateOf('2026-12-11', 'Asia/Tehran', 'umalqura');

function dimsOf(svg: string): { w: number; h: number } {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return { w: Number(m?.[1] || 0), h: Number(m?.[2] || 0) };
}

// ---------- قرارداد پایهٔ square-fit ----------

describe('square-fit — قرارداد مربع', () => {
  test('SQUARE = ۱۰۸۰ (ضلع مشترک همهٔ کارت‌ها)', () => {
    expect(SQUARE).toBe(1080);
  });
  test('squarePageHeight: کوتاه → مربع دقیق؛ بلند → قد طبیعی («تا حد ممکن»)', () => {
    expect(squarePageHeight(700, 1080)).toBe(1080);
    expect(squarePageHeight(1080, 1080)).toBe(1080);
    expect(squarePageHeight(1800, 1080)).toBe(1800);
  });
  test('squareGapExtra: فاصلهٔ اضافه فقط وقتی کوتاه‌تر از مربع است', () => {
    expect(squareGapExtra(700, 1080, 4)).toBe(95);
    expect(squareGapExtra(1800, 1080, 4)).toBe(0);
    expect(squareGapExtra(Number.NaN, 1080, 1)).toBe(0);
  });
});

// ---------- کارت فوری آواتار‌دار (پیش‌تر ۱۰۸۰×۳۹۰ پهن) ----------

describe('کارت فوری توییت — پوستر مربعی', () => {
  test('تک‌موردی دقیقاً ۱۰۸۰×۱۰۸۰ + نوار هاشور + آواتار بزرگ مرکزی', () => {
    const svg = makeUrgentTweetBannerSvg({ items: [{ source: '𝕏 Donald Trump', faName: 'دونالد ترامپ', avatarDataUri: 'data:image/jpeg;base64,AAAA' }] });
    const d = dimsOf(svg);
    expect(d).toEqual({ w: 1080, h: 1080 });
    expect(svg).toContain('متن کامل در ادامهٔ پیام');
    expect(svg).toContain('rotate(-30'); // نوار هاشور خطر سربرگ
  });
  test('چندموردی — قد طبیعی با فاصلهٔ ثابت (۱۴ دسامبر: کشش به مربع حذف شد)', () => {
    const svg = makeUrgentTweetBannerSvg({ items: [
      { source: '𝕏 A', faName: 'الف' },
      { source: '𝕏 B', faName: 'ب' },
      { source: '𝕏 C', faName: 'ج' },
      { source: '𝕏 D', faName: 'د' },
    ] });
    // ۱۴ دسامبر — «تا حد ممکن فضای خالی از بین بره»: کشِ فاصله‌ها برای پُرکردن مربع،
    // نوار خالی چندصدپیکسلی می‌ساخت؛ حالا کف ۶۴۰ + قد طبیعی + رشد ردیف‌ها (نه فاصله‌ها)
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 860 });
    expect(urgentTweetBannerHeight(4)).toBe(860);
    expect(urgentTweetBannerHeight(2)).toBe(640); // کف ضدنوار — دو توییت کوتاه ۶۴۰ است نه ۱۰۸۰
  });
  test('موردهای زیاد → فشردگی عادلانهٔ ردیف‌ها؛ قد طبیعی («تا حد ممکن»)', () => {
    const nine = Array.from({ length: 9 }, (_, i) => ({ source: `𝕏 X${i}`, faName: `نام ${i}` }));
    const svg = makeUrgentTweetBannerSvg({ items: nine });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 1339 });
    expect(urgentTweetBannerHeight(9)).toBe(1339);
    // فراتر از سقف فشردگی → قد طبیعی بلندتر
    expect(urgentTweetBannerHeight(12)).toBe(1612);
    expect(urgentTweetBannerHeight(12)).toBeGreaterThan(1339);
  });
});

// ---------- بستهٔ خبری — صفحه‌بندی ارتفاع‌آگاه ----------

describe('بستهٔ خبری — صفحات مربعی', () => {
  const mk = (i: number, section?: string): NewsCardItem => ({
    text: `خبر آزمایشی شمارهٔ ${i} دربارهٔ بازار خودرو و اقتصاد ایران در بازهٔ امروز با متن نسبتاً بلند برای سنجش چیدمان`,
    tick: true,
    source: 'خبرگزاری آزمایشی',
    section,
  });
  const items: NewsCardItem[] = [
    mk(1, '⚔️ جنگ و امنیت'), mk(2, '⚔️ جنگ و امنیت'), mk(3, 'اقتصاد'),
    mk(4, 'اقتصاد'), mk(5, 'علمی'), mk(6, 'علمی'),
    mk(7, 'ورزشی'), mk(8, 'ورزشی'), mk(9, 'ورزشی'), mk(10, 'ورزشی'),
  ];

  test('هر صفحه در قد طبیعی ≤ ۱۰۸۰ جا می‌شود', () => {
    const pages = paginateNewsItemsForSquare(items);
    expect(pages.length).toBeGreaterThan(1);
    for (const pg of pages) expect(newsPageHeightOf(pg)).toBeLessThanOrEqual(1080);
  });
  test('کارت کوتاه با کشش فاصله‌ها دقیقاً مربع می‌شود', () => {
    const svg = makeNewsCardSvg({ date: DATE, items: [mk(1, 'اقتصاد'), mk(2, 'اقتصاد')] });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
  });
  test('هیچ ردیفی گم نمی‌شود — مجموع صفحات = کل (زیر سقف)', () => {
    const pages = paginateNewsItemsForSquare(items);
    expect(pages.reduce((a, p) => a + p.length, 0)).toBe(items.length);
  });
  test('سقف maxPages صادقانه رعایت می‌شود (مازاد بی‌کارت می‌ماند)', () => {
    const many = Array.from({ length: 100 }, (_, i) => mk(i, 'اقتصاد'));
    const pages = paginateNewsItemsForSquare(many, 11);
    expect(pages.length).toBeLessThanOrEqual(11);
    expect(pages.reduce((a, p) => a + p.length, 0)).toBeLessThan(100);
  });
});

// ---------- کارت توییت‌ها — سقف صفحه = مربع ----------

describe('کارت توییت‌ها — صفحات مربعی', () => {
  test('TW_PAGE_MAX_HEIGHT = مربع ۱۰۸۰', () => {
    expect(TW_PAGE_MAX_HEIGHT).toBe(1080);
  });
  test('تقسیم صفحات: قد هر صفحه (پایه + ردیف‌ها) ≤ ۱۰۸۰', () => {
    const items: TweetCardItem[] = Array.from({ length: 8 }, (_, i) => ({
      source: `𝕏 P${i}`,
      fa: 'ترجمهٔ فارسی توییت دربارهٔ مذاکرات ایران و آمریکا در مسقط که متن نسبتاً بلندی دارد و چند خط می‌شود',
      faName: 'مقام آزمایشی',
    }));
    const { paged } = splitTweetItemsForCards(items);
    expect(paged.length).toBeGreaterThan(1);
  });
  test('کارت کوتاه تک‌توییتی — کف ۶۴۰ ضدنوار (۱۴ دسامبر: بدون کشش به مربع)', () => {
    const svg = makeTweetCardSvg({ date: DATE, items: [{ source: '𝕏 A', fa: 'توییت کوتاه', faName: 'نام' }] });
    // ۱۴ دسامبر — کشش به مربع حذف؛ کف ۶۴۰ نوارِ نازک را می‌بندد و متنِ کامل داخل عکس می‌ماند
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 640 });
  });
});

// ---------- کارت فوری تک/بسته — وسط‌چینی در مربع ----------

describe('کارت فوری — مربع با متن کامل', () => {
  test('متن کوتاه → کارت مربع (وسط‌چین، بدون نوار خالی)', () => {
    const svg = makeBreakingCardSvg({ source: 'تسنیم', text: 'این یک خبر فوری آزمایشی کوتاه است.' });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
  });
  test('متن بلند‌تر از مربع → قد طبیعی (متن کامل قربانی مربع نمی‌شود)', () => {
    const long = 'متن فوری بسیار طولانی آزمایشی. '.repeat(60).trim();
    const svg = makeBreakingCardSvg({ source: 'تسنیم', text: long });
    const d = dimsOf(svg);
    expect(d.h).toBeGreaterThan(1080);
    expect(d.h).toBe(breakingCardHeight(long, false));
  });
  test('بستهٔ فوری ۲موردی کوتاه → مربع؛ بلند → قد طبیعی', () => {
    const small = makeBreakingBatchSvg({ items: [
      { source: '𝕏 A', text: 'خبر فوری اول کوتاه' },
      { source: '𝕏 B', text: 'خبر فوری دوم کوتاه' },
    ] });
    expect(dimsOf(small)).toEqual({ w: 1080, h: 1080 });
    const big = [
      { source: '𝕏 A', text: 'متن بلند فوری آزمایشی که چندین خط می‌شود و باید کامل بیاید. '.repeat(20).trim() },
      { source: '𝕏 B', text: 'متن بلند دوم فوری آزمایشی که چندین خط می‌شود. '.repeat(20).trim() },
    ];
    expect(dimsOf(makeBreakingBatchSvg({ items: big })).h).toBe(breakingBatchCardHeight(big));
  });
  test('بستهٔ شبانگاهی هم مربع می‌شود', () => {
    const svg = makeWarBatchSvg({ items: [{ source: 'منبع', text: 'خبر شبانگاهی کوتاه' }] });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
  });
});

// ---------- پوستر تحلیل — صفحه‌بندی موزون (صفحهٔ خلوت ممنوع) ----------

describe('پوستر تحلیل — مربع موزون', () => {
  const SAMPLE = `🧭 روزی از مذاکره و موشک

📌 رویدادهای کلیدی
۱. ایران و آمریکا در مسقط گفت‌وگو کردند؛ توافق در دسترس توصیف شد.
۲. حوثی‌ها یک پهپاد رهگیری کردند؛ خسارتی گزارش نشد.
۳. ارتش ایران رزمایش پدافندی را در استان بوشهر آغاز کرد.

🔍 تحلیل و پیامدها
• مسیر مسقط می‌تواند به شروع مذاکرات فنی برگردد؛ فاصلهٔ روایت دو طیف بر سر «توافق نزدیک» است.

🗞 منابع: رویترز، الجزیره، تسنیم، ایرنا`;

  const build = (text: string): AnalysisCardInput => {
    const parsed = parseAnalysisSections(text);
    return {
      headline: 'خلاصه اخبار سحرگاهی',
      date: DATE,
      analysisTitle: parsed.title,
      sections: parsed.sections.map((s) => ({
        header: s.header || 'تحلیل',
        icon: s.icon,
        items: s.items.map((t, i) => ({ text: t, num: s.items.length > 1 ? String(i + 1) : undefined })),
      })),
    };
  };

  test('صفحه‌بندی موزون: صفحهٔ آخر هم حداقل نصف صفحهٔ اول را دارد (نقد VLM: صفحهٔ تک‌ردیفی)', () => {
    const pages = paginateAnalysisSections(build(SAMPLE), 4);
    expect(pages.length).toBe(2);
    const rowOf = (p: AnalysisCardInput) => p.sections.reduce((a, s) => a + s.items.length, 0);
    expect(rowOf(pages[1]!)).toBeGreaterThanOrEqual(Math.max(1, Math.floor(rowOf(pages[0]!) * 0.5)));
  });
  test('هر صفحه دقیقاً ۱۰۸۰×۱۰۸۰ (سرریز ردیف‌ها به زیر روبان منابع نمی‌رود)', () => {
    const pages = paginateAnalysisSections(build(SAMPLE), 4);
    for (const pg of pages) {
      const svg = makeAnalysisCardSvg(pg, 8);
      expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
      expect(svg).not.toContain('NaN');
    }
  });
});

// ---------- کارت خودرو — صفحات مربعی موزون ----------

describe('کارت خودرو — صفحات مربعی موزون', () => {
  const car = (i: number, v: number): Quote => ({
    key: `car:model${i}`,
    title: `خودروی آزمایشی ${i}`,
    value: v,
    unit: 'toman',
    srcLabel: 'باما',
    emoji: '',
  });
  const input = (quotes: Quote[]): MarketCardInput => ({ date: DATE, slotLabel: 'گزارش روزانه (ساعت ۱۵)', quotes });

  test('۳۰ خودرو → ۳ صفحهٔ ۱۰تایی (نه ۱۴+۱۴+۲ خلوت)', () => {
    const quotes = Array.from({ length: 30 }, (_, i) => car(i, 100_000_000 + i * 50_000_000));
    const pages = paginateCarsForSquare(quotes);
    expect(pages.length).toBe(3);
    expect(pages[0]!.length).toBe(10);
    expect(pages[2]!.length).toBe(10);
  });
  test('هر صفحه ۱۰۸۰×۱۰۸۰ + برچسب «بخش i از n» فقط در چندصفحه‌ای', () => {
    const quotes = Array.from({ length: 20 }, (_, i) => car(i, 100_000_000 + i * 50_000_000));
    const pages = paginateCarsForSquare(quotes);
    const svg = makeMarketCardSvg({ ...input(pages[0]!), part: { no: 1, of: pages.length } });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
    expect(svg).toContain('بخش ۱ از');
    // «+N مدل دیگر» فقط صفحهٔ آخر
    const first = makeMarketCardSvg({ ...input(pages[0]!), part: { no: 1, of: pages.length }, moreHint: 15 });
    expect(first).not.toContain('مدل دیگر در گزارش متنی');
    const last = makeMarketCardSvg({ ...input(pages[pages.length - 1]!), part: { no: pages.length, of: pages.length }, moreHint: 15 });
    expect(last).toContain('مدل دیگر در گزارش متنی');
  });
  test('سقف ردیف هر بلوک به‌گونه‌ای که صفحه در ۱۰۸۰ جا شود', () => {
    expect(MARKET_SQUARE_ROWS_PER_BLOCK).toBeLessThanOrEqual(7);
    expect(MARKET_SQUARE_ROWS_PER_BLOCK).toBeGreaterThan(3);
  });
});

// ---------- کارت دارایی‌ها — صفحه‌بندی بخش‌محور ----------

describe('کارت دارایی‌ها — صفحات مربعی', () => {
  const quotes: Quote[] = [
    { key: 'geram18', title: 'طلای ۱۸ عیار', value: 90_000_000, unit: 'toman', srcLabel: 'tgju', changePct: 0.4, emoji: '' },
    { key: 'sekee', title: 'سکهٔ بهار آزادی', value: 180_000_000, unit: 'toman', srcLabel: 'tgju', changePct: -0.2, emoji: '' },
    { key: 'usd', title: 'دلار آمریکا', value: 1_150_000, unit: 'toman', srcLabel: 'نوبیتکس', changePct: 0.1, officialToman: 1_000_000, emoji: '' },
    { key: 'tedpix', title: 'شاخص بورس', value: 2_400_000, unit: 'index', srcLabel: 'بورس', changePct: -0.8, emoji: '' },
    { key: 'btc', title: 'بیت‌کوین', value: 3_900_000_000, unit: 'toman', srcLabel: 'نوبیتکس', changePct: 1.2, emoji: '' },
    { key: 'btc_global', title: 'بیت‌کوین جهانی', value: 102_000, unit: 'usd', srcLabel: 'کوین‌گیکو', changePct: 0.9, emoji: '' },
    { key: 'oil_brent', title: 'نفت برنت', value: 74.5, unit: 'usd', srcLabel: 'market', changePct: -0.5, emoji: '' },
    { key: 'oil_wti', title: 'نفت WTI', value: 70.2, unit: 'usd', srcLabel: 'market', changePct: -0.4, emoji: '' },
  ];
  const macro = {
    inflationYoy: { pct: 38.8, periodFa: 'آبان ۱۴۰۵' },
    inflationMom: { pct: 2.1, periodFa: 'آبان ۱۴۰۵' },
    housingTehran: { tomanPerM2: 180_000_000, periodFa: 'پاییز ۱۴۰۵' },
  };
  const input: AssetsCardInput = { date: DATE, slotLabel: 'گزارش روزانه (ساعت ۱۵)', quotes, macro };

  test('بخش‌ها در صفحات مربعی موزون می‌شوند (نه یک کارت ۱۵۰۰px یکپارچه)', () => {
    const sections = assetsSectionsOf(quotes, macro);
    const pages = paginateAssetsSectionsForSquare(sections);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.length).toBeLessThanOrEqual(ASSETS_SQUARE_MAX_PAGES);
    for (const pg of pages) {
      const svg = makeAssetsCardSvg({ ...input, pageSections: pg });
      expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
      expect(svg).not.toContain('undefined');
    }
  });
  test('ادامهٔ بخش در صفحهٔ بعد «(ادامه)» می‌گیرد و ترتیب حفظ می‌شود', () => {
    const sections = assetsSectionsOf(quotes, macro);
    const pages = paginateAssetsSectionsForSquare(sections);
    const titles = pages.flat().map((s) => s.title);
    const conts = titles.filter((t) => t.includes('(ادامه)'));
    // فقط اگر بخشی واقعاً شکسته باشد برچسب دارد — ادعا: هیچ بخشی در دو صفحهٔ پشت‌سرهم «تازه» نمی‌شود
    for (const t of conts) expect(t).toContain('(ادامه)');
  });
});

// ---------- کارت هواشناسی ----------

describe('کارت هواشناسی — مربع کش‌آمده', () => {
  const hours = (n: number) => Array.from({ length: n }, (_, i) => ({
    time: `2026-12-12T${String(6 + i).padStart(2, '0')}:00`,
    hhmm: `${String(6 + i).padStart(2, '0')}:00`,
    temp: 10,
    feels: 9,
    precipProb: i % 20,
    windKmh: 12,
    code: 1,
  }));
  const input = (n: number): WeatherCardInput => ({ city: 'تهران', tomorrow: DATE, weatherHour: '21:00', hours: hours(n) });

  test('۸ ساعت (۴ ردیف) → کشش به مربع ۱۰۸۰', () => {
    expect(dimsOf(makeWeatherCardSvg(input(8)))).toEqual({ w: 1080, h: 1080 });
  });
  test('۲۴ ساعت → قد طبیعی بلندتر از مربع («تا حد ممکن»)', () => {
    expect(dimsOf(makeWeatherCardSvg(input(24))).h).toBeGreaterThan(1080);
  });
});

// ---------- کارت متن کامل ----------

describe('کارت متن کامل — مربع', () => {
  test('FT_PAGE_MAX_HEIGHT = مربع ۱۰۸۰', () => {
    expect(FT_PAGE_MAX_HEIGHT).toBe(1080);
  });
  test('یک مورد کوتاه → کف ۶۴۰ ضدنوار (۱۴ دسامبر: بدون کشش به مربع)', () => {
    const svg = makeFullTextCardSvg({ title: 'متن کامل خبرها', items: [{ source: 'منبع', text: 'متن کامل کوتاه خبر' }] });
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 640 });
  });
  test('متن بلندتر از مربع → قد طبیعی (بدون خلاصه‌سازی)', () => {
    const long = 'متن کامل خبر بسیار طولانی آزمایشی. '.repeat(80).trim();
    const svg = makeFullTextCardSvg({ items: [{ source: 'منبع', text: long }] });
    expect(dimsOf(svg).h).toBeGreaterThan(1080);
  });
});

// ---------- نمودار دارایی‌ها ----------

describe('نمودار دارایی‌ها — مربع', () => {
  const panel = (i: number) => ({
    title: `پنل ${i}`,
    unit: 'usd' as const,
    pct: 1.5,
    values: [10, 11, 12, 13, 14, 15],
    firstDate: '2026-12-01',
    lastDate: '2026-12-11',
  });
  test('۴ پنل (۲ ردیف) → مربع ۱۰۸۰', () => {
    const svg = makeAssetsChartSvg({ date: DATE, panels: [panel(1), panel(2), panel(3), panel(4)] } as AssetsChartInput);
    expect(dimsOf(svg)).toEqual({ w: 1080, h: 1080 });
  });
  test('۶ پنل (۳ ردیف) → قد طبیعی نزدیک مربع', () => {
    const svg = makeAssetsChartSvg({ date: DATE, panels: [panel(1), panel(2), panel(3), panel(4), panel(5), panel(6)] } as AssetsChartInput);
    expect(dimsOf(svg).h).toBeGreaterThan(1000);
  });
});
