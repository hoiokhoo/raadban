/**
 * تست‌های «جمع‌بندی شبانهٔ چندصفحه‌ای» — خواستهٔ کاربر ۱ ژانویهٔ ۲۰۲۷:
 * «عکسی که به عنوان تحلیل جامع شبانه است خیلی بی‌کیفیته، میخوای دو سه تاش کن که کیفیتش بره بالا»
 *
 * ریشهٔ مشکل: تصویر یک‌صفحه‌ای تا ۸۷۲۰px قد می‌گرفت، پیش‌نمایش عکس خانوادهٔ تلگرام بلندترین
 * ضلع را تا ~۱۲۸۰px می‌شکند و متن ۲۶px به چند پیکسل له می‌شد.
 *
 * پوشش:
 *  • تحلیل کوتاه → تک‌صفحهٔ کلاسیک (بدون تغییر نسبت به ۲۳ دسامبر)
 *  • تحلیل واقع‌نمای کامل (~۳۰ رویداد) → ≤۳ صفحه، هر صفحه خوانا، هیچ خطی گم نشود
 *  • شمارهٔ رویدادها روی همهٔ صفحات حفظ شود («۷.» در صفحهٔ ۲ همان رویداد ۷ است)
 *  • برچسب ادامه («رویدادهای امروز (ادامه)») + سربرگ ادامه + پانوشت «صفحهٔ ۲ از ۳»
 *  • SVG: بدون NaN، بدون گلیف ایموجی، بدون پانوشت حافظه 🧷
 *  • رندر واقعی PNG: تراکم بالا (۳×) و هر صفحه در سقف فرست‌پذیری بله
 *  • سیم‌کشی bot.ts: حلقهٔ ارسال صفحات + آینهٔ ایتا + شمارندهٔ صفحات در خلاصه
 * اجرا: bun test tests/jan1-nightly-pages.test.ts
 */
import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import {
  parseNightlySections,
  layoutNightlyImage,
  planNightlyPages,
  nightlyBlocksOf,
  packNightlyBlocks,
  makeNightlyImageSvg,
  makeNightlyImagePageSvg,
  renderNightlyImagePng,
  renderNightlyImagePagesPng,
  NIGHTLY_IMG_MAX_H,
  NIGHTLY_IMG_W,
  NIGHTLY_MAX_PAGES,
  NIGHTLY_SINGLE_PAGE_MAX,
  NIGHTLY_PAGE_BUDGETS,
  NIGHTLY_EVENTS_PER_BLOCK,
  type NightlyImageInput,
  type NightlySection,
} from '../bot/nightly-image';
import { tripleDateOf } from '../bot/calendar';
import { faDigits } from '../bot/daily';

const SRC = readFileSync(resolvePath(import.meta.dir, '../bot/bot.ts'), 'utf8');
const NIGHTLY_SRC = readFileSync(resolvePath(import.meta.dir, '../bot/nightly.ts'), 'utf8');
const DATE = tripleDateOf('2027-01-01', 'Asia/Tehran', 'umalqura');

// ---------- کمکی ----------

const FA_EVENT_TMPL = (n: number) =>
  `رویداد شمارهٔ ${n}: دور ${n}م مذاکرات غیرمستقیم دربارهٔ پروندهٔ هسته‌ای با میانجیگری عمان در مسقط برگزار شد و هر دو طرف ارزیابی مثبت داشتند و ادامهٔ دور بعدی هفتهٔ آینده اعلام شد.`;

