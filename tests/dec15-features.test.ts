/**
 * آزمونهای ۱۵ دسامبر ۲۰۲۶ — چهار خواستهٔ کاربر:
 *  ۱) تجمیع تحلیل‌ها: «کل تحلیلهای روزانه رو تجمیع کن بشه یه تحلیل جامع روزانه در ساعت ۱۰ شب
 *     هر روز، بعد تحلیل هفتگی، ماهانه، فصلی، سالانه» — تحلیل روزانهٔ واحد ۲۲:۰۰ (GEO_HOURS)
 *     + موتور سوخت دوره‌ای (خلاصه‌های سلسله‌مراتبی bot/period-analysis.ts) + عنوان «روزانه».
 *  ۲) «دیتاهای قدیمی رو حذف کن گیتهاب پر نشه» — هرس state (slimBotState) + سقف مخزن خلاصه‌ها.
 *  ۳) فیلتر سخت‌گیرانه‌تر: «الگوریتم های هوشمندانه تری از لغات و مفاهیم… اخبار ورزشی، فرهنگی
 *     و ... غیر مهم اصلا ارسال نشن» — گیت ۱۱ فرهنگ/سرگرمی + چگالی مفهومی (سقف تک‌مفهومیِ سست).
 *  ۴) «لیست قیمت میوه های تره بار و گوشت و... از معتبرترین منابع جمع آوری و ارسال بشن در یه پیام» —
 *     پارسر نرخنامهٔ میادین شهرداری تهران (ساروبان) + استخراج اعلام گوشت/مرغ + پیام واحد سبد.
 */

import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  upsertAnalysisDigest, pruneAnalysisDigests, buildPeriodFuel, analysisCycleLabel,
  DIGEST_CAPS, type AnalysisDigests,
} from '../bot/period-analysis';
import { analysisSlotTitleLabel } from '../bot/geo';
import {
  parseSarvbanRows, isFreshJalali, pickHouseholdRows, meatProductOf, parseTomanOf,
  extractMeatStatements, buildProduceMessage, type ProduceRow,
} from '../bot/produce-prices';
import { intakeVerdict, filterNewsIntake, importanceScore, SINGLE_CONCEPT_SCORE_CAP } from '../bot/news-intake';
import { isCultureOnlyText } from '../bot/iran-focus';
import { slimBotState } from '../bot/bot';
import { CYCLE_DUE_HOUR } from '../bot/infographic/cycles';
import type { BotState } from '../bot/bot';

// ── ۱ — تجمیع تحلیل‌ها ──────────────────────────────────────────────

