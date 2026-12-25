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
 * ۷ دسامبر ۲۰۲۶: «فقط اخبار بسیار خاص و مهم در مورد زدوخورد موشکی بین ایران و آمریکا و
 * اسراییل و زدوخوردهای فعلی تنگه هرمز و زلزله و بلایای طبیعی — فقط همین» — دامنهٔ سه‌گانه
 * + عنوان «اخبار فوری شبانگاهی» + پنجرهٔ ۱۲ شب تا ۶ صبح (تست‌ها: tests/dec7-urgent-nightly.test.ts).
 * پوشش: گیت دامنهٔ سه‌گانه (FA/AR/EN/HE + مثبت/منفی کاذب) + هندسهٔ ساعت سکوت/اسلات سحرگاهی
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

describe('گیت دامنهٔ «اخبار فوری شبانگاهی» — فقط سه دامنه (خواستهٔ ۷ دسامبر ۲۰۲۶)', () => {
  test('دامنهٔ ۱ — کلیدواژهٔ نظامی + درگیرِ ایران/آمریکا/اسرائیل در همان متن', () => {
    expect(isWarNewsText('آمریکا موشک‌های جدیدی را به منطقه گسیل داشت')).toBe(true); // موشک + آمریکا
    expect(isWarNewsText('پدافند ایران موشک‌های اسرائیل را رهگیری کرد')).toBe(true); // موشک/پدافند + ایران/اسرائیل
    expect(isWarNewsText('جنگنده‌های رژیم صهیونیستی مرز را نقض کردند')).toBe(true); // جنگنده + صهیونیست
    expect(isWarNewsText('پهپاد MQ-9 آمریکا سرنگون شد')).toBe(true); // mq9/سرنگون + آمریکا
    expect(isWarNewsText('پهپاد ام‌کیو۹ آمریکا')).toBe(true); // ام‌کیو فارسی + آمریکا
    expect(isWarNewsText('بمباران مواضع ایرانیان ادامه دارد')).toBe(true); // بمب(بمباران) + ایران(ایرانیان)
    expect(isWarNewsText('نیروی هوافضای سپاه پاسداران بیانیه داد')).toBe(true); // هوافضا + سپاه پاسداران
    expect(isWarNewsText('وضعیت جنگ ایران و آمریکا تشدید شد')).toBe(true); // جنگ + ایران/آمریکا
    expect(isWarNewsText('تحریم‌های آمریکا علیه برنامهٔ موشکی ایران')).toBe(true); // کاندیدای ارزان — داوری نهایی با تحلیلگر AI
  });

  test('کلیدواژهٔ نظامی بدون درگیر سه‌گانه دیگر کاندیدا نمی‌شود (خواستهٔ ۷ دسامبر — فقط همین)', () => {
    expect(isWarNewsText('انفجار مهیب در شرق بغداد گزارش شده است')).toBe(false); // بدون ایران/آمریکا/اسرائیل
    expect(isWarNewsText('آزمون موشکی کره شمالی')).toBe(false);
    expect(isWarNewsText('جنگ اوکراین و روسیه تشدید شد')).toBe(false);
    expect(isWarNewsText('بمب‌گذاری در مرکز شهر')).toBe(false);
    expect(isWarNewsText('پهپاد شناسایی مرز را رد کرد')).toBe(false);
    expect(isWarNewsText('انهدم یک پهپاد مهاجم توسط پدافند')).toBe(false);
    expect(isWarNewsText('وضعیت جنگ در منطقه تشدید شد')).toBe(false); // جنگ بدون نام درگیرِ سه‌گانه
  });

  test('دامنهٔ ۲ — تنگهٔ هرمز به‌تنهایی کاندیداست (زدوخوردهای فعلی هرمز)', () => {
    expect(isWarNewsText('تنگه هرمز و تهدید بستن آن')).toBe(true);
    expect(isWarNewsText('Tanker diverted in the strait of Hormuz')).toBe(true);
    expect(isWarNewsText('درگیری دریایی در تنگه هرمز گزارش شد')).toBe(true);
  });

  test('دامنهٔ ۳ — زلزله و بلایای طبیعی به‌تنهایی کاندیدایند («منتظر بشه»)', () => {
    expect(isWarNewsText('زلزلهٔ ۵ ریشتری استان هرمزگان را لرزاند')).toBe(true);
    expect(isWarNewsText('زمین‌لرزهٔ مهیب مناطق غربی را لرزاند')).toBe(true);
    expect(isWarNewsText('سیل و طوفان در استان‌های جنوبی')).toBe(true);
    expect(isWarNewsText('Strong earthquake shakes southern Iran')).toBe(true);
    expect(isWarNewsText('اعلام وضعیت در پی آتشفشان و سونامی')).toBe(true);
  });

  test('معادل عربی — نظامی + درگیر، یا هرمز/بلیا', () => {
    expect(isWarNewsText('إطلاق صاروخ باليستي نحو تل أبيب')).toBe(true); // صاروخ + ابیب(تل‌آویو)
    expect(isWarNewsText('القوة الجوفضائية الإيرانية')).toBe(true); // جوفضائ + ایران(الإيرانية)
    expect(isWarNewsText('مضيق هرمز')).toBe(true); // هرمز به‌تنهایی
    expect(isWarNewsText('زلزال قوي يضرب طهران')).toBe(true); // زلزال — بلای طبیعی
    expect(isWarNewsText('انفجار عنيف في ميناء')).toBe(false); // انفجار بدون درگیر سه‌گانه
    expect(isWarNewsText('استمرار الحرب في المنطقة')).toBe(false); // حرب بدون درگیر سه‌گانه
    expect(isWarNewsText('إسقاط طائرة ام كيو-9')).toBe(false); // ام کیو بدون درگیر سه‌گانه
  });

  test('معادل انگلیسی و عبری — نظامی + درگیر؛ هرمز؛ بلای طبیعی', () => {
    expect(isWarNewsText('Iran test-fires new ballistic missile')).toBe(true); // missile + Iran
    expect(isWarNewsText('Israeli warplanes crossed into Lebanese airspace')).toBe(true); // warplanes + Israeli
    expect(isWarNewsText('Tehran warns of all-out war')).toBe(true); // war + Tehran
    expect(isWarNewsText('צה"ל תקף במטוס קרב וכטב"ם בדרום לבנון')).toBe(true); // מטוס קרב/כטב + צה"ל(اسرائیل)
    expect(isWarNewsText('The drone was shot down over the sea')).toBe(false); // بدون درگیر
    expect(isWarNewsText('MQ-9 Reaper conducted a surveillance flight')).toBe(false);
    expect(isWarNewsText('Aerospace Force unveils new systems')).toBe(false);
    expect(isWarNewsText('Ukraine war: drones hit Kyiv')).toBe(false);
    expect(isWarNewsText('נערך ניסוי בטיל שיוט')).toBe(false); // טיל بدون درگیر
  });

  test('منفی‌های کاذب — جنگل/مسیر/حوادث عادی هرگز کاندیدا نمی‌شوند', () => {
    expect(isWarNewsText('کاشت نهال در جنگل‌های شمال انجام شد')).toBe(false); // جنگل ≠ جنگ
    expect(isWarNewsText('مسیر تازه‌ای برای صادرات میوه باز شد')).toBe(false); // مسیر ≠ مسیرة
    expect(isWarNewsText('The economy grew 2% this quarter')).toBe(false);
    expect(isWarNewsText('بازار سرمایه امروز با رشد ملایم همراه بود')).toBe(false);
    expect(isWarNewsText('ثبت‌نام اعتکاف استانی آغاز شد')).toBe(false);
    expect(isWarNewsText('')).toBe(false);
    expect(isWarNewsText('   ')).toBe(false);
  });

  test('استقلال از گیت قرمز — دامنهٔ سه‌گانه بدون خط قرمز هم می‌گیرد؛ قرمزِ بی‌دامنه نمی‌گیرد', () => {
    // زلزله بدون هیچ واژهٔ جنگ/ایران — کاندیدای شبانگاهی است (قرمزِ فوری نمی‌شد)
    expect(isWarNewsText('زمین‌لرزهٔ ۶ ریشتری ناحیهٔ مرزی')).toBe(true);
    // قرمزِ بی‌دامنه: ایران بدون کلیدواژهٔ نظامی/هرمز/بلیا — فقط مسیر قرمزِ توییت، نه شبانگاهی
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

describe('کارت اخبار فوری شبانگاهی — قرمز ثابت چندموردی (بدون آلارم متحرک)', () => {
  const ITEMS = [
    { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی موشک دشمن را در آسمان استان هرمز منهدم کرد؛ بقایای آن در حاشیهٔ شهر یافت شد.' },
    { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شده و منابع امنیتی از انهدام یک پهپاد مسلح خبر می‌دهند.' },
    { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در حال رصد جنگنده‌ها و حرکت در تنگه هرمز هستند.' },
  ];

  test('SVG — عنوان «اخبار فوری شبانگاهی»، سربرگ قرمز، زمینهٔ قرمز کم‌رنگ، متن کامل، پانوشت شمارش', () => {
    const svg = makeWarBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).not.toBe('');
    expect(svg).toContain('اخبار فوری شبانگاهی'); // عنوان سربرگ — خواستهٔ ۷ دسامبر
    expect(svg).not.toContain('خبر خاص'); // عنوان قدیمی حذف شد
    expect(svg).not.toContain('اخبار جنگ'); // نام ۳ دسامبر هم حذف شد
    expect(svg).toContain('#8f1420'); // گرادیان سربرگ قرمز تیره
    expect(svg).toContain('#fdf1f0'); // زمینهٔ قرمز کم‌رنگ — «پس زمینه قرمز کمرنگ»
    for (const it of ITEMS) {
      expect(svg).toContain(it.source);
      if (it.faName) expect(svg).toContain(it.faName!);
    }
    expect(svg).not.toContain('…'); // هیچ بریدگی
    // ۱۱ دسامبر — مربع: قد طبیعی (۳ جعبهٔ کوتاه) زیر ۱۰۸۰ است → کارت با فاصلهٔ کشیده دقیقاً ۱۰۸۰×۱۰۸۰
    expect(svg).toContain('height="1080"');
    expect(breakingBatchCardHeight(ITEMS)).toBeLessThanOrEqual(1080);
    expect(svg).toContain('۳ خبر فوری شبانگاهی در یک بسته'); // پانوشت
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

  test('بدون تاریخ — سربرگ جایگزین «رصدبان — اخبار فوری شبانگاهی»', () => {
    expect(makeWarBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — اخبار فوری شبانگاهی');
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

describe('آلارم قرمز «ثابت» — مستقل (بدون گیف متحرک)', () => {
  test('SVG ایستا — عنوان «فوری»، گنبد قرمز، زمینهٔ قرمز کم‌رنگ، بدون پرتو چرخان', () => {
    const svg = makeWarAlarmSvg();
    expect(svg).toContain('فوری'); // عنوان قرص — بخش «اخبار فوری شبانگاهی» (۷ دسامبر)
    expect(svg).not.toContain('>جنگ<');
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

  test('بستهٔ اخبار فوری شبانگاهی از هر دو خط خبر و توییت — بدون تخلیهٔ صف (صف شبانه‌ای حذف شد)', () => {
    const calls = src.match(/await sendWarBatchNow\(/g) ?? [];
    expect(calls.length).toBe(2); // خبر شبانه + توییت شبانه — تخلیهٔ صف وجود ندارد
    expect(src).toContain('warNightNow && ordered.length > 0'); // گیت پنجره در خط خبر
  });

  test('پله‌های فوری/شبانگاهی — دامنهٔ سه‌گانه داخل پنجره، قرمز بیرون سکوت، قرمزِ شب به سحرگاهی', () => {
    expect(src).toContain('if (isWarKw && warNightNow) {');
    expect(src).toContain('if (isRed && !quietNow && !isWarKw) {'); // ۷ دسامبر: دامنهٔ سه‌گانه بیرون ۰۰-۰۶ هرگز قرمز نمی‌شود
    expect(src).toContain('await queueRegularTweet(c, fa, orig, true);');
  });

  test('صف شبانه‌ای به‌کلی حذف شد — «لازم نیست هیچ خبری رو صف کنی» (۳ دسامبر)', () => {
    expect(src).not.toContain('specialQueue');
    expect(src).not.toContain('trimSpecialQueue');
    expect(src).not.toContain('flushSpecialNightQueue');
  });

  test('اخبار ده‌دقیقه‌ای تصویری بازگشت (۲۵ دسامبر) — اسلات/گیت انتشار خبری زنده؛ درین‌صف حذف', () => {
    // اصلاح ۲۵ دسامبر: «من نگفته بودم اخبار ده دقیقه ای عکسدار رو حذف کنی!!!!» — حذفِ ماندگار
    // فقط بستهٔ متنی/کهنه است (سحرگاهی ۰۵:۳۰ + تحلیل متنی ژئو ۲۲:۰۰)
    expect(src).toContain('Boolean(newsSlotKey) && !quietAtGate && queue.length > 0');
    expect(src).toContain('if (newsSlotKey &&');
    expect(src).not.toContain('درین صف انتشار بدون انتشار');
    expect(src).toContain('بستهٔ خبری متنی/کهنه حذف ماند'); // یادداشت اصلاح در bot.ts
    expect(src).toContain('if (bundleMode && !quietNow) await runSaleAlerts(state, summary);'); // اطلاعیهٔ فروش خودرو مستقل ماند
  });

  test('خلاصهٔ سحرگاهی حذف شد (۲۳ دسامبر) — جزو خانوادهٔ بستهٔ خبری؛ خبر شب فقط فردا ۲۲:۰۰ در جمع‌بندی می‌آید', () => {
    expect(src).not.toContain('await runDawnSummary('); // فراخوانی حذف شد — تابع مرده نیز حذف شد
    expect(src).not.toContain('export async function runDawnSummary'); // dawnCorpus/dueDawnKey خالص می‌مانند
    expect(src).toContain('خلاصهٔ سحرگاهی ۰۵:۳۰ حذف شد'); // یادداشت معماری در bot.ts
    // شبِ بی‌خبر = آرشیو برای فردا؛ توییت فوریِ نگه‌داشتهٔ شب همان «توییتهای شبِ مانده» تحویل می‌گیرد
    expect(src).toContain('توییتهای شبِ مانده');
  });

  test('کشیدن خبر شبانگاهی از کانال/سایت پیش از صف + فیلتر دوباره‌صف‌شدن', () => {
    expect(src).toContain('if (!isWarNewsText(raw) && !(fa && isWarNewsText(fa))) continue;');
    expect(src).toContain('if (warSentGroups.has(s.g)) continue;');
    expect(src).toContain('.filter((g) => !warSentGroups.has(g))');
  });

  test('تصحیح ۲ دسامبر: نقشهٔ رادار (پیش‌بینی ۲۴ساعته) بازگشت؛ RainViewer فقط پشتیبان است', () => {
    expect(src).toContain("sendBaleGifBytes(CFG.token, t, fc.gif, 'raadban-iran-forecast.gif'");
    expect(src).toContain('await fetchForecastGif(');
    expect(src).not.toContain("'raadban-iran-radar.gif'");
    expect(src).toContain('fetchRadarGif(rainDate)'); // ۱۳ دسامبر — پشتیبان وقتی Open-Meteo سهمیه/۴۲۹ داد
    expect(src).toContain('daily.lastForecastMapKey = fcRainKey;');
  });
  test('ورک‌فلو — ساعت سکوت می‌ماند؛ اسلات خبر/سحرگاهی حذف شدند؛ جمع‌بندی ۲۲:۰۰ فعال (۲۳ دسامبر)', () => {
    expect(yml).toContain("QUIET_START_HOUR: '0'");
    expect(yml).toContain("QUIET_END_HOUR: '6'");
    expect(yml).not.toContain("DAWN_SUMMARY_HHMM: '"); // خلاصهٔ سحرگاهی با بستهٔ خبری حذف شد (۲۳ دسامبر)
    expect(yml).toContain("NEWS_SLOT_MINUTES: '10'"); // بازگشت ۲۵ دسامبر — اخبار ده‌دقیقه‌ای تصویری
    expect(yml).toContain("NIGHTLY_HOURS: '22:00'"); // جمع‌بندی یک‌صفحه‌ای تصویری
    expect(yml).toContain("GEO_HOURS: 'none'"); // جمع‌آوری هرچرخه‌ای جایگزین اسلات تحلیل ژئو
  });
});
