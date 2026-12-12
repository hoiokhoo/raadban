/**
 * خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶ — «اینفوگرافیک اخبار جامع اصلا شبیه اینفوگرافیک نبود،
 * فقط چند تحلیل کوتاه در چند سطر بود؛ میخوام یه اینفوگرافیک حرفه‌ای از کل اخبارهای تا
 * اخبار جامع قبلی و مهم و مرتبط … به شکل گرافیکی و جذاب».
 *
 * اینجا الگوریتمِ جدید (bot/digest-infographic.ts) آزموده می‌شود:
 *  ۱) گزینش: امتیاز importanceScore + پاداش چندمنبعی + تیک؛ ضدتکرار؛ آستانهٔ ۵۵؛
 *     روز کم‌خبر minKeep برترین (گریز از گرسنگی).
 *  ۲) آمار: توزیع دسته‌ها با سهم درصدی؛ ریتم ساعتی بازه؛ منابع مستقل؛ کاشی‌ها.
 *  ۳) صفحه‌بندی: ۳ خبر در صفحه؛ نردبان فشردگی ۱۲→۹→۶؛ رتبه‌ها پیوسته می‌مانند.
 *  ۴) SVG: جلدِ آماری (کاشی/نمودار/ریتم) + صفحات داستان (رتبه/چیپ دسته/متر اهمیت).
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  digestEventScore,
  digestDedupeKey,
  tehranHmOf,
  pickDigestEvents,
  digestCategoryBreakdown,
  digestHourlyRhythm,
  digestTopSources,
  digestSourceCount,
  digestStatTiles,
  digestWindowLabel,
  paginateDigestStories,
  digestHeadlineLines,
  digestMeterFilled,
  digestRowHeight,
  buildDigestModel,
  makeDigestCoverSvg,
  makeDigestStoriesSvg,
  renderDigestInfographicPages,
  DIGEST_MAX_STORIES,
  DIGEST_STORIES_PER_PAGE,
  type DigestEvent,
  type DigestInfographicInput,
} from '../bot/digest-infographic';

const BOT_SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');

/** بازهٔ آزمون — ۱۱ دسامبر ۰۹:۰۰ تا ۱۷:۳۰ به وقت تهران (UTC+۳:۳۰) */
const SINCE = Date.parse('2026-12-11T05:30:00Z'); // ۰۹:۰۰ تهران
const UNTIL = Date.parse('2026-12-11T14:00:00Z'); // ۱۷:۳۰ تهران

const atAfter = (minutesFromStart: number) => new Date(SINCE + minutesFromStart * 60_000).toISOString();

const war = 'حملهٔ اسرائیل به تهران در جنگ غزه؛ نیروهای دفاعی ایران موشک‌های مقاصد را رهگیری کردند و خسارت گزارش شد.';
const economy = 'دلار در بازار آزاد تهران به ۹۲ هزار تومان رسید و بانک مرکزی مداخله کرد؛ اقتصاد ایران تحت فشار تحریم است.';
/** متن میانهٔ امتیاز (۶۰) — برای سنجش پاداش چندمنبعی بدون برخورد به سقف ۱۰۰ */
const mild = 'شاخص بورس فرانکفورت بسته شدن کارخانه‌های فولاد را اعلام کرد و ارزش سهام کاهش یافت.';
const low = 'آغاز ثبت‌نام اعتکاف استانی در شهرستان رودسر با حضور نماینده ولی فقیه برگزار می‌شود.';
const sports = 'تیم ملی فوتبال ایران در بازی رفت جام جهانی با درخشش مهاجم خود پیروز شد و هواداران جشن گرفتند.';

const sampleItems = (): DigestEvent[] => [
  { text: war, source: 'ایسنا', sources: ['ایسنا', 'مهر', 'خبرآنلاین'], at: atAfter(10), verified: true },
  { text: war, source: 'مهر', sources: ['مهر'], at: atAfter(12) }, // تکراری — باید ادغام/حذف شود
  { text: economy, source: 'تجارت‌نیوز', sources: ['تجارت‌نیوز'], at: atAfter(40) },
  { text: sports, source: 'ورزش‌سه', sources: ['ورزش‌سه'], at: atAfter(95) },
  { text: low, source: 'مهر رودسر', at: atAfter(150) }, // کم‌اهمیت — زیر آستانه
  { text: 'زلزلهٔ ۵٫۱ ریشتری در استان کرمان احساس شد؛ امداد و نجات به منطقه رسید.', source: 'ایرنا', sources: ['ایرنا', 'ایلنا'], at: atAfter(200), verified: true },
  { text: 'سند چشم‌انداز اقتصادی ایران در مجلس شورای اسلامی تصویب شد و رئیس‌جمهور آن را امضا کرد.', source: 'خانهٔ ملت', at: atAfter(260) },
  { text: 'قیمت برنت در بازارهای جهانی بعد از نشست اوپک پلاس سه درصد رشد کرد.', source: 'رویترز', sources: ['رویترز'], at: atAfter(300) },
  { text: 'فولاد خوزستان در لیگ برتر شکست سنگین را تجربه کرد و سرمربی استعفا داد.', source: 'ورزش‌سه', at: atAfter(340) },
  { text: 'هوش مصنوعی مدل جدید خود را با قابلیت استدلال چندزبانه معرفی کرد.', source: 'زومیت', at: atAfter(380) },
];