function fullAnalysis(): string {
  const events: string[] = [];
  for (let i = 1; i <= 30; i++) {
    events.push(`${faDigits(String(i))}. ${i % 3 === 1 ? '✅ ' : ''}${FA_EVENT_TMPL(i)} (+۲ منبع دیگر)`);
  }
  return [
    '🧭 روز مذاکرات غیرمستقیم و فشار انرژی',
    '',
    '📊 پانورامای امروز',
    'روز با خبر مذاکرات مسقط گذشت؛ بازار سرمایه رشد کرد و دلار در کانال ثابت ماند؛ نفت با ابهام تحریم نوسان کرد.',
    '',
    '🗂 رویدادهای امروز',
    ...events,
    '',
    '🔗 پیوند رویدادهای امروز',
    '• بیانیه‌های تل‌آویو و مذاکرات مسقط دو سر یک ماجرای واحدند.',
    '• رشد بورس تهران هم‌زمان با آرامش ارز نشانهٔ بازگشت اعتماد است.',
    '',
    '🧠 تحلیل عمیق',
    '• میانجیگری عمان نشان می‌دهد هر دو طرف به کانال غیرمستقیم وفادارند؛ تمدید دور بعد تأیید همین است.',
    '• رشد نماد فولاد پیش‌ران تقاضای منطقه‌ای است و با نفت گران‌تر شدت می‌گیرد.',
    '• ابهام تحریم رفتار نفت را از بنیان‌های عرضه جدا کرده — واکنش‌ها خبرمحور است.',
    '',
    '📈 روندها و ادامهٔ ماجراها',
    '• ادامهٔ ماجرای مذاکرات از روز ۲۱ دسامبر — دور چهارم هفتهٔ آینده در مسقط.',
    '• پیگیری روند دلار در بازار آزاد پس از تعطیلات پایان سال.',
    '',
    '🔮 نتیجه‌گیری',
    '• پیام اصلی امروز ریزش نکردن مذاکرات در برابر فشار لفظی است؛ فردا واکنش رسمی تهران را رصد کنید.',
    '',
    '🗞 منابع: ایرنا، تسنیم، 𝕏 نتانیاهو',
    '',
    '🧷 خلاصهٔ حافظه: مذاکرات مثبت؛ دلار ثابت؛ بورس رشد.',
  ].join('\n');
}

function imageInput(sections: NightlySection[], title = 'روز مذاکرات', eventsCount = 30): NightlyImageInput {
  return { date: DATE, title, sections, eventsCount, timeLabel: '۲۲:۰۰' };
}

// ---------- برنامهٔ صفحات ----------

describe('planNightlyPages — تحلیل کوتاه تک‌صفحه می‌ماند', () => {
  test('تحلیل کوتاه (۲۳ دسامبر، تک‌صفحهٔ کلاسیک) — بدون pageLabel و بدون تغییر رفتار', () => {
    const p = parseNightlySections([
      '🧭 روز آرام',
      '',
      '📊 پانورامای امروز',
      'روز با خبر مذاکرات مسقط گذشت.',
      '',
      '🗂 رویدادهای امروز',
      `۱. ✅ ${FA_EVENT_TMPL(1)}`,
      '۲. دلار ثابت ماند.',
      '',
      '🔮 نتیجه‌گیری',
      '• فردا واکنش رسمی تهران را رصد کنید.',
    ].join('\n'));
    const plans = planNightlyPages(imageInput(p.sections, p.title, 2));
    expect(plans.length).toBe(1);
    expect(plans[0]!.pagesCount).toBe(1);
    expect(plans[0]!.cover).toBe(true);
    expect(plans[0]!.pageLabel).toBeUndefined();
    expect(plans[0]!.compact).toBe(false); // فونت ۲۶ خوانا
    expect(layoutNightlyImage(imageInput(p.sections, p.title, 2), false).height).toBeLessThanOrEqual(NIGHTLY_SINGLE_PAGE_MAX);
  });

  test('ثابت‌ها — سقف ۳ صفحه، تک‌صفحه تا ۱۷۵۰px، نردبان بودجه صعودی', () => {
    expect(NIGHTLY_MAX_PAGES).toBe(3);
    expect(NIGHTLY_SINGLE_PAGE_MAX).toBe(1750);
    expect(NIGHTLY_EVENTS_PER_BLOCK).toBe(4);
    const budgets = NIGHTLY_PAGE_BUDGETS;
    expect(budgets.length).toBeGreaterThan(2);
    for (let i = 1; i < budgets.length; i++) expect(budgets[i]!).toBeGreaterThan(budgets[i - 1]!);
  });
});