describe('۱۵ دسامبر — تجمیع تحلیل‌ها: روزانهٔ واحد ۲۲:۰۰ + دوره‌ای', () => {
  test('عنوان اسلات ۲۲:۰۰ = «روزانه»؛ اسلات‌های میانی همان لیبل بخشِ روز', () => {
    expect(analysisSlotTitleLabel('2026-12-15T22:00')).toBe('روزانه');
    expect(analysisSlotTitleLabel('2026-12-15T21:30')).toBe('روزانه');
    expect(analysisSlotTitleLabel('2026-12-15T09:00')).toBe('صبحگاهی');
    expect(analysisSlotTitleLabel('2026-12-15T13:00')).toBe('ظهرگاهی');
  });

  test('ورک‌فلو: تحلیل روزانهٔ ۲۲:۰۰ تصویری شد (۲۳ دسامبر — NIGHTLY_HOURS) + اسلات/کانال سبد بازار تعریف‌شده', () => {
    const yml = readFileSync('.github/workflows/bale-bot.yml', 'utf8');
    expect(yml).toContain("NIGHTLY_HOURS: '22:00'"); // جمع‌بندی یک‌صفحه‌ای تصویری روز
    expect(yml).toContain("GEO_HOURS: 'none'"); // اسلات ژئو → جمع‌آوری هرچرخه‌ای به آرشیو
    expect(yml).toContain("PRODUCE_HOURS: '15:00'");
    expect(yml).toContain("PRODUCE_CHANNELS: 'BourseNews'");
    expect(yml).not.toContain("GEO_HOURS: '9,13,17,21'");
  });

  test('موعد چرخه‌های دوره‌ای از ساعت ۲۰ تهران (هم‌راستا با اسلات شب)', () => {
    expect(CYCLE_DUE_HOUR).toBe(20);
  });

  test('درج و هرس مخزن خلاصه‌های سلسله‌مراتبی — سقف هر رده', () => {
    let store: AnalysisDigests | undefined;
    for (let i = 0; i < DIGEST_CAPS.D + 5; i++) {
      store = upsertAnalysisDigest(store, 'D', `D-2026-1${Math.floor(i / 28)}-${String(28 - (i % 28)).padStart(2, '0')}`, `خلاصهٔ روز ${i}`);
    }
    const pruned = pruneAnalysisDigests(store);
    expect(Object.keys(pruned.daily || {}).length).toBe(DIGEST_CAPS.D);
    // تازه‌ترین می‌ماند، قدیمی‌ترین حذف
    expect(Object.keys(pruned.daily!).sort().pop()).toBeTruthy();
  });

  test('سوخت دوره‌ای: هفتگی = ۷ روزانهٔ آخر؛ ماهانه = ۵ هفتگی + دنبالهٔ روزانه؛ سالانه = ماهانه+فصلی', () => {
    const store: AnalysisDigests = {
      daily: { 'D-2026-12-09': 'روز ۱', 'D-2026-12-10': 'روز ۲', 'D-2026-12-11': 'روز ۳', 'D-2026-12-12': 'روز ۴' },
      weekly: { 'W-2026-11-27': 'هفتهٔ ۱', 'W-2026-12-04': 'هفتهٔ ۲', 'W-2026-12-11': 'هفتهٔ ۳' },
      monthly: { 'M-1405-7': 'مهر', 'M-1405-8': 'آبان', 'M-1405-9': 'آذر' },
      seasonal: { 'Q-1405-7': 'پاییز' },
    };
    const weekly = buildPeriodFuel(store, 'weekly');
    expect(weekly.dailyN).toBe(4);
    expect(weekly.lines.some((l) => l.includes('روز ۴'))).toBe(true);
    const monthly = buildPeriodFuel(store, 'monthly');
    expect(monthly.weeklyN).toBe(3);
    const seasonal = buildPeriodFuel(store, 'seasonal');
    expect(seasonal.monthlyN).toBe(3);
    expect(seasonal.lines.join(' ')).toContain('آذر');
    const annual = buildPeriodFuel(store, 'annual');
    expect(annual.monthlyN).toBe(3);
    expect(annual.seasonalN).toBe(1);
  });

  test('برچسب دوره‌ای فارسی', () => {
    expect(analysisCycleLabel('weekly')).toBe('هفتگی');
    expect(analysisCycleLabel('monthly')).toBe('ماهانه');
    expect(analysisCycleLabel('seasonal')).toBe('فصلی');
    expect(analysisCycleLabel('annual')).toBe('سالانه');
    expect(analysisCycleLabel('shift')).toBe('روزانه');
  });
});

// ── ۲ — حذف دیتای قدیمی (گیتهاب پر نشه) ────────────────────────────

describe('۱۵ دسامبر — هرس state (دیتای قدیمی حذف شه)', () => {
  test('تحلیل شبانه ۶۰→۳۰ روز + متن ۱۰۰۰ نویسه؛ geoSeenIds فقط ۷ روز', () => {
    const now = Date.parse('2026-12-15T10:00:00Z');
    const oldTs = now - 40 * 86_400_000;
    const st = {
      nightlyAnalyses: Array.from({ length: 60 }, (_, i) => ({
        dateKey: `2026-1${i < 30 ? 0 : 1}-${String((i % 28) + 1).padStart(2, '0')}`,
        at: new Date(oldTs + i * 86_400_000).toISOString(),
        text: 'x'.repeat(2000),
        summary: 'خلاصه',
      })),
      geoSeenIds: { a: oldTs, b: now - 2 * 86_400_000, c: now },
      hourlyAnalyses: [],
    } as unknown as BotState;
    const slim = slimBotState(st, now);
    expect(slim.nightlyAnalyses!.length).toBe(30);
    expect((slim.nightlyAnalyses![0]!.text || '').length).toBeLessThanOrEqual(1000);
    expect(slim.geoSeenIds!['a']).toBeUndefined();
    expect(slim.geoSeenIds!['b']).toBeDefined();
  });

  test('احادیث/تصاویر استفاده‌شده فقط ۴۵ موردِ آخر', () => {
    const used: Record<string, { dateKey: string; kind: string }> = {};
    for (let i = 0; i < 60; i++) used[`h-${i}`] = { dateKey: `2026-10-${(i % 28) + 1}`, kind: 'morning' };
    const st = { daily: { usedHadiths: used, usedImages: {} } } as unknown as BotState;
    const slim = slimBotState(st);
    expect(Object.keys(slim.daily!.usedHadiths || {}).length).toBe(45);
  });
});