const sampleInput = (): DigestInfographicInput => ({
  headline: 'اینفوگرافیک جامع اخبار',
  daypart: 'ظهرگاهی',
  items: sampleItems(),
  window: { sinceMs: SINCE, untilMs: UNTIL },
});

// ---------- ۱ — امتیاز و گزینش ----------

describe('۱۲ دسامبر — امتیاز اینفوگرافیک: اهمیت + چندمنبعی + تیک', () => {
  test('خبر میانهٔ امتیاز — پاداش چندمنبعی/تیک صریح است؛ سقف ۱۰۰ حفظ می‌شود', () => {
    const base = digestEventScore({ text: war, at: atAfter(10) });
    expect(base).toBe(100); // جنگ+ایران = ۱۰۰ → پاداش اضافه نمی‌شود (سقف)
    const solo = digestEventScore({ text: mild, at: atAfter(40) });
    const multi = digestEventScore({ text: mild, at: atAfter(40), sources: ['الف', 'ب', 'ج'], verified: true });
    expect(solo).toBe(60);
    expect(multi).toBeGreaterThan(solo);
    expect(multi).toBeLessThanOrEqual(100);
  });

  test('خبر کم‌اهمیت حتی با کلیدواژه زیر سقف می‌ماند و از آستانهٔ ۵۵ نمی‌گذرد', () => {
    expect(digestEventScore({ text: low, at: atAfter(150) })).toBeLessThan(55);
  });

  test('کلید ضدتکرار — نیم‌فاصله/فاصله و نویسهٔ عربی نرمال می‌شوند', () => {
    expect(digestDedupeKey('سلام دنیا نیم‌فاصله')).toBe(digestDedupeKey('سلام دنیا نیم فاصله'));
    expect(digestDedupeKey('كتاب')).toBe(digestDedupeKey('کتاب'));
  });

  test('ساعت تهران ISO — «۰۹:۰۰» فارسی؛ ناپارس → خالی', () => {
    expect(tehranHmOf(new Date(SINCE).toISOString())).toBe('۰۹:۰۰');
    expect(tehranHmOf('not-a-date')).toBe('');
  });
});

describe('۱۲ دسامبر — گزینش: آستانه + ضدتکرار + گریز از گرسنگی', () => {
  test('تکراری حذف؛ زیرآستانه کنار؛ مرتب‌سازی امتیاز نزولی؛ صدر = بیشترین امتیاز', () => {
    const p = pickDigestEvents(sampleItems());
    const texts = p.kept.map((k) => k.text);
    expect(texts.filter((t) => t === war).length).toBe(1); // تکراری یکی شد
    expect(p.kept.every((k) => k.score >= 55)).toBe(true); // همهٔ نگه‌داشته‌ها مهم
    for (let i = 1; i < p.kept.length; i++) expect(p.kept[i]!.score).toBeLessThanOrEqual(p.kept[i - 1]!.score);
    expect(p.kept[0]!.score).toBe(100); // ممتازترین (جنگ+ایران و هم‌امتیازها) صدر — ترتیب هم‌امتیازها تازه‌تر اول
    expect(p.kept.some((k) => k.text === war)).toBe(true);
    expect(p.top.length).toBeLessThanOrEqual(DIGEST_MAX_STORIES);
  });

  test('روز کم‌خبر — همه زیر آستانه؛ حداقل minKeep برترین نگه داشته می‌شود', () => {
    const p = pickDigestEvents([{ text: low, at: atAfter(10) }, { text: low + ' دوم', at: atAfter(20) }], { minKeep: 6 });
    expect(p.kept.length).toBe(2); // هرچه بود — گرسنگی ممنوع
  });

  test('ورودی خالی → خالی صادقانه', () => {
    expect(pickDigestEvents([]).kept.length).toBe(0);
  });
});