describe('planNightlyPages — تحلیل کامل روی ۲-۳ صفحه پخش می‌شود', () => {
  const p = parseNightlySections(fullAnalysis());
  const input = imageInput(p.sections, p.title);
  const plans = planNightlyPages(input);

  test('۳۰ رویداد + ۶ بخش → حداقل ۲ و حداکثر ۳ صفحه (خواستهٔ صریح کاربر: «دو سه تاش کن»)', () => {
    expect(plans.length).toBeGreaterThanOrEqual(2);
    expect(plans.length).toBeLessThanOrEqual(NIGHTLY_MAX_PAGES);
    expect(layoutNightlyImage(input, false).height).toBeGreaterThan(NIGHTLY_SINGLE_PAGE_MAX); // ورودی واقعاً بلند است
  });

  test('هیچ صفحه‌ای از سقف فرست‌پذیری بله بلندتر نیست و هر صفحه معنادار است', () => {
    for (const plan of plans) {
      expect(plan.height).toBeLessThanOrEqual(NIGHTLY_IMG_MAX_H);
      expect(plan.height).toBeGreaterThanOrEqual(640);
      expect(plan.sections.length).toBeGreaterThan(0);
    }
  });

  test('بهینه‌سازی خوانایی — چیدمان برنده صفحات کوتاه می‌چیند (متن مؤثر پس از سقف ~۱۲۸۰px بزرگ‌تر)', () => {
    // ورودی واقع‌نمای سنگین این تست (رویدادهای ۴خطی) در سقف ~۲۴۰۰px جا می‌شود — بهینه‌ساز fs/maxH
    // بهترین بسته‌بندی موجود را برمی‌گزیند و هرگز به چیدمان قدیمِ ~۵۵۰۰px تک‌صفحه‌ای برنمی‌گردد
    for (const plan of plans) {
      expect(plan.height).toBeLessThanOrEqual(2500);
    }
    expect(plans[0]!.compact).toBe(true); // فونت ۲۴ با صفحهٔ کوتاه‌تر از فونت ۲۶ با صفحهٔ بلند می‌برد
    // نسبت خوانایی مؤثر (fs/بلندترین صفحه) از تک‌صفحهٔ قدیمیِ همین ورودی بهتر است — معیار خودِ بهینه‌ساز
    const legacyH = layoutNightlyImage(input, false).height;
    expect(legacyH).toBeGreaterThan(4000); // ورودی واقعاً بلند است
    expect(24 / Math.max(...plans.map((pl) => pl.height))).toBeGreaterThan(26 / legacyH);
  });

  test('هیچ خط و شماره‌ای گم نمی‌شود — اتحاد خطوط صفحات == چیدمان یک‌صفحه‌ایِ همان مود', () => {
    const full = layoutNightlyImage(input, plans[0]!.compact).sections.flatMap((s) => s.lines);
    const across = plans.flatMap((pl) => pl.sections.flatMap((s) => s.lines));
    expect(across.join('\n')).toBe(full.join('\n'));
    const numsAcross = plans.flatMap((pl) => pl.sections.flatMap((s) => s.nums || []));
    expect(numsAcross).toEqual(Array.from({ length: 30 }, (_, i) => faDigits(String(i + 1))));
  });

  test('شمارهٔ رویدادها در صفحهٔ ادامه ادامه دارد — نخستین رویداد صفحهٔ دوم، ادامهٔ صفحهٔ نخست است', () => {
    const numsAcross = plans.flatMap((pl) => pl.sections.flatMap((s) => s.nums || []));
    expect(numsAcross).toEqual(Array.from({ length: 30 }, (_, i) => faDigits(String(i + 1)))); // پیوستگی شماره‌ها روی همهٔ صفحات
    const firstEventsPageIdx = plans.findIndex((pl) => pl.sections.some((s) => s.key === 'events'));
    expect(firstEventsPageIdx).toBe(0); // رویدادها از جلد شروع می‌شوند
    const cont = plans[firstEventsPageIdx + 1]!;
    const eventsSection = cont.sections.find((s) => s.key === 'events')!;
    expect(eventsSection.nums![0]).not.toBe('۱'); // صفحهٔ دوم از ۱ شروع نمی‌شود
    expect(eventsSection.numAt[0]).toBe(0); // خط شروع نخستین رویدادِ صفحه، خط نخست پنل است
  });

  test('برچسب ادامه + سربرگ ادامه + پانوشت شمارهٔ صفحه', () => {
    const last = plans[plans.length - 1]!;
    expect(last.cover).toBe(false);
    expect(last.pageLabel).toBe(`صفحهٔ ${faDigits(String(plans.length))} از ${faDigits(String(plans.length))}`);
    expect(plans[1]!.pageLabel).toBe(`صفحهٔ ۲ از ${faDigits(String(plans.length))}`);
    const contSection = plans[1]!.sections.find((s) => s.label.includes('(ادامه)'));
    expect(contSection).toBeDefined();
    expect(contSection!.label).toContain('رویدادهای امروز');
  });
});

