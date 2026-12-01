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
 * پوشش: گیت کلیدواژهٔ خاص (FA/AR/EN/HE + مثبت/منفی کاذب) + هندسهٔ ساعت سکوت/اسلات سحرگاهی
 * + پیکرهٔ سحرگاهی + کارت نارنجی (SVG/PNG/GIF) + گیف چراغ گردان نارنجی + یکپارچگی خط لوله.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  isSpecialNewsText,
  makeSpecialGifFrameSvg,
  renderSpecialGif,
  BREAKING_GIF_FRAMES,
  makeBreakingGifFrameSvg,
} from '../bot/breaking';
import {
  breakingBatchCardHeight,
  makeSpecialBatchSvg,
  renderSpecialBatchCardPng,
  renderSpecialBatchCardGif,
  BREAKING_GIF_MAX_HEIGHT,
} from '../bot/news-card';
import { tripleDateOf } from '../bot/calendar';
import { renderDensityFor } from '../bot/render-scale';
import { isQuietHour, dueDawnKey, dawnCorpus } from '../bot/bot';

const DATE = tripleDateOf('2026-12-01', 'Asia/Tehran', 'umalqura');

describe('گیت خبر خاص — کلیدواژه‌های نظامی (خواستهٔ ۱ دسامبر)', () => {
  test('هر ده کلیدواژهٔ فارسی کاربر می‌گیرد + تصرف‌های رایج', () => {
    expect(isSpecialNewsText('آمریکا موشک‌های جدیدی را به منطقه گسیل داشت')).toBe(true);
    expect(isSpecialNewsText('انفجار مهیب در شرق بغداد گزارش شده است')).toBe(true);
    expect(isSpecialNewsText('انهدام یک پهپاد مهاجم توسط پدافند')).toBe(true);
    expect(isSpecialNewsText('نیروی هوافضای سپاه بیانیه داد')).toBe(true);
    expect(isSpecialNewsText('وضعیت جنگ در منطقه تشدید شد')).toBe(true);
    expect(isSpecialNewsText('تنگه هرمز و تهدید بستن آن')).toBe(true);
    expect(isSpecialNewsText('بمب‌گذاری در مرکز شهر')).toBe(true);
    expect(isSpecialNewsText('پهپاد شناسایی مرز را رد کرد')).toBe(true);
    expect(isSpecialNewsText('جنگنده‌های رژیم صهیونیستی')).toBe(true);
    expect(isSpecialNewsText('پهپاد MQ-9 آمریکا سرنگون شد')).toBe(true); // mq9 لاتین
    expect(isSpecialNewsText('پهپاد ام‌کیو۹ آمریکا')).toBe(true); // ام‌کیو فارسی
    expect(isSpecialNewsText('بمباران مواضع دششمند ادامه دارد')).toBe(true); // بمب → بمباران
    expect(isSpecialNewsText('آزمون موشکی جدید')).toBe(true); // موشک → موشکی
  });

  test('معادل عربی — روی متن خام پیش از ترجمه (رسم‌الخط‌های مختلف)', () => {
    expect(isSpecialNewsText('إطلاق صاروخ باليستي نحو تل أبيب')).toBe(true); // صاروخ (ي عربی)
    expect(isSpecialNewsText('انفجار عنيف في ميناء')).toBe(true);
    expect(isSpecialNewsText('تدمير مستودعات الأسلحة')).toBe(true); // تدمير → تدمیر
    expect(isSpecialNewsText('القوة الجوفضائية الإيرانية')).toBe(true); // جوفضائي
    expect(isSpecialNewsText('استمرار الحرب في المنطقة')).toBe(true); // حرب
    expect(isSpecialNewsText('مضيق هرمز')).toBe(true);
    expect(isSpecialNewsText('إلقاء قنابل على المواقع')).toBe(true); // قنابل
    expect(isSpecialNewsText('طائرة مقاتلة أسقطت')).toBe(true); // مقاتلة + أسقطت
    expect(isSpecialNewsText('تحليق طائرة مسيرة فوق')) .toBe(true); // مسيرة
    expect(isSpecialNewsText('إسقاط طائرة ام كيو-9')).toBe(true); // ام كيو
  });

  test('معادل انگلیسی و عبری — منابع خارجی خام', () => {
    expect(isSpecialNewsText('Iran test-fires new ballistic missile')).toBe(true);
    expect(isSpecialNewsText('Large explosion heard near the strait of Hormuz')).toBe(true);
    expect(isSpecialNewsText('Israeli warplanes crossed into Lebanese airspace')).toBe(true);
    expect(isSpecialNewsText('The drone was shot down over the sea')).toBe(true);
    expect(isSpecialNewsText('MQ-9 Reaper conducted a surveillance flight')).toBe(true);
    expect(isSpecialNewsText('Aerospace Force unveils new systems')).toBe(true);
    expect(isSpecialNewsText('Tehran warns of all-out war')).toBe(true);
    expect(isSpecialNewsText('צה"ל תקף במטוס קרב וכטב"ם בדרום לבנון')).toBe(true); // כטב + מטוס קרב
    expect(isSpecialNewsText('נערך ניסוי בטיל שיוט')).toBe(true); // טיל
  });

  test('منفی‌های کاذب — جنگل/مسیر/حوادث عادی هرگز آلارم نارنجی نمی‌سازند', () => {
    expect(isSpecialNewsText('کاشت نهال در جنگل‌های شمال انجام شد')).toBe(false); // جنگل ≠ جنگ
    expect(isSpecialNewsText('مسیر تازه‌ای برای صادرات میوه باز شد')).toBe(false); // مسیر ≠ مسیرة
    expect(isSpecialNewsText('The economy grew 2% this quarter')).toBe(false);
    expect(isSpecialNewsText('بازار سرمایه امروز با رشد ملایم همراه بود')).toBe(false);
    expect(isSpecialNewsText('ثبت‌نام اعتکاف استانی آغاز شد')).toBe(false);
    expect(isSpecialNewsText('')).toBe(false);
    expect(isSpecialNewsText('   ')).toBe(false);
  });

  test('استقلال از گیت قرمز — خاص بدون خط قرمز ایران هم می‌گیرد؛ قرمز بدون خاص هم می‌ماند', () => {
    // خاصِ بی‌ایران: موشک بدون واژهٔ جنگ/ایران — نارنجی می‌شود (قرمز نمی‌شد)
    expect(isSpecialNewsText('آزمون موشکی کره شمالی')).toBe(true);
    // قرمزِ بی‌خاص: ایران بدون کلیدواژهٔ نظامی — فقط مسیر قرمزِ توییت، نه نارنجی خبر
    expect(isSpecialNewsText('بیانیهٔ رهبر انقلاب دربارهٔ اقتصاد مقاومتی')).toBe(false);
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

describe('کارت خبر خاص — نارنجی چندموردی', () => {
  const ITEMS = [
    { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی موشک دشمن را در آسمان استان هرمز منهدم کرد؛ بقایای آن در حاشیهٔ شهر یافت شد.' },
    { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شده و منابع امنیتی از انهدام یک پهپاد مسلح خبر می‌دهند.' },
    { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در حال رصد جنگنده‌ها و حرکت در تنگه هرمز هستند.' },
  ];

  test('SVG — عنوان «خبر خاص»، پالت نارنجی، متن کامل بدون «…»، پانوشت شمارش', () => {
    const svg = makeSpecialBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).not.toBe('');
    expect(svg).toContain('خبر خاص'); // عنوان سربرگ
    expect(svg).toContain('#9a4a0c'); // گرادیان سربرگ نارنجی تیره
    expect(svg).toContain('#fdf4e7'); // زمینهٔ نارنجی کم‌رنگ
    expect(svg).not.toContain('#8f1420'); // سربرگ قرمزِ فوری نیست
    for (const it of ITEMS) {
      expect(svg).toContain(it.source);
      if (it.faName) expect(svg).toContain(it.faName!);
    }
    expect(svg).not.toContain('…'); // هیچ بریدگی
    expect(svg).toContain(`height="${breakingBatchCardHeight(ITEMS)}"`); // هم‌هندسهٔ کارت فوری
    expect(svg).toContain('۳ خبر خاص در یک بسته'); // پانوشت
    expect(svg).not.toContain('فوری •'); // نشان «فوری •» فقط در پیکرهٔ سحرگاهی است، نه کارت
  });

  test('لیست تهی → رشتهٔ خالی؛ مورد تهی نادیده', () => {
    expect(makeSpecialBatchSvg({ items: [] })).toBe('');
    expect(makeSpecialBatchSvg({ items: [{ source: 'x', text: ' ' }] })).toBe('');
  });

  test('بدون تاریخ — سربرگ جایگزین «رصدبان — خبر خاص فوری»', () => {
    expect(makeSpecialBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — خبر خاص فوری');
  });

  test('PNG واقعی — ابعاد درست × تراکم؛ بیش از سقف → null صادقانه', async () => {
    const card = await renderSpecialBatchCardPng({ items: ITEMS, date: DATE });
    expect(card).not.toBeNull();
    const scale = renderDensityFor(1080, breakingBatchCardHeight(ITEMS)) / 72;
    expect(card!.width).toBe(Math.round(1080 * scale));
    expect(card!.png.length).toBeGreaterThan(5000);
    const huge = Array.from({ length: 12 }, () => ({ source: '𝕏 x', text: Array.from({ length: 150 }, (_, i) => `واژه${i}`).join(' ') }));
    expect(breakingBatchCardHeight(huge)).toBeGreaterThan(8720);
    expect(await renderSpecialBatchCardPng({ items: huge })).toBeNull();
  }, 60_000);

  test('GIF واقعی متحرک — امضای GIF + سقف ارتفاع', async () => {
    const gif = await renderSpecialBatchCardGif({ items: ITEMS, date: DATE });
    expect(gif).not.toBeNull();
    expect(gif!.png.slice(0, 3).toString('latin1')).toBe('GIF');
    expect(gif!.png.length).toBeGreaterThan(5000);
    expect(breakingBatchCardHeight(ITEMS)).toBeLessThanOrEqual(BREAKING_GIF_MAX_HEIGHT);
  }, 120_000);
});

describe('گیف چراغ گردان نارنجی «خاص» — مستقل', () => {
  test('فریم نارنجی — عنوان «خاص» و پالت نارنجی؛ متمایز از فریم قرمز «فوری»', () => {
    for (let i = 0; i < BREAKING_GIF_FRAMES; i += 4) {
      const sp = makeSpecialGifFrameSvg(i);
      const br = makeBreakingGifFrameSvg(i);
      expect(sp).toContain('خاص');
      expect(sp).toContain('#ff8c00'); // گنبد نارنجی
      expect(sp).toContain('#fff8ef'); // زمینهٔ نارنجی کم‌رنگ روشن
      expect(sp).not.toBe(br); // نه کپیِ قرمز
    }
  });

  test('رندر واقعی — GIF چندفریمی معتبر', async () => {
    const g = await renderSpecialGif();
    expect(g).not.toBeNull();
    expect(g!.gif.slice(0, 3).toString('latin1')).toBe('GIF');
    expect(g!.width).toBe(800);
    expect(g!.gif.length).toBeGreaterThan(3000);
  }, 90_000);
});

describe('یکپارچگی خط لوله (ساختاری)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
  const yml = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

  test('بستهٔ خبر خاص از هر دو خط خبر و توییت + تخلیهٔ صف شب (۲ دسامبر: فقط تایم شب)', () => {
    const calls = src.match(/await sendSpecialBatchNow\(/g) ?? [];
    expect(calls.length).toBe(3); // خبر شبانه + توییت شبانه + تخلیهٔ صف انباشتهٔ روز
  });

  test('پله‌های فوری/خاص — قرمز مقدم، نارنجی کاندیدایی + تحلیل و مسیر شب، قرمزِ شب به سحرگاهی', () => {
    expect(src).toContain('if (isRed && (isSpec || !quietNow)) {');
    expect(src).toContain('if (isSpec) {\n            spCandTw.push({ idKey, c, fa, orig });');
    expect(src).toContain('await queueRegularTweet(c, fa, orig, true);');
  });

  test('ساعت سکوت — هر دو اسلات بسته (خبر/توییت) و اطلاعیهٔ فروش گیت سکوت دارند', () => {
    expect(src).toContain('Boolean(newsSlotKey) && !quietNow && queue.length > 0');
    expect(src).toContain('if (tweetSlotKey && !quietNow && tweetQueue.length > 0) {');
    expect(src).toContain('if (bundleMode && !quietNow) await runSaleAlerts(state, summary);');
  });

  test('خلاصهٔ سحرگاهی — فراخوانی در حالت بست، عنوان الزامی، پشتیبان متنی', () => {
    expect(src).toContain('await runDawnSummary({ state, summary, sentIds, sentTitles, sentTitleTexts, sentMsgTexts, dryRun: CFG.dryRun, persist: persistNow });');
    expect(src).toContain('خلاصه اخبار سحرگاهی'); // عنوان پیام — عین خواستهٔ کاربر
    expect(src).toContain('state.lastDawnKey = key;'); // ضدتکرار روزانه
    expect(src).toContain('state.bundleQueue = [];'); // تخلیهٔ صف‌های شب
  });

  test('کشیدن خبر خاص از کانال/سایت پیش از صف + فیلتر دوباره‌صف‌شدن', () => {
    expect(src).toContain('if (!isSpecialNewsText(raw) && !(fa && isSpecialNewsText(fa))) continue;');
    expect(src).toContain('if (spSentGroups.has(s.g)) continue;');
    expect(src).toContain('.filter((g) => !spSentGroups.has(g))');
  });

  test('تصحیح ۲ دسامبر: نقشهٔ رادار هواشناسی (پیش‌بینی ۲۴ساعته) بازگشت؛ رادار خام RainViewer حذف شد', () => {
    expect(src).toContain("sendBaleGifBytes(CFG.token, t, fc.gif, 'raadban-iran-forecast.gif'");
    expect(src).toContain('await fetchForecastGif(');
    expect(src).not.toContain("'raadban-iran-radar.gif'");
    expect(src).not.toContain('fetchRadarGif(');
    expect(src).toContain('daily.lastForecastMapKey = fcRainKey;');
  });
  test('ورک‌فلو — ساعت سکوت و اسلات سحرگاهی پیکربندی شده‌اند', () => {
    expect(yml).toContain("QUIET_START_HOUR: '0'");
    expect(yml).toContain("QUIET_END_HOUR: '6'");
    expect(yml).toContain("DAWN_SUMMARY_HHMM: '05:30'");
  });
});