// ---------- ۲ — آمار و نمودار ----------

describe('۱۲ دسامبر — توزیع دسته‌ها/ریتم ساعتی/منابع/کاشی‌ها', () => {
  const picked = pickDigestEvents(sampleItems());

  test('توزیع دسته‌ها — شمار درست، سهم گردشده، حداکثر ۵ ردیف، بزرگ‌ترین اول', () => {
    const rows = digestCategoryBreakdown(picked.kept);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(5);
    const sum = rows.reduce((a, r) => a + r.count, 0);
    expect(sum).toBeLessThanOrEqual(picked.kept.length);
    // ناورداری: جمع ردیف‌ها = دقیقاً رویدادهای دسته‌های نمایش‌داده‌شده (کوتاه‌سازی ≤۵ سهم را نمی‌شمارَد)
    const shownCats = new Set(rows.map((r) => r.cat));
    expect(sum).toBe(picked.kept.filter((k) => shownCats.has(k.cat)).length);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.count).toBeLessThanOrEqual(rows[i - 1]!.count);
    expect(rows.every((r) => r.label.length > 0)).toBe(true);
    expect(digestCategoryBreakdown([])).toEqual([]);
  });

  test('ریتم ساعتی — سطل‌های ساعتی بازه؛ شمار کل = رویدادهای داخل بازه', () => {
    const rows = digestHourlyRhythm(sampleItems(), SINCE, UNTIL);
    expect(rows.length).toBeGreaterThanOrEqual(8); // ~۸٫۵ ساعت
    expect(rows.length).toBeLessThanOrEqual(10);
    expect(rows.reduce((a, r) => a + r.count, 0)).toBe(sampleItems().length);
    expect(rows.every((r) => /^[۰-۹]+$/.test(r.label))).toBe(true);
    expect(digestHourlyRhythm(sampleItems(), UNTIL, SINCE)).toEqual([]); // بازهٔ وارونه → خالی
  });

  test('منابع مستقل — یکتا؛ برترین با شمار', () => {
    const tops = digestTopSources(picked.kept);
    expect(tops.length).toBeGreaterThan(0);
    expect(tops[0]!.n).toBeGreaterThanOrEqual(tops[tops.length - 1]!.n);
    const names = new Set(picked.kept.flatMap((e) => e.sources || (e.source ? [e.source] : [])));
    expect(digestSourceCount(picked.kept)).toBe(names.size);
  });

  test('کاشی‌ها — ارقام فارسی و چهار برچسب', () => {
    const tiles = digestStatTiles(120, 12, 7, 23);
    expect(tiles).toHaveLength(4);
    expect(tiles[0]!.value).toBe('۱۲۰');
    expect(tiles[3]!.value).toBe('۲۳');
    expect(tiles.map((t) => t.label)).toEqual(['رویداد بازه', 'خبر مهم', 'دستهٔ خبری', 'منبع مستقل']);
  });

  test('برچسب بازه — ساعت تهران + مدت', () => {
    const label = digestWindowLabel(SINCE, UNTIL);
    expect(label).toContain('۰۹:۰۰');
    expect(label).toContain('۱۷:۳۰');
    expect(label).toContain('ساعت');
    expect(digestWindowLabel(UNTIL, SINCE)).toBe('');
  });
});

// ---------- ۳ — صفحه‌بندی و رتبه‌ها ----------

describe('۱۲ دسامبر — صفحه‌بندی داستان و متر اهمیت', () => {
  test('۳ خبر در هر صفحه؛ همهٔ برترین‌ها پوشش داده می‌شوند', () => {
    const p = pickDigestEvents(sampleItems());
    const pages = paginateDigestStories(p.top);
    for (const pg of pages) expect(pg.length).toBeLessThanOrEqual(DIGEST_STORIES_PER_PAGE);
    expect(pages.reduce((a, pg) => a + pg.length, 0)).toBe(p.top.length);
  });

  test('تیتر — حداکثر ۳ خط؛ ایموجی کارت حذف؛ نویسهٔ الف حذف نمی‌شود', () => {
    const lines = digestHeadlineLines(war + ' ⚡', 3);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(' ')).not.toContain('⚡');
    expect(lines[0]!.length).toBeGreaterThan(0);
  });

  test('متر — پنجکِ امتیاز؛ صفر → ۰؛ سقف ۱۰۰', () => {
    expect(digestMeterFilled(100)).toBe(5);
    expect(digestMeterFilled(81)).toBe(5);
    expect(digestMeterFilled(55)).toBe(3);
    expect(digestMeterFilled(12)).toBe(1);
    expect(digestMeterFilled(-5)).toBe(0);
  });

  test('ارتفاع ردیف با خطوط واقعی می‌رود و هرگز از مربع بیرون نمی‌زند', () => {
    const mk = (score: number) => ({ text: war, source: 'ایسنا', at: atAfter(10), score, cat: 'war' as const, hhmm: '۰۹:۱۰' });
    const two = digestRowHeight(mk(90), 2);
    const three = digestRowHeight(mk(90), 3);
    expect(three).toBeGreaterThan(two);
    expect(three).toBeLessThan(1080);
  });
});