// ---------- SVG صفحات ----------

describe('makeNightlyImagePageSvg — سربرگ و پانوشت چندصفحه‌ای', () => {
  const p = parseNightlySections(fullAnalysis());
  const input = imageInput(p.sections, p.title);
  const plans = planNightlyPages(input);
  const svgs = plans.map((plan) => makeNightlyImagePageSvg(input, plan));

  test('جلد: خط «در N صفحه»؛ ادامه: «ادامهٔ جمع‌بندی شبانهٔ رصدبان» + برند چندصفحه‌ای + شمارهٔ صفحه', () => {
    expect(svgs[0]).toContain(`در ${faDigits(String(plans.length))} صفحه`);
    expect(svgs[0]).toContain('جمع‌بندی، یکپارچه‌سازی و تحلیل کل اخبار امروز');
    expect(svgs[0]).not.toContain('در یک صفحه');
    expect(svgs[1]).toContain('ادامهٔ جمع‌بندی شبانهٔ رصدبان');
    expect(svgs[1]).toContain('رصدبان • جمع‌بندی شبانهٔ چندصفحه‌ای');
    expect(svgs[1]).toContain('صفحهٔ ۲ از');
    expect(svgs[0]).toContain('جمع‌بندی شبانهٔ رصدبان —');
  });

  test('شمارهٔ رویداد «۷.» در SVG صفحهٔ دوم می‌آید (شمارهٔ مدل حفظ شده)', () => {
    const contEvents = plans[1]!.sections.find((s) => s.key === 'events')!;
    expect(svgs[1]).toContain(contEvents.nums![0]! + '.');
    expect(svgs[1]).toContain('fill="#16a34a"'); // تیک قطعی سبز — هر ۳ رویداد اول هر تکه ✅ دارند
  });

  test('تک‌صفحهٔ کلاسیک — خروجی makeNightlyImageSvg با رفتار ۲۳ دسامبر یکسان می‌ماند', () => {
    const short = parseNightlySections([
      '🧭 روز آرام',
      '',
      '📊 پانورامای امروز',
      'روز با خبر مذاکرات مسقط گذشت.',
      '',
      '🗂 رویدادهای امروز',
      `۱. ✅ ${FA_EVENT_TMPL(1)}`,
      '۲. دلار ثابت ماند.',
    ].join('\n'));
    const svg = makeNightlyImageSvg(imageInput(short.sections, short.title, 2));
    expect(svg).toContain('جمع‌بندی، یکپارچه‌سازی و تحلیل کل اخبار امروز — در یک صفحه');
    expect(svg).toContain('رصدبان • جمع‌بندی شبانهٔ یک‌صفحه‌ای');
    expect(svg).not.toContain('صفحهٔ');
  });

  test('بدون NaN، بدون گلیف ایموجی، بدون پانوشت حافظه 🧷 — روی همهٔ صفحات', () => {
    for (const svg of svgs) {
      expect(svg).not.toContain('NaN');
      expect(svg).not.toContain('✅');
      expect(svg).not.toContain('خلاصهٔ حافظه');
      expect(svg).not.toContain('🧷');
    }
  });
});

