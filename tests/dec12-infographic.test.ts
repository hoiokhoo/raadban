/**
 * خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶ (صبح) — «اینفوگرافیک اخبار جامع اصلا شبیه اینفوگرافیک
 * نبود، فقط چند تحلیل کوتاه در چند سطر بود؛ میخوام یه اینفوگرافیک حرفه‌ای از کل اخبارهای».
 *
 * عصر همان روز (پرامپت استاد): موتور رندر به bot/infographic منتقل شد و این فایل
 * «لایهٔ داده»ی مشترک (bot/digest-infographic.ts) را آزموده می‌کند: امتیاز/گزینش/آمار.
 *  ۱) گزینش: امتیاز importanceScore + پاداش چندمنبعی + تیک؛ ضدتکرار؛ آستانهٔ ۵۵؛
 *     روز کم‌خبر minKeep برترین (گریز از گرسنگی).
 *  ۲) آمار: توزیع دسته‌ها با سهم درصدی؛ ریتم ساعتی بازه؛ منابع مستقل؛ کاشی‌ها.
 *  ۳) تیتر: چیده‌شده ≤۳ خط و ایموجی کارت حذف.
 * موتور تحریریه‌ای (صفحات/چرخه‌ها/آرشیو) در tests/dec12-infographic-engine.test.ts.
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
  digestHeadlineLines,
  DIGEST_DEFAULT_THRESHOLD,
  type DigestEvent,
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

const sampleItems = (): DigestEvent[] => [
  { text: war, source: 'ایسنا', sources: ['ایسنا', 'مهر', 'خبرآنلاین'], at: atAfter(10), verified: true },
  { text: war, source: 'مهر', sources: ['مهر'], at: atAfter(12) }, // تکراری — باید ادغام/حذف شود
  { text: economy, source: 'تجارت‌نیوز', sources: ['تجارت‌نیوز'], at: atAfter(40) },
  { text: 'تیم ملی فوتبال ایران در بازی رفت جام جهانی با درخشش مهاجم خود پیروز شد و هواداران جشن گرفتند.', source: 'ورزش‌سه', at: atAfter(95) },
  { text: low, source: 'مهر رودسر', at: atAfter(150) }, // کم‌اهمیت — زیر آستانه
  { text: 'زلزلهٔ ۵٫۱ ریشتری در استان کرمان احساس شد؛ امداد و نجات به منطقه رسید.', source: 'ایرنا', sources: ['ایرنا', 'ایلنا'], at: atAfter(200), verified: true },
  { text: 'سند چشم‌انداز اقتصادی ایران در مجلس شورای اسلامی تصویب شد و رئیس‌جمهور آن را امضا کرد.', source: 'خانهٔ ملت', at: atAfter(260) },
  { text: 'قیمت برنت در بازارهای جهانی بعد از نشست اوپک پلاس سه درصد رشد کرد.', source: 'رویترز', sources: ['رویترز'], at: atAfter(300) },
];

// ---------- ۱ — امتیاز و گزینش ----------

describe('۱۲ دسامبر — امتیاز اینفوگرافیک: اهمیت + چندمنبعی + تیک', () => {
  test('خبر میانهٔ امتیاز — پاداش چندمنبعی/تیک صریح است؛ سقف ۱۰۰ حفظ می‌شود', () => {
    const base = digestEventScore({ text: war, at: atAfter(10) });
    expect(base).toBe(100); // جنگ+ایران = ۱۰۰ → پاداش اضافه نمی‌شود (سقف)
    const solo = digestEventScore({ text: mild, at: atAfter(40) });
    const multi = digestEventScore({ text: mild, at: atAfter(40), sources: ['الف', 'ب', 'ج'], verified: true });
    expect(solo).toBe(54); // تک‌مفهومیِ «سستِ» کلان (بورسِ تنها) — سقف ۱۵ دسامبر (۵۴)؛ پاداش چندمنبعی روی همین می‌نشیند
    expect(multi).toBeGreaterThan(solo);
    expect(multi).toBeLessThanOrEqual(100);
  });

  test('خبر کم‌اهمیت حتی با کلیدواژه زیر سقف می‌ماند و از آستانهٔ ۵۵ نمی‌گذرد', () => {
    expect(digestEventScore({ text: low, at: atAfter(150) })).toBeLessThan(DIGEST_DEFAULT_THRESHOLD);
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
    expect(p.kept.every((k) => k.score >= DIGEST_DEFAULT_THRESHOLD)).toBe(true); // همهٔ نگه‌داشته‌ها مهم
    for (let i = 1; i < p.kept.length; i++) expect(p.kept[i]!.score).toBeLessThanOrEqual(p.kept[i - 1]!.score);
    expect(p.kept[0]!.score).toBe(100); // ممتازترین صدر — ترتیب هم‌امتیازها تازه‌تر اول
    expect(p.kept.some((k) => k.text === war)).toBe(true);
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

  test('توزیع دسته‌ها — شمار درست، سهم گردشده، بزرگ‌ترین اول', () => {
    const rows = digestCategoryBreakdown(picked.kept);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(5);
    const sum = rows.reduce((a, r) => a + r.count, 0);
    const shownCats = new Set(rows.map((r) => r.cat));
    expect(sum).toBe(picked.kept.filter((k) => shownCats.has(k.cat)).length);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.count).toBeLessThanOrEqual(rows[i - 1]!.count);
    expect(rows.every((r) => r.label.length > 0)).toBe(true);
    expect(digestCategoryBreakdown([])).toEqual([]);
  });

  test('ریتم ساعتی — سطل‌های ساعتی بازه؛ شمار کل = رویدادهای داخل بازه', () => {
    const rows = digestHourlyRhythm(sampleItems(), SINCE, UNTIL);
    expect(rows.length).toBeGreaterThanOrEqual(8); // ~۸٫۵ ساعت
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

  test('تیتر — حداکثر ۳ خط؛ ایموجی کارت حذف', () => {
    const lines = digestHeadlineLines(war + ' ⚡', 3);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(' ')).not.toContain('⚡');
    expect(lines[0]!.length).toBeGreaterThan(0);
  });
});

// ---------- ۳ — ادعای سطح کد: وصل بودن مسیر ژئو ----------

describe('۱۲ دسامبر (عصر) — مسیر ژئو به موتور تحریریه‌ای وصل است', () => {
  test('bot.ts از موتور اینفوگرافیک + آرشیو + چرخه‌های تجمیعی استفاده می‌کند', () => {
    expect(BOT_SRC).toContain('const aiImg = await generateAiInfographic(prompt, CFG.geminiKeys, CFG.openrouterKey)');
    expect(BOT_SRC).not.toContain('const infoPages = await renderInfographicPages');
    expect(BOT_SRC).toContain('state.infographicArchive = appendInfographicRecord');
    expect(BOT_SRC).toContain('await maybePublishCycleInfographic(state, summary)');
    expect(BOT_SRC).toContain("headline: `اینفوگرافیک جامع اخبار — ${geoDaypart}`");
    // متن تحلیل همیشه می‌رود — گرافیک = نگاه یک‌نگاهی، متن = لایهٔ تحلیلی
    expect(BOT_SRC).not.toContain('if (!cardSent)');
  });
});
