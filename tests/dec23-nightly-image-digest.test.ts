/**
 * تست‌های «جمع‌بندی شبانهٔ یک‌صفحه‌ای تصویری» — خواستهٔ کاربر (۲۳ دسامبر ۲۰۲۶):
 * «الان بسته خبری رصد بان منتشر شد، توش خبر آخر زده با نزدیک شدن به شب چله ... یعنی خبرش
 * مال چند روز پیشه!! کلا بسته خبری رو حذف کن، بجاش ساعت ده هر شب کل اخبارهای ارسالی اون روز
 * رو در یک صفحه جمع بندی، یکپارچه و تحلیل کن در قالب یه عکس»
 * پوشش:
 *  • پارس بخش‌های تحلیل (🧭/📊/🗂/…/🗞) + حذف پانوشت 🧷 + ضدتکرارِ برچسب-به‌بدنه
 *  • خطوط رویداد: شماره + تیک ✅ (تطبیق اجباری) → نشان گرافیکی
 *  • چیدمان یک‌صفحه‌ای: قد ≤ سقف فرست‌پذیری بله برای تحلیل واقع‌نمای ۵۲۰۰نویسه‌ای
 *  • SVG: سربرگ شبانه + بخش‌ها + تاریخ + بدون گلیف ایموجی/پانوشت حافظه؛ رندر واقعی PNG
 *  • حذف کامل بستهٔ خبری: درین صف بدون انتشار + خلاصهٔ سحرگاهی + اسلات ۱۰دقیقه‌ای ژئو
 *  • جایگزین ۲۲:۰۰: NIGHTLY_HOURS='22:00' + GEO_HOURS='none' + جمع‌آوری هرچرخه‌ای ژئو
 * اجرا: bun test tests/dec23-nightly-image-digest.test.ts
 */
import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import {
  parseNightlySections,
  parseNightlyEventLines,
  cleanNightlyLine,
  layoutNightlyImage,
  pickNightlyLayout,
  nightlyNaturalHeight,
  makeNightlyImageSvg,
  renderNightlyImagePng,
  NIGHTLY_IMG_MAX_H,
  NIGHTLY_IMG_W,
  NIGHTLY_SECTION_SPECS,
  type NightlyImageInput,
  type NightlySection,
} from '../bot/nightly-image';
import { tripleDateOf } from '../bot/calendar';