// ---------- بسته‌بندی تکه‌ها ----------

describe('packNightlyBlocks — بسته‌بندی حریصانه با ادغام تکه‌های هم‌کلید', () => {
  test('تکه‌های پشت‌سرهم هم‌کلید در یک پنل ادغام می‌شوند (بدون برچسب تکراری)', () => {
    const p = parseNightlySections(fullAnalysis());
    const blocks = nightlyBlocksOf(imageInput(p.sections, p.title), false);
    // تکه‌های رویداد پشت‌سرهم‌اند — بسته‌بندی با بودجهٔ بزرگ همه در یک صفحه جا می‌شود
    const pages = packNightlyBlocks(blocks, 8000, 228, false);
    expect(pages.length).toBe(1);
    const eventsBlocks = pages[0]!.filter((b) => b.key === 'events');
    expect(eventsBlocks.length).toBeGreaterThan(1); // چند تکهٔ رویداد پشت‌سرهم
  });

  test('تکهٔ تنها که از بودجه بلندتر است، تنها صفحه‌اش می‌شود — هیچ تکه‌ای ناپدید نمی‌شود', () => {
    const p = parseNightlySections(fullAnalysis());
    const blocks = nightlyBlocksOf(imageInput(p.sections, p.title), false);
    const pages = packNightlyBlocks(blocks, 800, 228, false);
    const all = pages.flat();
    expect(all.length).toBe(blocks.length);
    expect(pages.length).toBeGreaterThan(3); // بودجهٔ کوچک → صفحات بیشتر (بعداً با نردبان اصلاح می‌شود)
  });

  test('nightlyBlocksOf — رویدادها به تکه‌های ≤۴ رویداد خرد می‌شوند؛ شمارهٔ مدل حفظ می‌شود', () => {
    const p = parseNightlySections(fullAnalysis());
    const blocks = nightlyBlocksOf(imageInput(p.sections, p.title), false);
    const eventsBlocks = blocks.filter((b) => b.key === 'events');
    expect(eventsBlocks.length).toBe(Math.ceil(30 / NIGHTLY_EVENTS_PER_BLOCK));
    for (const b of eventsBlocks) expect(b.nums.length).toBeLessThanOrEqual(NIGHTLY_EVENTS_PER_BLOCK);
    expect(eventsBlocks[0]!.nums[0]).toBe('۱');
    expect(eventsBlocks[1]!.nums[0]).toBe(faDigits(String(NIGHTLY_EVENTS_PER_BLOCK + 1))); // «۷»
    // صف دیگر با همان هندسهٔ چیدمان یک‌صفحه‌ای هم‌ارز است
    const layout = layoutNightlyImage(imageInput(p.sections, p.title), false);
    const layoutEvents = layout.sections.find((s) => s.key === 'events')!;
    const blockLines = eventsBlocks.flatMap((b) => b.lines);
    expect(blockLines.join('\n')).toBe(layoutEvents.lines.join('\n'));
  });
});

// ---------- رندر واقعی ----------