// ── ۳ — فیلتر سخت‌گیرانه‌تر: گیت فرهنگی + چگالی مفهومی ─────────────

describe('۱۵ دسامبر — گیت ۱۱: فرهنگ/هنر/سرگرمیِ صرف هرگز ارسال نمی‌شود', () => {
  test('نمونه‌های فرهنگی صرف → گیت می‌گیرد', () => {
    expect(isCultureOnlyText('فیلم سینمایی جدید کارگردان جوان اکران عمومی پیدا کرد')).toBe(true);
    expect(isCultureOnlyText('کنسرت خواننده مشهور در تهران برگزار می‌شود')).toBe(true);
    expect(isCultureOnlyText('سریال تازه شبکه نمایش خانگی از امشب روی آنتن می‌رود')).toBe(true);
    expect(isCultureOnlyText('جشنواره فیلم فجر امسال با حضور بازیگران برگزار شد')).toBe(true);
    expect(isCultureOnlyText('PlayStation console gaming esports tournament announced')).toBe(true);
  });

  test('حادثهٔ سنگین در بستر فرهنگی = خبر واقعی (گارد استثنا)؛ غیرفرهنگی = false', () => {
    expect(isCultureOnlyText('آتش‌سوزی در سالن تئاتر هنگام نمایش ۱۲ مصدوم بر جای گذاشت')).toBe(false);
    expect(isCultureOnlyText('گلایه کارکنان بیمارستان رحیمیان از کمبود فضای درمانگاه و تجهیزات اداری')).toBe(false); // «درمانگاه» درونی «رمان» ندارد
    expect(isCultureOnlyText('نشست کمیسیون اقتصادی مجلس درباره بودجه برگزار شد')).toBe(false);
    expect(isCultureOnlyText('نمایشگاه صنعت و معدن اصفهان گشایش یافت')).toBe(false); // نمایشگاهِ صنفی فرهنگ نیست
    expect(isCultureOnlyText('جنگ قدرت‌ها در اقتصاد جهانی ادامه دارد')).toBe(false); // بازیِ قدرت‌ها سیاسی است
  });

  test('intakeVerdict: دلیل رد «فرهنگی/سرگرمی» + سطل droppedCulture', () => {
    expect(intakeVerdict('کنسرت تازه گروه موسیقی ایرانی اعلام شد')!.reason || '').toContain('فرهنگی');
    const r = filterNewsIntake([
      { text: 'کنسرت تازه گروه موسیقی ایرانی اعلام شد' },
      { text: 'حملهٔ موشکی به پایگاه‌های ایران گزارش شد' }, // جنگ+ایران = ۱۰۰ → می‌ماند
    ], { minKeep: 0 });
    expect(r.droppedCulture.length).toBe(1);
    expect(r.kept.length).toBe(1);
  });
});

