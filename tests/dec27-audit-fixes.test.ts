/**
 * ممیزی ۲۷ دسامبر ۲۰۲۶ — اصلاحات ریشه‌ای یافته‌های ممیزی شب ۲۶ دسامبر:
 *  ۱) کپشن بلند → «message is too long» (۳۱ عکسِ گم‌شده): پله‌های کوتاه‌شونده ۶۴۰/۳۲۰/۱۲۰/بی‌کپشن
 *  ۲) توییت دوزبانه (فارسی + دمِ لاتین) خام می‌گذشت: گارد جمله‌های تمام‌لاتین
 *  ۳) جفت‌های شبه‌تکراری گریخته: آستانه‌های ضدتکرار روی متن کامل می‌گیرندند — قفلِ همان آستانه‌ها
 *  ۴) حافظهٔ ضدتکرار ۶۰۰→۱۴۰۰ (پنجرهٔ واقعی ۳۶ ساعت)
 * همهٔ تست‌ها خالص‌اند — بدون شبکه.
 */
import { describe, expect, test } from 'bun:test';
import { shortenCaptionSteps, isSimilarToAny, tokensOf, mergeSentState, type BotState } from '../bot/bot';
import { hasMixedLatinSentences, stripLatinSentences } from '../bot/lang';

// ── ۱) پله‌های کوتاه‌شوندهٔ کپشن ──
describe('shortenCaptionSteps — پلهٔ «message is too long» (ممیزی ۲۷ دسامبر)', () => {
  test('کپشن بلند: پله‌های ۶۴۰/۳۲۰/۱۲۰ با برش مرز جمله + پلهٔ پایانی بی‌کپشن', () => {
    const long = Array.from({ length: 60 }, (_, i) => `جملهٔ شمارهٔ ${i} دربارهٔ رویداد امروز است.`).join(' ');
    expect(long.length).toBeGreaterThan(700);
    const steps = shortenCaptionSteps(long);
    expect(steps.length).toBe(4); // ۶۴۰ + ۳۲۰ + ۱۲۰ + بی‌کپشن
    expect(steps[0]!.length).toBeLessThanOrEqual(646); // برش + « …»
    expect(steps[0]!.length).toBeGreaterThan(500);
    expect(steps[0]).toContain('…');
    expect(steps[1]!.length).toBeLessThanOrEqual(326);
    expect(steps[2]!.length).toBeLessThanOrEqual(126);
    expect(steps[3]).toBe(''); // پلهٔ آخر — عکس بی‌کپشن
  });

  test('کپشن کوتاه: هیچ پله‌ای جز بی‌کپشن', () => {
    const steps = shortenCaptionSteps('خبر کوتاه است.');
    expect(steps).toEqual(['']);
  });

  test('کپشن خالی: فقط بی‌کپشن', () => {
    expect(shortenCaptionSteps('')).toEqual(['']);
    expect(shortenCaptionSteps('  ')).toEqual(['']);
  });

  test('تگ HTML ورودی حذف می‌شود (برش امن بدون شکستن تگ)', () => {
    const long = `<b>منبع</b>\n\n${'متنِ خبرِ بلند. '.repeat(60)}`;
    const steps = shortenCaptionSteps(long);
    expect(steps[0]!).not.toContain('<');
    expect(steps[0]!.length).toBeGreaterThan(300);
  });
});

// ── ۲) گارد توییت دوزبانه ──
describe('hasMixedLatinSentences / stripLatinSentences — توییت دوزبانه (ممیزی ۲۷ دسامبر)', () => {
  test('نمونهٔ ممیزی (فارسی‌اکثریت + دُم لاتین): جملهٔ تمام‌لاتین حذف می‌شود', () => {
    const leaked = 'فؤاد حسین: برای گفتگوهای هیئت عراقی در ایران اهمیت بسیار زیادی قائل است و گفتگوهای پیش‌رو را حیاتی می‌داند. Minister of Foreign Affairs of Iraq announced the visit today.';
    expect(hasMixedLatinSentences(leaked)).toBe(true);
    const stripped = stripLatinSentences(leaked);
    expect(stripped).toContain('فؤاد حسین');
    expect(stripped).not.toContain('Minister of Foreign Affairs');
    expect(stripped.length).toBeGreaterThan(30);
  });

  test('نمونهٔ ممیزی (چند جملهٔ فارسی + دُم لاتین بلند): «ریزش ساختمان … Causing …»', () => {
    const leaked = 'ریزش ساختمان در حال ساخت در منطقه ۱۰ تهران گزارش شد و آواربردازی ادامه دارد. Causing residents to be urgently relocated to Tehran hotels.';
    expect(hasMixedLatinSentences(leaked)).toBe(true);
    const stripped = stripLatinSentences(leaked);
    expect(stripped).toContain('ریزش ساختمان');
    expect(stripped).not.toContain('Causing residents');
  });

  test('فارسی سالم با نام/تیکر کوتاه لاتین: گارد نمی‌گیرد (FPV/Baghdad دست‌نخورده)', () => {
    const clean = 'ارتش ایران از خطوط انبوه تولید پهپادهای انتحاری FPV رونمایی کرد و در Baghdad مستقر است.';
    expect(hasMixedLatinSentences(clean)).toBe(false);
    expect(stripLatinSentences(clean)).toBe(clean); // جملهٔ فارسی با واژهٔ لاتین — عیناً می‌ماند
  });

  test('انگلیسی خالص: گارد دوزبانگی نمی‌گیرد (کار دروازهٔ needsTranslation است)', () => {
    const pureEn = 'The minister announced that talks will continue tomorrow morning.';
    expect(hasMixedLatinSentences(pureEn)).toBe(false);
  });

  test('جمله‌های باقی‌مانده با نقاط حذفی وصل می‌شوند (بی‌نقطهٔ ویرانگر نمی‌ماند)', () => {
    const t = 'جمله اول. Second full latin sentence here now. جمله سوم.';
    const out = stripLatinSentences(t);
    expect(out).toContain('جمله اول');
    expect(out).toContain('جمله سوم');
    expect(out).not.toContain('Second');
  });
});