describe('renderNightlyImagePagesPng — رندر واقعی PNG با تراکم بالا', () => {
  test('تحلیل کامل → ۲-۳ PNG؛ تراکم ۲-۳× (متن برداری تار نمی‌شود)؛ در سقف بله', async () => {
    const p = parseNightlySections(fullAnalysis());
    const cards = await renderNightlyImagePagesPng(imageInput(p.sections, p.title));
    expect(cards).not.toBeNull();
    expect(cards!.length).toBeGreaterThanOrEqual(2);
    expect(cards!.length).toBeLessThanOrEqual(3);
    for (const card of cards!) {
      expect(card.width % 1080).toBe(0); // مضرب تراکم از عرض ۱۰۸۰
      expect(card.width + card.height).toBeLessThanOrEqual(9800);
      expect(card.png.length).toBeGreaterThan(5000);
      // تراکم ≥ ۲× — عرض PNG ≥ ۲۱۶۰ یعنی متن با زوم شارپ می‌ماند
      expect(card.width).toBeGreaterThanOrEqual(2160);
    }
  });

  test('تحلیل کوتاه → تک‌PNG با همان قرارداد پیشین', async () => {
    const short = parseNightlySections([
      '🧭 روز آرام',
      '',
      '📊 پانورامای امروز',
      'روز با خبر مذاکرات مسقط گذشت.',
      '',
      '🗂 رویدادهای امروز',
      `۱. ✅ ${FA_EVENT_TMPL(1)}`,
      '۲. دلار ثابت ماند.',
    ].join('\n'));
    const cards = await renderNightlyImagePagesPng(imageInput(short.sections, short.title, 2));
    expect(cards).not.toBeNull();
    expect(cards!.length).toBe(1);
    expect(cards![0]!.width % 1080).toBe(0);
    const single = await renderNightlyImagePng(imageInput(short.sections, short.title, 2));
    expect(single!.width).toBe(cards![0]!.width); // همان مسیر قدیمی برای تک‌صفحه
    expect(single!.height).toBe(cards![0]!.height);
  });
});

// ---------- سیم‌کشی bot.ts و پرامپت ----------

describe('سیم‌کشی bot.ts — ارسال صفحات + آینهٔ ایتا + خلاصهٔ صادقانه', () => {
  test('حلقهٔ ارسال صفحات به همهٔ مقصدها + تنفس بین صفحات + آینهٔ ایتا برای هر صفحه', () => {
    expect(SRC).toContain('renderNightlyImagePagesPng({');
    expect(SRC).toContain('for (let pi = 0; pi < cards.length; pi++)');
    expect(SRC).toContain("sendBalePhotoBytes(CFG.token, t, card.png, `raadban-nightly-${pi + 1}.png`, pageCap)");
    expect(SRC).toContain('await sleep(500); // تنفس بین صفحات');
    expect(SRC).toContain("mirrorEitaaFile(cards[pi]!.png, `raadban-nightly-${pi + 1}.png`");
    expect(SRC).toContain('summary.nightlyPages = cards?.length ?? 0;');
    expect(SRC).toContain('ادامهٔ جمع‌بندی شبانهٔ رصدبان — صفحهٔ');
  });

  test('پشتیبان صادقانهٔ متنی دست‌نخورده ماند — شکست رندر هیچ تحلیلی نمی‌کشد', () => {
    expect(SRC).toContain('پشتیبان صادقانه؛ هیچ بریدگی');
    expect(SRC).toContain('chunkHourlyMessage(`${header}' + String.fromCharCode(92) + 'n' + String.fromCharCode(92) + 'n${finalBody}`, 3300)');
  });

  test('پرامپت شبانه — سقف صفحات واقعی را اعلام می‌کند (نه «یک» صفحه)', () => {
    expect(NIGHTLY_SRC).toContain('این گزارش در یک تا سه صفحهٔ تصویری ۱۰۸۰px منتشر می\u200cشود');
    expect(NIGHTLY_SRC).not.toContain('در «یک» صفحهٔ تصویری');
    expect(NIGHTLY_SRC).toContain('صفحهٔ تصویری');
  });
});