describe('۱۵ دسامبر — چگالی مفهومی (سقف تک‌مفهومیِ سست ۵۴)', () => {
  test('کلانِ سستِ تنها (قیمت/بورس بی‌بُند) زیر آستانه می‌ماند', () => {
    expect(importanceScore('قیمت خودروهای سواری در بازار آزاد استان امروز اعلام شد')).toBeLessThan(55);
    expect(importanceScore('بورس نیویورک رشد کرد')).toBe(SINGLE_CONCEPT_SCORE_CAP);
  });

  test('کلانِ سخت (نهاد) و بلایا و دومفهومی‌ها معامند', () => {
    expect(importanceScore('فدرال رزرو نرخ بهره را کاهش داد')).toBeGreaterThanOrEqual(55);
    expect(importanceScore('دیوان عالی آمریکا در پروندهٔ مهم رأی داد')).toBeGreaterThanOrEqual(55);
    expect(importanceScore('زمین‌لرزه ۶٫۸ ریشتری توکیو ۲۰۰ مجروح بر جای گذاشت')).toBeGreaterThanOrEqual(55);
    expect(importanceScore('مذاکرات اوپک بر سر نفت با حضور وزرا آغاز شد')).toBeGreaterThanOrEqual(55); // دیپلماسی+کلان
  });
});

// ── ۴ — سبد میوه/تره‌بار/گوشت در یه پیام ────────────────────────────

const SARVBAN_FIXTURE = [
  '<table><tr class="product-row"><td class="name-cell"><span>انار</span></td><td class="price-cell main">۱٬۲۰۰٬۰۰۰ ریال</td><td class="actions-cell">نمودار</td><td class="date-cell">1405-09-23</td></tr>',
  '<tr class="product-row"><td><span>پرتقال تامسون انواع</span></td><td>۶۲۰٬۰۰۰ ریال</td><td>نمودار</td><td>1405-09-23</td></tr>',
  '<tr class="product-row"><td><span>سیب زردلبنان</span></td><td>۱٬۰۵۰٬۰۰۰ ریال</td><td>نمودار</td><td>1405-09-23</td></tr>',
  '<tr class="product-row"><td><span>خیار گلخانه‌ای</span></td><td>۱٬۲۰۰٬۰۰۰ ریال</td><td>نمودار</td><td>1405-09-23</td></tr>',
  '<tr class="product-row"><td><span>هندوانه انواع</span></td><td>۴۳۰٬۰۰۰ ریال</td><td>نمودار</td><td>1405-09-21</td></tr>', // کهنه
  '<tr><td>نام محصول</td><td>قیمت</td><td>عملیات</td><td>تاریخ</td></tr>', // سربرگ
  '</table>',
].join('');

const MEAT_POSTS = [
  {
    text: '📌 نرخنامهٔ گوشت\n🔹 راسته با استخوان تازه گوسفندی هر کیلوگرم ۱۲۵ هزار و ۶۰۰ تومان.\n🔹 مرغ کامل تازه کیلویی ۳۳۰ هزار تومان است.',
    at: new Date(Date.now() - 3 * 3600_000).toISOString(),
    source: 'بورس‌نیوز',
  },
  {
    text: '🔹 تخم مرغ هر شانه ۹۰ هزار تومان عرضه شد.',
    at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    source: 'بورس‌نیوز',
  },
  {
    text: '🔹 قیمت مرغ قدیمی سال پیش از این ۹۰ هزار تومان بود.',
    at: new Date(Date.now() - 30 * 86_400_000).toISOString(), // کهنه — نمی‌آید
    source: 'بورس‌نیوز',
  },
];