// ── ۳) قفل آستانه‌های ضدتکرار روی جفت‌های گریختهٔ واقعی ──
describe('آستانه‌های ضدتکرار روی جفت‌های ممیزی شب ۲۶ دسامبر', () => {
  const pairs: Array<[string, string]> = [
    ['هیأت عالی‌رتبه سیاسی و امنیتی عراق برای پیگیری موضوع حملات به نفتکش‌ها، انحصار سلاح و کاهش تنش‌های منطقه‌ای وارد تهران شد', 'هیأت عالی‌رتبه سیاسی و امنیتی عراق وارد تهران شد و درباره کاهش تنش‌های منطقه‌ای گفتگو خواهد کرد'],
    ['ایران هشدار داد در صورت تجدید نبرد، زیرساخت‌های هوش مصنوعی آمریکا در منطقه را هدف قرار خواهد داد', 'ایران هشدار داد در صورت تجدید نبرد، زیرساخت‌های هوش مصنوعی آمریکا در منطقه را هدف قرار می‌کند'],
    ['کتائب حزب‌الله عراق اعلام کرد تعدادی از فرماندهان و اعضای خود در شرق بغداد بازداشت', 'کتائب حزب‌الله عراق اعلام کرد تعدادی از فرماندهان و اعضای خود در شرق بغداد بازداشت شده‌اند'],
    ['وزیر امور خارجه ایران اعلام کرد هیچ مذاکره‌ای با آمریکا در جریان نیست', 'وزیر امور خارجه ایران اعلام کرد هیچ مذاکره‌ای با آمریکا در جریان نیست و بر ادامه تحریم‌ها تأکید کرد'],
  ];
  test('هر جفت با آستانهٔ سپرِ پس از خلاصه (isSimilarToAny 0٫۵۵) گرفته می‌شود', () => {
    for (const [a, b] of pairs) {
      const setB = [tokensOf(b)];
      expect(isSimilarToAny(a, setB, 0.55)).toBe(true);
    }
  });
  test('خبرِ بی‌ربط نمی‌گیرد (آستانهٔ محافظه‌کار)', () => {
    const setOther = [tokensOf('قیمت دلار در بازار آزاد تهران امروز کاهش یافت و معامله‌گران منتظر نتیجه مذاکرات هستند')];
    expect(isSimilarToAny('فوتبال تیم ملی ایران به مرحله بعد صعود کرد و بازی برگشت را در تهران برگزار می‌کند', setOther, 0.55)).toBe(false);
  });
});

// ── ۴) حافظهٔ ضدتکرار ۱۴۰۰تایی ──
describe('mergeSentState — سقف ۱۴۰۰ متن (پنجرهٔ واقعی ۳۶ ساعت)', () => {
  test('۱۴۰۰+ درج در دو نوبت → سقف ۱۴۰۰؛ نوبتِ تازه‌تر (ts بالاتر) کامل می‌ماند', () => {
    const st = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {} } as unknown as BotState;
    const tOld = 1798_200_000_000;
    const tNew = 1798_300_000_000;
    const first = Array.from({ length: 900 }, (_, i) => `متن قدیم ${i}`);
    const m1 = mergeSentState(st, [], [], tOld, undefined, undefined, undefined, { titleTexts: first, msgTexts: first });
    expect(Object.keys(m1.sentMsgTexts).length).toBe(900);
    const newer = Array.from({ length: 800 }, (_, i) => `متن تازه ${i}`);
    const m2 = mergeSentState(m1, [], [], tNew, undefined, undefined, undefined, { titleTexts: newer, msgTexts: newer });
    expect(Object.keys(m2.sentMsgTexts).length).toBe(1400); // سقف دقیق
    // نوبت تازه (ts بالاتر) کامل هست؛ بخشی از نوبت کهته رانده شده
    expect(m2.sentMsgTexts['متن تازه 799']).toBe(tNew);
    expect(m2.sentMsgTexts['متن تازه 0']).toBe(tNew);
    expect(m2.sentMsgTexts['متن قدیم 0']).toBe(tOld); // ۶۰۰ از کهن‌ها ماند
    expect(m2.sentMsgTexts['متن قدیم 899']).toBeUndefined(); // ۳۰۰۰تای اضافی رانده شد
  });
});