const SRC = readFileSync(resolvePath(import.meta.dir, '../bot/bot.ts'), 'utf8');
const YML = readFileSync(resolvePath(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');
const NIGHTLY_SRC = readFileSync(resolvePath(import.meta.dir, '../bot/nightly.ts'), 'utf8');
const DATE = tripleDateOf('2026-12-23', 'Asia/Tehran', 'umalqura');

// ---------- کمکی ----------

const FA_EVENT = 'دور سوم مذاکرات غیرمستقیم ایران و آمریکا در مسقط برگزار شد و هر دو طرف ارزیابی مثبت داشتند.';
const FA_EVENT_2 = 'بانک مرکزی نرخ رسمی دلار را ۴۲٬۰۰۰ تومان تثبیت کرد و بازار آزاد با ۴۹٬۲۰۰ تومان بسته شد.';

function fullAnalysis(): string {
  return [
    '🧭 روز مذاکرات غیرمستقیم و فشار انرژی',
    '',
    '📊 پانورامای امروز',
    'روز با خبر مذاکرات مسقط گذشت؛ بازار سرمایه رشد کرد و دلار ثابت ماند.',
    '',
    '🗂 رویدادهای امروز',
    `۱. ✅ ${FA_EVENT} (+۲ منبع دیگر)`,
    `۲. ${FA_EVENT_2}`,
    '۳. زمین‌لرزه ۴٫۸ ریشتری خراسان شمالی بدون خسارت گزارش شد.',
    '',
    '🔗 پیوند رویدادهای امروز',
    '• مذاکرات و بیانیه‌های تل‌آویو دو سر یک ماجرا هستند.',
    '',
    '🧠 تحلیل عمیق',
    '• میانجیگری عمان نشان می‌دهد هر دو طرف به کانال غیرمستقیم وفادارند.',
    '• رشد نماد فولاد پیش‌ران تقاضای منطقه‌ای است.',
    '',
    '📈 روندها و ادامهٔ ماجراها',
    '• ادامهٔ ماجرای مذاکرات از روز ۲۱ دسامبر — دور چهارم هفتهٔ آینده.',
    '',
    '🔮 نتیجه‌گیری',
    '• پیام اصلی امروز ریزش نشدن مذاکرات در برابر فشار لفظی است؛ فردا واکنش رسمی تهران را رصد کنید.',
    '',
    '🗞 منابع: ایرنا، تسنیم، 𝕏 نتانیاهو',
    '',
    '🧷 خلاصهٔ حافظه: مذاکرات مثبت؛ دلار ۴۹٬۲۰۰؛ بورس ۲۴٬۱۲۰.',
  ].join('\n');
}

function imageInput(sections: NightlySection[], title = 'روز مذاکرات', eventsCount = 3): NightlyImageInput {
  return { date: DATE, title, sections, eventsCount, timeLabel: '۲۲:۰۰' };
}

// ---------- پارس بخش‌ها ----------

describe('parseNightlySections — پارس تحلیل شبانه به بخش‌های تصویر', () => {
  test('همهٔ بخش‌های الزامی باز می‌شوند؛ عنوان 🧭 جدا می‌شود؛ منبعِ همان خط می‌ماند', () => {
    const p = parseNightlySections(fullAnalysis());
    expect(p.title).toBe('روز مذاکرات غیرمستقیم و فشار انرژی');
    expect(p.sections.map((s) => s.key)).toEqual(['panorama', 'events', 'links', 'analysis', 'trends', 'conclusion', 'sources']);
    expect(p.sections.find((s) => s.key === 'sources')!.lines.join(' ')).toContain('ایرنا');
  });

  test('برچسب بخش هرگز به‌عنوان اولین خط بدنه تکرار نمی‌شود (نشت خط نشان)', () => {
    const p = parseNightlySections(fullAnalysis());
    for (const s of p.sections) {
      expect(s.lines[0] !== s.label).toBe(true);
    }
    expect(p.sections.find((s) => s.key === 'events')!.lines.length).toBe(3);
  });

  test('پانوشت 🧷 حافظه از تصویر حذف می‌شود (سوخت شب‌های بعد — هرگز روی صفحه نمی‌آید)', () => {
    const p = parseNightlySections(fullAnalysis());
    expect(JSON.stringify(p.sections)).not.toContain('خلاصهٔ حافظه');
    expect(p.title).not.toContain('خلاصهٔ حافظه');
  });

  test('خروجی بدون ساختار → یک بخش «گزارش شبانه» صادقانه (سپر ضد‌گم‌شدن)', () => {
    const p = parseNightlySections(`${FA_EVENT} ${FA_EVENT_2}`);
    expect(p.sections.length).toBe(1);
    expect(p.sections[0]!.key).toBe('report');
    expect(p.sections[0]!.label).toBe('گزارش شبانه');
    expect(p.sections[0]!.lines.length).toBeGreaterThan(0);
  });

  test('ایموجی‌های بدنه در لایهٔ چیدمان پاک می‌شوند (فونت سرور گلیف ندارد)؛ تیک ✅ زنده می‌ماند', () => {
    const p = parseNightlySections('🗂 رویدادهای امروز\n۱. ✅ خبر تأییدشده 🚨');
    // خط خام — تیک و ایموجی هنوز هست؛ پاک‌سازی نهایی در چیدمان
    expect(p.sections[0]!.lines[0]).toContain('✅');
    expect(cleanNightlyLine(p.sections[0]!.lines[0]!)).not.toContain('✅');
    expect(cleanNightlyLine(p.sections[0]!.lines[0]!)).not.toContain('🚨');
  });
});

describe('parseNightlyEventLines — شماره و تیک قطعی', () => {
  test('شمارهٔ فارسی + تیک ✅ (تطبیق اجباری) → نشان گرافیکی tick=true؛ ✅ از متن پاک', () => {
    const ev = parseNightlyEventLines([`۱. ✅ ${FA_EVENT}`, `۲. ${FA_EVENT_2}`]);
    expect(ev.length).toBe(2);
    expect(ev[0]!.tick).toBe(true);
    expect(ev[1]!.tick).toBe(false);
    expect(ev[0]!.text).not.toContain('✅');
    expect(ev[0]!.text).toContain('مسقط');
  });

  test('بدون شماره — شمار جایگاه شماره می‌شود (نمایش ترتیبی قطعی)', () => {
    const ev = parseNightlyEventLines([FA_EVENT, FA_EVENT_2]);
    expect(ev[0]!.num).toBe('۱');
    expect(ev[1]!.num).toBe('۲');
  });
});

// ---------- چیدمان یک‌صفحه‌ای ----------

describe('layoutNightlyImage — یک صفحه برای کل روز', () => {
  test('تحلیل واقع‌نمای کامل در «یک» صفحه جا می‌شود (سقف فرست‌پذیری بله)', () => {
    const p = parseNightlySections(fullAnalysis());
    const h = nightlyNaturalHeight(imageInput(p.sections, p.title));
    expect(h).toBeGreaterThan(1000); // محتوای معنادار
    expect(h).toBeLessThanOrEqual(NIGHTLY_IMG_MAX_H);
  });

  test('متن خارج از سقف پرامپت (~۱۳هزار نویسه — دفاعی) هم یک‌صفحه می‌ماند — فشردهٔ خودکار', () => {
    const long: NightlySection[] = [
      { key: 'panorama', label: 'پانورامای امروز', lines: ['روز پررویداد ' + 'خیلی '.repeat(200)] },
      { key: 'events', label: 'رویدادهای امروز', lines: Array.from({ length: 56 }, (_, i) => `${i + 1}. ${FA_EVENT} ادامهٔ بلند برای آزمون فشردگی خودکار صفحه.`) },
      { key: 'analysis', label: 'تحلیل عمیق', lines: Array.from({ length: 12 }, () => '• تحلیل محوری ' + 'مفصل '.repeat(40)) },
    ];
    const layout = pickNightlyLayout(imageInput(long));
    expect(layout).not.toBeNull();
    expect(layout!.height).toBeLessThanOrEqual(NIGHTLY_IMG_MAX_H);
    expect(layout!.compact).toBe(true); // فشرده فعال شد
  });

  test('قد صفحه با محتوا رشد می‌کند و هرگز از کف ۶۴۰ کوتاه‌تر نمی‌شود', () => {
    const tiny = layoutNightlyImage(imageInput([{ key: 'panorama', label: 'پانورامای امروز', lines: ['یک خط.'] }]));
    const big = layoutNightlyImage(imageInput(parseNightlySections(fullAnalysis()).sections));
    expect(tiny.height).toBeGreaterThanOrEqual(640);
    expect(big.height).toBeGreaterThan(tiny.height);
  });

  test('عرض صفحه ۱۰۸۰ — همان عرض ثابت همهٔ کارت‌های رصدبان', () => {
    expect(NIGHTLY_IMG_W).toBe(1080);
  });
});

// ---------- SVG ----------

describe('makeNightlyImageSvg — صفحهٔ شبانهٔ سرمه‌ای-طلایی', () => {
  test('سربرگ + عنوان + تاریخ سه‌گانه + برچسب همهٔ بخش‌ها + پانوشت آماری', () => {
    const p = parseNightlySections(fullAnalysis());
    const svg = makeNightlyImageSvg(imageInput(p.sections, p.title));
    expect(svg).toContain(p.title.slice(0, 20));
    expect(svg).toContain(DATE.shamsi.replace(/\s/g, ' '));
    expect(svg).toContain('جمع‌بندی شبانهٔ رصدبان');
    for (const spec of NIGHTLY_SECTION_SPECS) {
      expect(svg).toContain(p.sections.find((s) => s.key === spec.key)!.label);
    }
    expect(svg).toContain('۳ رویداد امروز');
  });

  test('تیک قطعی به نشان گرافیکی سبز می‌شود؛ شمارهٔ رویداد در ستون راست', () => {
    const p = parseNightlySections(fullAnalysis());
    const svg = makeNightlyImageSvg(imageInput(p.sections, p.title));
    expect(svg).toContain('fill="#16a34a"'); // دایرهٔ تیک
    expect(svg).not.toContain('✅'); // گلیف ایموجی هرگز روی متن تصویر نیست
  });

  test('بدون NaN و بدون پانوشت حافظه 🧷', () => {
    const p = parseNightlySections(fullAnalysis());
    const svg = makeNightlyImageSvg(imageInput(p.sections, p.title));
    expect(svg).not.toContain('NaN');
    expect(svg).not.toContain('خلاصهٔ حافظه');
  });

  test('پشتیبان بدون ساختار — کل متن صادقانه در یک بخش', () => {
    const svg = makeNightlyImageSvg(imageInput([{ key: 'report', label: 'گزارش شبانه', lines: [FA_EVENT] }]));
    expect(svg).toContain('گزارش شبانه');
    expect(svg).toContain('مسقط');
  });
});

describe('renderNightlyImagePng — رندر واقعی', () => {
  test('PNG یک‌صفحه‌ای رندر می‌شود: ابعاد در سقف بله + حجم معنادار', async () => {
    const p = parseNightlySections(fullAnalysis());
    const card = await renderNightlyImagePng(imageInput(p.sections, p.title));
    expect(card).not.toBeNull();
    expect(card!.width + card!.height).toBeLessThanOrEqual(9800);
    expect(card!.png.length).toBeGreaterThan(5000);
    expect(card!.width % 1080).toBe(0); // مضرب تراکم از عرض ۱۰۸۰
  });
});

// ---------- حذف بستهٔ خبری + جایگزین ۲۲:۰۰ — سیم‌کشی bot.ts و ورک‌فلو ----------

describe('حذف کامل بستهٔ خبری (۲۳ دسامبر) — «کلا بسته خبری رو حذف کن»', () => {
  test('اخبار ده‌دقیقه‌ای تصویری بازگشت (۲۵ دسامبر) — اسلات/گیت/داوری زنده؛ درین‌صف حذف', () => {
    expect(SRC).not.toContain('درین صف انتشار بدون انتشار'); // بلوک «مصرف بی‌انتشار» حذف شد
    expect(SRC).toContain('queue.length = 0'); // بازسازی صادقانهٔ صف پس از تحویل
    expect(SRC).toContain('const newsSlotKey = dailyCapReached');
    expect(SRC).toContain('if (newsGate &&');
    expect(SRC).toContain('runImportanceJury(newsBudget.send');
    expect(SRC).toContain('اخبار ده‌دقیقه‌ای تصویری — بازگشت (۲۵ دسامبر');
  });

  test('خلاصهٔ سحرگاهی حذف شد (جزو خانوادهٔ بستهٔ خبری)؛ توییت‌های شبِ مانده می‌مانند', () => {
    expect(SRC).not.toContain('await runDawnSummary(');
    expect(SRC).not.toContain('export async function runDawnSummary');
    expect(SRC).toContain('توییتهای شبِ مانده');
    expect(SRC).toContain('خلاصهٔ سحرگاهی ۰۵:۳۰ حذف شد');
  });

  test('اسلات تحلیل ژئو ۲۲:۰۰ حذف از main؛ جایگزین: جمع‌آوری هرچرخه‌ای کانال‌ها به آرشیو', () => {
    expect(SRC).not.toContain('else await runGeoAnalysis({ state, summary, dryRun: false');
    expect(SRC).toContain('await collectGeoPoolEvents({ state, summary });');
    expect(SRC).toContain('export async function collectGeoPoolEvents');
    // کانال‌های چپ و راست هر چرخه به آرشیو روز می‌روند — سوخت جمع‌بندی ۲۲:۰۰
    expect(SRC).toContain('آرشیو روزانه از کانال‌های چپ و راست: +');
  });

  test('ورک‌فلو — جمع‌بندی ۲۲:۰۰ + اخبار ده‌دقیقه‌ای؛ سحرگاهی/ژئوِ متنی حذف', () => {
    expect(YML).toContain("NIGHTLY_HOURS: '22:00'");
    expect(YML).toContain("GEO_HOURS: 'none'");
    expect(YML).not.toContain("DAWN_SUMMARY_HHMM: '");
    expect(YML).toContain("NEWS_SLOT_MINUTES: '10'"); // بازگشت ۲۵ دسامبر — حذفِ ۲۳ دسامبر اشتباه بود
  });

  test('پرامپت شبانه — صفحهٔ تصویری + تضاد دو طیف چپ/راست (میراث ژئو)', () => {
    expect(NIGHTLY_SRC).toContain('صفحهٔ تصویری');
    expect(NIGHTLY_SRC).toContain('کانال‌های چپ و راست (ایتا/تلگرام — بخش رصد دو طیف)');
    expect(NIGHTLY_SRC).toContain('تضاد روایت را کوتاه در همان مورد بیاورید');
  });
});

// ---------- runNightlyAnalysis — انتشار تصویری ----------

describe('runNightlyAnalysis — جمع‌بندی ۲۲:۰۰ در قالب یک عکس', () => {
  test('رندر چندصفحه‌ای (۱ ژانویهٔ ۲۰۲۷) + ارسال عکس‌ها + آینهٔ ایتا + پشتیبان صادقانهٔ متنی', () => {
    expect(SRC).toContain('renderNightlyImagePagesPng({');
    expect(SRC).toContain("sendBalePhotoBytes(CFG.token, t, card.png, `raadban-nightly-${pi + 1}.png`");
    expect(SRC).toContain("mirrorEitaaFile(cards[pi]!.png, `raadban-nightly-${pi + 1}.png`");
    expect(SRC).toContain('پشتیبان صادقانه؛ هیچ بریدگی');
  });

  test('پیکرهٔ شبانه — روایت زمانی از آغاز روز + گیت اهمیت + سقف ۱۲۰ رویداد', () => {
    expect(SRC).toContain('hourlyItems.sort((a, b) => Date.parse(a.at || \'\') - Date.parse(b.at || \'\'));');
    expect(SRC).toContain('گیت اهمیت پیکرهٔ شبانه');
    expect(SRC).toContain('buildHourlyCorpus(merged, 120, 380)');
  });

  test('مصرف آرشیو روز + حافظهٔ شبانه + خلاصهٔ روزانهٔ تحلیل (سوفت دوره‌ای) — همه بعد از ارسال موفق', () => {
    expect(SRC).toContain('state.dailyPool = [];');
    expect(SRC).toContain('appendNightlyAnalysis(history, {');
    expect(SRC).toContain("upsertAnalysisDigest(state.analysisDigests, 'D', p.dateKey, dayDigest)");
  });

  test('اسلات پیش‌فرض ۲۲:۰۰ تهران — «ساعت ده هر شب»', () => {
    expect(SRC).toContain("parseSlots(process.env.NIGHTLY_HOURS, '22:00')");
  });
});