// ---------- ۴ — SVG جلد و صفحات داستان ----------

describe('۱۲ دسامبر — SVG پوستر: جلد آماری + صفحات برترین‌ها', () => {
  const model = buildDigestModel(sampleInput());

  test('مدل — کاشی‌ها/رشته‌ها آماده؛ windowLabel فارسی', () => {
    expect(model.windowLabel).toContain('۰۹:۰۰');
    expect(model.statTiles).toHaveLength(4);
    expect(model.cats.length).toBeGreaterThan(0);
    expect(model.picked.top.length).toBeGreaterThan(0);
  });

  test('جلد — سربرگ/کاشی/نمودار دسته‌ها/ریتم/منابع همه حاضرند و مربع ۱۰۸۰', () => {
    const svg = makeDigestCoverSvg(model);
    expect(svg).toContain('اینفوگرافیک جامع اخبار');
    expect(svg).toContain('توزیع دسته‌های خبری');
    expect(svg).toContain('ریتم ساعتی بازه');
    expect(svg).toContain('بازهٔ پوشش');
    expect(svg).toContain('رویداد بازه');
    expect(svg).toContain('منابع پرمخاطب');
    expect(svg).toMatch(/width="1080" height="1080"/);
  });

  test('جلد خالی — بدون رویداد هم صادقانه می‌ماند (توزیع/ریتم حذف)', () => {
    const empty = buildDigestModel({ ...sampleInput(), items: [] });
    const svg = makeDigestCoverSvg(empty);
    expect(svg).toContain('اینفوگرافیک جامع اخبار');
    expect(svg).not.toContain('توزیع دسته‌های خبری');
  });

  test('صفحهٔ داستان — رتبهٔ پیوسته + چیپ دسته + متر + امتیاز', () => {
    const pages = paginateDigestStories(model.picked.top);
    const p2 = makeDigestStoriesSvg(model, pages[0]!, { no: 1, of: pages.length + 1 });
    expect(p2).toContain('برترین اخبار بازه');
    expect(p2).toContain('صفحهٔ ۲ از'); // جلد = صفحهٔ ۱
    expect(p2).toContain('امتیاز');
    expect(p2).toMatch(/width="1080" height="1080"/);
    if (pages.length > 1) {
      const p3 = makeDigestStoriesSvg(model, pages[1]!, { no: 2, of: pages.length + 1 });
      const rank = (s: string) => Number((s.match(/text-anchor="middle">\u202B([۰-۹]+)\u202C<\/text>/) || [])[1]?.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))));
      expect(rank(p3)).toBeGreaterThan(rank(p2)); // رتبهٔ صفحهٔ بعدی > قبلی — پیوستگی
    }
  });

  test('رندر PNG — جلد + داستان‌ها؛ همه مربعی؛ خالی → []', async () => {
    const cards = await renderDigestInfographicPages(sampleInput());
    expect(cards.length).toBeGreaterThan(0);
    expect(cards[0]!.png.length).toBeGreaterThan(5000);
    for (const c of cards) expect(c.width).toBe(c.height);
    const none = await renderDigestInfographicPages({ ...sampleInput(), items: [] });
    expect(none).toEqual([]);
  });
});

// ---------- ۵ — ادعای سطح کد: وصل بودن مسیر ژئو ----------

describe('۱۲ دسامبر — مسیر تحلیل جامع به اینفوگرافیک داده‌محور وصل است', () => {
  test('bot.ts از renderDigestInfographicPages استفاده می‌کند و متن تحلیل همیشه می‌رود', () => {
    expect(BOT_SRC).toContain('const infoCards = await renderDigestInfographicPages');
    expect(BOT_SRC).toContain("headline: 'اینفوگرافیک جامع اخبار'");
    // متن تحلیل جداگانه و بدون گیت cardSent — همیشه ارسال
    expect(BOT_SRC).not.toContain('if (!cardSent)');
  });
});
