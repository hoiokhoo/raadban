/**
 * خواستهٔ کاربر — ۱ دسامبر ۲۰۲۶ (نوبت دوم):
 * ۱) «از ساعت ۲۴ الی ۶ صبح بجز اخبار خاصی که بعدا میگم هیچ خبری ارسال نشه بلکه کل اخبار
 *    مابین این ساعات جمع آوری ،خلاصه ،وتحلیل و ۵ و۳۰ هرصبح در قالب یک پیام با عنوان خلاصه
 *    اخبار سحرگاهی ارائه بشه در ربات»
 * ۲) «اخباری که شامل کلمات موشک، انفجار، انهدام ، هوافضا ،جنگ ،هرمز ،بمب ،mq9 , جنگنده،
 *    پهپاد باشه به عنوان اخبار خاص فوری و با آلارم نارنجی گردان بلافاصله بعد از انتشار در
 *    هر کانال یا سایت ، و بعد از تکراری زدایی بازنشر بشن»
 * ۳) «الآن دوتا نقشه هواشناسی داریم یکیش خامه ،اونو حذف کن» — گیف پیش‌بینی ۲۴ساعتهٔ
 *    خودساخت حذف؛ رادار واقعی RainViewer می‌ماند. ← تصحیح ۲ دسامبر: برعکس بود! گیف پیش‌بینی ۲۴ساعته (نقشهٔ رادار هواشناسی) بازگشت؛ رادار خام RainViewer حذف شد.
 *
 * پوشش: گیت کلیدواژهٔ جنگ (FA/AR/EN/HE + مثبت/منفی کاذب) + هندسهٔ ساعت سکوت/اسلات سحرگاهی
 * + پیکرهٔ سحرگاهی + کارت «اخبار جنگ» قرمز ثابت (SVG/PNG — بدون نسخهٔ متحرک) + آلارم قرمز
 * ثابت مستقل + یکپارچگی خط لوله. (۳ دسامبر: «عنوان خبر خاص رو عوض کن بزار اخبار جنگ»)
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  isWarNewsText,
  makeWarAlarmSvg,
  renderWarAlarmPng,
} from '../bot/breaking';
import {
  breakingBatchCardHeight,
  makeWarBatchSvg,
  renderWarBatchCardPng,
} from '../bot/news-card';
import { tripleDateOf } from '../bot/calendar';
import { renderDensityFor } from '../bot/render-scale';
import { isQuietHour, dueDawnKey, dawnCorpus } from '../bot/bot';

const DATE = tripleDateOf('2026-12-01', 'Asia/Tehran', 'umalqura');

describe('گیت خبر خاص — کلیدواژه‌های نظامی (خواستهٔ ۱ دسامبر)', () => {
  test('هر ده کلیدواژهٔ فارسی کاربر می‌گیرد + تصرف‌های رایج', () => {
    expect(isWarNewsText('آمریکا موشک‌های جدیدی را به منطقه گسیل داشت')).toBe(true);
    expect(isWarNewsText('انفجار مهیب در شرق بغداد گزارش شده است')).toBe(true);
    expect(isWarNewsText('انهدام یک پهپاد مهاجم توسط پدافند')).toBe(true);
    expect(isWarNewsText('نیروی هوافضای سپاه بیانیه داد')).toBe(true);
    expect(isWarNewsText('وضعیت جنگ در منطقه تشدید شد')).toBe(true);
    expect(isWarNewsText('تنگه هرمز و تهدید بستن آن')).toBe(true);
    expect(isWarNewsText('بمب‌گذاری در مرکز شهر')).toBe(true);
    expect(isWarNewsText('پهپاد شناسایی مرز را رد کرد')).toBe(true);
    expect(isWarNewsText('جنگنده‌های رژیم صهیونیستی')).toBe(true);
    expect(isWarNewsText('پهپاد MQ-9 آمریکا سرنگون شد')).toBe(true); // mq9 لاتین
    expect(isWarNewsText('پهپاد ام‌کیو۹ آمریکا')).toBe(true); // ام‌کیو فارسی
    expect(isWarNewsText('بمباران مواضع دششمند ادامه دارد')).toBe(true); // بمب → بمباران
    expect(isWarNewsText('آزمون موشکی جدید')).toBe(true); // موشک → موشکی
  });

  test('معادل عربی — روی متن خام پیش از ترجمه (رسم‌الخط‌های مختلف)', () => {
    expect(isWarNewsText('إطلاق صاروخ باليستي نحو تل أبيب')).toBe(true); // صاروخ (ي عربی)
    expect(isWarNewsText('انفجار عنيف في ميناء')).toBe(true);
    expect(isWarNewsText('تدمير مستودعات الأسلحة')).toBe(true); // تدمير → تدمیر
    expect(isWarNewsText('القوة الجوفضائية الإيرانية')).toBe(true); // جوفضائي
    expect(isWarNewsText('استمرار الحرب في المنطقة')).toBe(true); // حرب
    expect(isWarNewsText('مضيق هرمز')).toBe(true);
    expect(isWarNewsText('إلقاء قنابل على المواقع')).toBe(true); // قنابل
    expect(isWarNewsText('طائرة مقاتلة أسقطت')).toBe(true); // مقاتلة + أسقطت
    expect(isWarNewsText('تحليق طائرة مسيرة فوق')) .toBe(true); // مسيرة
    expect(isWarNewsText('إسقاط طائرة ام كيو-9')).toBe(true); // ام كيو
  });

  test('معادل انگلیسی و عبری — منابع خارجی خام', () => {
    expect(isWarNewsText('Iran test-fires new ballistic missile')).toBe(true);
    expect(isWarNewsText('Large explosion heard near the strait of Hormuz')).toBe(true);
    expect(isWarNewsText('Israeli warplanes crossed into Lebanese airspace')).toBe(true);
    expect(isWarNewsText('The drone was shot down over the sea')).toBe(true);
    expect(isWarNewsText('MQ-9 Reaper conducted a surveillance flight')).toBe(true);
    expect(isWarNewsText('Aerospace Force unveils new systems')).toBe(true);
    expect(isWarNewsText('Tehran warns of all-out war')).toBe(true);
    expect(isWarNewsText('צה"ל תקף במטוס קרב וכטב"ם בדרום לבנון')).toBe(true); // כטב + מטוס קרב
    expect(isWarNewsText('נערך ניסוי בטיל שיוט')).toBe(true); // טיל
  });

  test('منفی‌های کاذب — جنگل/مسیر/حوادث عادی هرگز آلارم نارنجی نمی‌سازند', () => {
    expect(isWarNewsText('کاشت نهال در جنگل‌های شمال انجام شد')).toBe(false); // جنگل ≠ جنگ
    expect(isWarNewsText('مسیر تازه‌ای برای صادرات میوه باز شد')).toBe(false); // مسیر ≠ مسیرة
    expect(isWarNewsText('The economy grew 2% this quarter')).toBe(false);
    expect(isWarNewsText('بازار سرمایه امروز با رشد ملایم همراه بود')).toBe(false);
    expect(isWarNewsText('ثبت‌نام اعتکاف استانی آغاز شد')).toBe(false);
    expect(isWarNewsText('')).toBe(false);
    expect(isWarNewsText('   ')).toBe(false);
  });

  test('استقلال از گیت قرمز — خاص بدون خط قرمز ایران هم می‌گیرد؛ قرمز بدون خاص هم می‌ماند', () => {
    // خاصِ بی‌ایران: موشک بدون واژهٔ جنگ/ایران — نارنجی می‌شود (قرمز نمی‌شد)
    expect(isWarNewsText('آزمون موشکی کره شمالی')).toBe(true);
    // قرمزِ بی‌خاص: ایران بدون کلیدواژهٔ نظامی — فقط مسیر قرمزِ توییت، نه نارنجی خبر
    expect(isWarNewsText('بیانیهٔ رهبر انقلاب دربارهٔ اقتصاد مقاومتی')).toBe(false);
  });
});

describe('ساعت سکوت — هندسهٔ خالص (۲۴ تا ۶)', () => {
  test('مرزهای بازهٔ ۰-۶', () => {
    expect(isQuietHour(0, 0, 6)).toBe(true); // نیمه‌شب
    expect(isQuietHour(5 * 60 + 59, 0, 6)).toBe(true); // ۰۵:۵۹
    expect(isQuietHour(6 * 60, 0, 6)).toBe(false); // ۰۶:۰۰ — پایان
    expect(isQuietHour(23 * 60 + 59, 0, 6)).toBe(false); // ۲۳:۵۹ شب قبل
    expect(isQuietHour(12 * 60, 0, 6)).toBe(false); // ظهر
  });

  test('بازهٔ عبوری از نیمه‌شب (مثلاً ۲۲ تا ۶) و خاموشی', () => {
    expect(isQuietHour(23 * 60, 22, 6)).toBe(true);
    expect(isQuietHour(3 * 60, 22, 6)).toBe(true);
    expect(isQuietHour(21 * 60, 22, 6)).toBe(false);
    expect(isQuietHour(6 * 60, 22, 6)).toBe(false);
    expect(isQuietHour(0, 5, 5)).toBe(false); // برابری = خاموش
  });
});

describe('اسلات خلاصهٔ سحرگاهی — پنجرهٔ [۰۵:۳۰، ۰۶:۰۰)', () => {
  const parts = (hh: number, mm: number) => ({ dateKey: '2026-12-01', minutes: hh * 60 + mm });

  test('پیش از ۰۵:۳۰ نمی‌رود؛ در پنجره آتش می‌شود؛ پس از ۰۶:۰۰ هرگز', () => {
    expect(dueDawnKey(parts(4, 0), '05:30', 6)).toBeNull();
    expect(dueDawnKey(parts(5, 29), '05:30', 6)).toBeNull();
    expect(dueDawnKey(parts(5, 30), '05:30', 6)).toBe('2026-12-01T05:30');
    expect(dueDawnKey(parts(5, 59), '05:30', 6)).toBe('2026-12-01T05:30');
    expect(dueDawnKey(parts(6, 0), '05:30', 6)).toBeNull(); // پنجره گذشت — اسلات‌های عادی می‌گیرند
    expect(dueDawnKey(parts(14, 0), '05:30', 6)).toBeNull(); // بعدازظهر هرگز
  });

  test('ضدتکرار روزانه — اسلات انجام‌شده همان روز دیگر نمی‌رود', () => {
    expect(dueDawnKey(parts(5, 40), '05:30', 6, '2026-12-01T05:30')).toBeNull();
    expect(dueDawnKey(parts(5, 40), '05:30', 6, '2026-11-30T05:30')).toBe('2026-12-01T05:30'); // دیروز
  });

  test('پیکربندی خراب (اسلات پس از پایان سکوت) هرگز آتش نمی‌شود', () => {
    expect(dueDawnKey(parts(7, 0), '07:30', 6)).toBeNull();
    expect(dueDawnKey(parts(9, 0), '07:30', 6)).toBeNull();
  });
});

describe('پیکرهٔ سحرگاهی — dawnCorpus خالص', () => {
  test('خبر (تگ‌زدایی) + توییت با نام + نشان فوری؛ ترتیب صف حفظ؛ سقف اقلام', () => {
    const news = [
      { text: '<b>خبرگزاری تسنیم:</b> نشست شورای امنیت برگزار شد\n\n🖼 عکس خود خبر: https://x/y.png' },
      { text: 'اقتصادآنلاین: نرخ تورم اعلام شد' },
    ];
    const tweets = [
      { text: 'ترامپ دربارهٔ بازارها نوشت', source: '𝕏 Donald Trump', faName: 'دونالد ترامپ' },
      { text: 'بیانیهٔ رهبر انقلاب دربارهٔ ایران', source: '𝕏 Khamenei_ir', faName: 'رهبر انقلاب', urgent: true },
    ];
    const c = dawnCorpus(news, tweets);
    const lines = c.split('\n');
    expect(lines.length).toBe(4);
    expect(lines[0]!).toContain('[1] خبرگزاری تسنیم:'); // منبعِ پیام صف حفظ، تگ/لینک عکس پاک
    expect(lines[0]!).not.toContain('<b>');
    expect(lines[0]!).not.toContain('🖼');
    expect(lines[1]!).toContain('[2] اقتصادآنلاین:');
    expect(lines[2]!).toContain('𝕏 Donald Trump — دونالد ترامپ: ترامپ دربارهٔ بازارها نوشت');
    expect(lines[3]!).toContain('فوری • 𝕏 Khamenei_ir'); // نگه‌داشتهٔ شب فوری — برجسته
    expect(lines[3]!).not.toContain('فوری • 𝕏 Donald Trump');
    // سقف اقلام
    const big = dawnCorpus(Array.from({ length: 90 }, (_, i) => ({ text: `خبر ${i}` })), [], 70, 480);
    expect(big.split('\n').length).toBe(70);
    expect(big).toContain('[70] خبر 69');
    expect(big).not.toContain('خبر 70');
    // تهی
    expect(dawnCorpus([], [])).toBe('');
    expect(dawnCorpus([{ text: '   ' }], [{ text: '' }])).toBe('');
  });
});

describe('کارت اخبار جنگ — قرمز ثابت چندموردی (بدون آلارم متحرک)', () => {
  const ITEMS = [
    { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی موشک دشمن را در آسمان استان هرمز منهدم کرد؛ بقایای آن در حاشیهٔ شهر یافت شد.' },
    { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شده و منابع امنیتی از انهدام یک پهپاد مسلح خبر می‌دهند.' },
    { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در حال رصد جنگنده‌ها و حرکت در تنگه هرمز هستند.' },
  ];

  test('SVG — عنوان «اخبار جنگ»، سربرگ قرمز، زمینهٔ قرمز کم‌رنگ، متن کامل، پانوشت شمارش', () => {
    const svg = makeWarBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).not.toBe('');
    expect(svg).toContain('اخبار جنگ'); // عنوان سربرگ — خواستهٔ ۳ دسامبر
    expect(svg).not.toContain('خبر خاص'); // عنوان قدیمی حذف شد
    expect(svg).toContain('#8f1420'); // گرادیان سربرگ قرمز تیره
    expect(svg).toContain('#fdf1f0'); // زمینهٔ قرمز کم‌رنگ — «پس زمینه قرمز کمرنگ»
    for (const it of ITEMS) {
      expect(svg).toContain(it.source);
      if (it.faName) expect(svg).toContain(it.faName!);
    }
    expect(svg).not.toContain('…'); // هیچ بریدگی
    expect(svg).toContain(`height="${breakingBatchCardHeight(ITEMS)}"`); // هم‌هندسهٔ کارت فوری
    expect(svg).toContain('۳ خبر جنگ در یک بسته'); // پانوشت
    expect(svg).not.toContain('فوری •'); // نشان «فوری •» فقط در پیکرهٔ سحرگاهی است، نه کارت
  });

  test('آلارم ثابت — بدون پرتو چرخان/تپش؛ دو حلقهٔ هشدار ایستا', () => {
    const svg = makeWarBatchSvg({ items: ITEMS, date: DATE });
    // حلقه‌های هشدار ثابت دور گنبد — امضای چراغ گردان «ایستا»
    expect(svg).toContain('stroke="#e5484d"');
    // هیچ پرتوی چرخان (امضای نسخهٔ متحرک) در کارت جنگ نیست
    expect(svg).not.toContain('opacity="0.32');
    expect(svg).not.toContain('beam');
  });

  test('لیست تهی → رشتهٔ خالی؛ مورد تهی نادیده', () => {
    expect(makeWarBatchSvg({ items: [] })).toBe('');
    expect(makeWarBatchSvg({ items: [{ source: 'x', text: ' ' }] })).toBe('');
  });

  test('بدون تاریخ — سربرگ جایگزین «رصدبان — اخبار جنگ»', () => {
    expect(makeWarBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — اخبار جنگ');
  });

  test('PNG واقعی — ابعاد درست × تراکم؛ بیش از سقف → null صادقانه', async () => {
    const card = await renderWarBatchCardPng({ items: ITEMS, date: DATE });
    expect(card).not.toBeNull();
    const scale = renderDensityFor(1080, breakingBatchCardHeight(ITEMS)) / 72;
    expect(card!.width).toBe(Math.round(1080 * scale));
    expect(card!.png.length).toBeGreaterThan(5000);
    expect(card!.png.slice(1, 4).toString('latin1')).toBe('PNG');
    const huge = Array.from({ length: 12 }, () => ({ source: '𝕏 x', text: Array.from({ length: 150 }, (_, i) => `واژه${i}`).join(' ') }));
    expect(breakingBatchCardHeight(huge)).toBeGreaterThan(8720);
    expect(await renderWarBatchCardPng({ items: huge })).toBeNull();
  }, 60_000);
});

describe('آلارم قرمز «ثابت» جنگ — مستقل (بدون گیف متحرک)', () => {
  test('SVG ایستا — عنوان «جنگ»، گنبد قرمز، زمینهٔ قرمز کم‌رنگ، بدون پرتو چرخان', () => {
    const svg = makeWarAlarmSvg();
    expect(svg).toContain('جنگ'); // عنوان قرص
    expect(svg).toContain('#ff3b30'); // گنبد قرمز
    expect(svg).toContain('#fff4f3'); // زمینهٔ قرمز کم‌رنگ روشن
    expect(svg).toContain('stroke="#e5484d"'); // حلقه‌های هشدار ثابت
    expect(svg).not.toContain('<animate'); // هیچ انیمیشنی
    expect(svg).not.toContain('beam'); // هیچ پرتو چرخانی (امضای چراغ گردان متحرک)
  });

  test('رندر واقعی — PNG تک‌ثابت معتبر (نه GIF چندفریمی)', async () => {
    const a = await renderWarAlarmPng();
    expect(a).not.toBeNull();
    expect(a!.png.slice(1, 4).toString('latin1')).toBe('PNG');
    expect(a!.width).toBe(800);
    expect(a!.height).toBe(800);
    expect(a!.png.length).toBeGreaterThan(3000);
  }, 60_000);

  test('نسخهٔ متحرک حذف شد — نه در کارت، نه در آلارم مستقل', () => {
    const nc = readFileSync(resolve(import.meta.dir, '../bot/news-card.ts'), 'utf8');
    const br = readFileSync(resolve(import.meta.dir, '../bot/breaking.ts'), 'utf8');
    expect(nc).not.toContain('renderSpecialBatchCardGif');
    expect(nc).not.toContain('makeSpecialBatchSvg');
    expect(br).not.toContain('makeSpecialGifFrameSvg');
    expect(br).not.toContain('renderSpecialGif');
  });
});

describe('یکپارچگی خط لوله (ساختاری)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
  const yml = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

  test('بستهٔ اخبار جنگ از هر دو خط خبر و توییت — بدون تخلیهٔ صف (صف جنگی حذف شد)', () => {
    const calls = src.match(/await sendWarBatchNow\(/g) ?? [];
    expect(calls.length).toBe(2); // خبر شبانه + توییت شبانه — تخلیهٔ صف وجود ندارد
    expect(src).toContain('warNightNow && ordered.length > 0'); // گیت پنجره در خط خبر
  });

  test('پله‌های فوری/جنگ — جنگ داخل پنجره، قرمز بیرون سکوت، قرمزِ شب به سحرگاهی', () => {
    expect(src).toContain('if (isWarKw && warNightNow) {');
    expect(src).toContain('if (isRed && !quietNow) {');
    expect(src).toContain('await queueRegularTweet(c, fa, orig, true);');
  });

  test('صف جنگ به‌کلی حذف شد — «لازم نیست هیچ خبری رو صف کنی» (۳ دسامبر)', () => {
    expect(src).not.toContain('specialQueue');
    expect(src).not.toContain('trimSpecialQueue');
    expect(src).not.toContain('flushSpecialNightQueue');
  });

  test('ساعت سکوت — اسلات بستهٔ خبر و اطلاعیهٔ فروش گیت سکوت دارند (اسلات بستهٔ توییت حذف شد — ۳ دسامبر)', () => {
    // ممیزی ۵ دسامبر — گیت در «زمانِ ارسال» می‌سنجد (quietAtGate نه quietNowِ آغاز چرخه):
    // چرخهٔ ۲۳:۵۰ که ۰۰:۰x به گیت می‌رسد دیگر بستهٔ عادی نمی‌فرستد؛ شب هم دیگر پیکرهٔ خالی به مدل نمی‌رود
    expect(src).toContain('Boolean(newsSlotKey) && !quietAtGate && queue.length > 0');
    // ۳ دسامبر: بستهٔ جداگانهٔ توییت حذف شد — توییت‌های کلیدواژه‌ای بلافاصله می‌روند و
    // نگه‌داشتنی‌های شب فقط صف سحرگاهی را پر می‌کنند؛ اسلات توییت دیگر وجود ندارد
    expect(src).not.toContain('if (tweetSlotKey && !quietNow && tweetQueue.length > 0) {');
    expect(src).toContain('بستهٔ جداگانهٔ توییت حذف شد');
    expect(src).toContain('if (bundleMode && !quietNow) await runSaleAlerts(state, summary);');
  });

  test('خلاصهٔ سحرگاهی — فراخوانی در حالت بست، عنوان الزامی، پشتیبان متنی', () => {
    expect(src).toContain('await runDawnSummary({ state, summary, sentIds, sentTitles, sentTitleTexts, sentMsgTexts, dryRun: CFG.dryRun, persist: persistNow });');
    expect(src).toContain('خلاصه اخبار سحرگاهی'); // عنوان پیام — عین خواستهٔ کاربر
    expect(src).toContain('state.lastDawnKey = key;'); // ضدتکرار روزانه
    // ممیزی ۵ دسامبر — تخلیهٔ صادقانه: سرریزِ ناموفق در صف می‌ماند (قبلاً «همه» پاک می‌شد و مازادِ ۷۰+ گم می‌شد)
    expect(src).toContain('state.bundleQueue = overOk ? [] : parts.overNews.slice();');
  });

  test('کشیدن خبر جنگ از کانال/سایت پیش از صف + فیلتر دوباره‌صف‌شدن', () => {
    expect(src).toContain('if (!isWarNewsText(raw) && !(fa && isWarNewsText(fa))) continue;');
    expect(src).toContain('if (warSentGroups.has(s.g)) continue;');
    expect(src).toContain('.filter((g) => !warSentGroups.has(g))');
  });

  test('تصحیح ۲ دسامبر: نقشهٔ رادار هواشناسی (پیش‌بینی ۲۴ساعته) بازگشت؛ رادار خام RainViewer حذف شد', () => {
    expect(src).toContain("sendBaleGifBytes(CFG.token, t, fc.gif, 'raadban-iran-forecast.gif'");
    expect(src).toContain('await fetchForecastGif(');
    expect(src).not.toContain("'raadban-iran-radar.gif'");
    expect(src).not.toContain('fetchRadarGif(');
    expect(src).toContain('daily.lastForecastMapKey = fcRainKey;');
  });
  test('ورک‌فلو — ساعت سکوت و اسلات سحرگاهی پیکربندی شده‌اند (۰۵:۰۰ — خواستهٔ ۳ دسامبر)', () => {
    expect(yml).toContain("QUIET_START_HOUR: '0'");
    expect(yml).toContain("QUIET_END_HOUR: '6'");
    expect(yml).toContain("DAWN_SUMMARY_HHMM: '05:00'"); // «سحرگاهی در ساعت 5 صبح» — ۳ دسامبر
    expect(yml).toContain("NEWS_SLOT_MINUTES: '30'"); // بستهٔ خبری هر ۳۰ دقیقه — ۳ دسامبر
  });
});