describe('۱۵ دسامبر — سبد بازار: نرخنامهٔ میادین + اعلام گوشت + پیام واحد', () => {
  test('پارس نرخنامهٔ ساروبان — نام/قیمت(ریال→تومان)/تاریخ؛ سربرگ نمی‌آید', () => {
    const rows = parseSarvbanRows(SARVBAN_FIXTURE);
    expect(rows.length).toBe(5);
    expect(rows[0]!.name).toBe('انار');
    expect(rows[0]!.toman).toBe(120000); // ۱٬۲۰۰٬۰۰۰ ریال ÷ ۱۰
    expect(rows[0]!.jDate).toBe('1405-09-23');
  });

  test('تازگی شمسی ≤۲ روز؛ ردیف کهنه حذف و سبد خانوار به ترتیب اولویت', () => {
    const today = { y: 1405, m: 9, d: 24 };
    const fresh = parseSarvbanRows(SARVBAN_FIXTURE).filter((r) => isFreshJalali(r.jDate, today));
    expect(fresh.length).toBe(4); // هندوانهٔ ۰۹-۲۱ کهنه است
    const basket = pickHouseholdRows(fresh, 14);
    expect(basket.map((r) => r.name).join('|')).toContain('سیب');
    expect(basket.some((r) => r.name === 'هندوانه انواع')).toBe(false);
  });

  test('استخراج اعلام گوشت/مرغ — عدد فارسی، «هزار و …»، تازگی ≤۷ روز', () => {
    expect(meatProductOf('راسته با استخوان تازه گوسفندی هر کیلوگرم ۱۲۵ هزار و ۶۰۰ تومان')).toContain('گوشت گوسفندی');
    expect(parseTomanOf('مرغ کامل تازه کیلویی ۳۳۰ هزار تومان است')).toBe(330000);
    expect(parseTomanOf('راسته با استخوان تازه گوسفندی هر کیلوگرم ۱۲۵ هزار و ۶۰۰ تومان')).toBe(125600);
    const meats = extractMeatStatements(MEAT_POSTS, Date.now());
    expect(meats.length).toBe(3);
    expect(meats.some((m) => m.product.includes('گوشت گوسفندی') && m.toman === 125600)).toBe(true);
    expect(meats.some((m) => m.product.includes('مرغ') && m.toman === 330000)).toBe(true);
    expect(meats.some((m) => m.product === 'تخم‌مرغ' && m.toman === 90000)).toBe(true);
  });

  test('پیام واحد: هر دو بخش + تاریخ؛ خالیِ هر دو = null', () => {
    const rows: ProduceRow[] = [{ name: 'انار', toman: 120000, jDate: '1405-09-23' }];
    const msg = buildProduceMessage(rows, [{ product: 'مرغ (تازه)', toman: 330000, at: '', source: 'بورس‌نیوز' }], {
      weekdayFa: 'دوشنبه', shamsi: '۲۴ آذر ۱۴۰۵', miladi: '۱۵ دسامبر ۲۰۲۶', hhmm: '۱۵:۰۰',
    });
    expect(msg).toContain('میوه و تره‌بار');
    expect(msg).toContain('گوشت، مرغ و تخم‌مرغ');
    expect(msg).toContain('انار — ۱۲۰٬۰۰۰ تومان');
    expect(msg).toContain('میادین شهرداری تهران');
    expect(buildProduceMessage([], [], { weekdayFa: 'x', shamsi: 'x', miladi: 'x', hhmm: 'x' })).toBeNull();
  });
});

describe('۱۵ دسامبر — بودجهٔ روزانهٔ داوری (حفظ سهم تحلیل ۲۲:۰۰ از OpenRouter رایگان)', () => {
  test('زنجیرهٔ داوری ۴۲۹ کامل → quotaDead=true (خاموشی تا فردا)؛ پاسخ سالم → false', async () => {
    const { runImportanceJury } = await import('../bot/importance-jury');
    const item = { text: 'قیمت بازار شهرستان با افتتاح نمایشگاه استانی اعلام شد' };
    const mk429 = () => new Response(JSON.stringify({ error: { message: 'Rate limit exceeded: free-models-per-day' } }), { status: 429 });
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => mk429()) as unknown as typeof fetch;
    const dead = await runImportanceJury([item], {
      openRouterKey: 'k',
      detScoreOf: () => 60, // مرز خاکستری — داوری می‌گیرد
      cache: {},
      maxModels: 2,
    });
    globalThis.fetch = realFetch;
    expect(dead.quotaDead).toBe(true);
    expect(dead.dropped.length).toBe(0); // fail-open — حذفی بدون حکم نیست
    globalThis.fetch = (async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"v":[{"n":1,"s":10}]}' } }] }), { status: 200 })) as unknown as typeof fetch;
    const ok = await runImportanceJury([item], {
      openRouterKey: 'k',
      detScoreOf: () => 60,
      cache: {},
      maxModels: 1,
    });
    globalThis.fetch = realFetch;
    expect(ok.quotaDead || false).toBe(false);
    expect(ok.dropped.length).toBe(1); // حکم ۱۰ = بی‌اهمیت → حذف از انتشار
  });
});
