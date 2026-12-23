/**
 * خواستهٔ کاربر ۱۰ دسامبر ۲۰۲۶ — بستهٔ چهارم (هفت نکتهٔ پیام جدید):
 *  اولا — «تمامی اخباری که منبع داخلی دارند، نقل منبعشون رو حذف کن» → domesticAwareSourceLabel.
 *  دومای — «توییتهای فوری رو با عکسی از توییت زننده و با یک علامت هشدار روی عکس و متن کامل
 *          به شکل نوشتاری در زیرش منتشر کن» → کارت آواتار‌دار (SVG خالص) + ارسال کپشن‌محور.
 *  سوما — «توییتهای فاقد اهمیت که فاقد کلمات ایران، ایران+جنگ، ایران+انهدام، ایران+تحریم،
 *          ایران+موشک، ایران+هسته‌ای رو کلا حذف کن» → گیت توییت ضروری.
 *  چهارما — «فیلتر محکم بزار که اخبار تکراری حتی با تغییر چندین کلمه اما محتوی یکسان فقط
 *          یه بار منتشر بشن» → ضریب اشتراک + شباهت دوگرامی.
 *  پنجما — «اخبار غیر مهم مثلا درباره تجمعات، یا اخبار شعاری رو کلا حذف کن» → گیت تجمع/شعاری.
 *  هفتم — «تحلیلهای صبح و ظهر ... در قالب یه عکس با کیفیت و اینفوگرافیک» → پارس/صفحه‌بندی/SVG کارت تحلیل.
 *  (ششما — لوگوی کانال، بیرون از کد ربات است و جدا تحویل می‌شود.)
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDuplicateText, bigramsOf, bigramSimilarity, nearDuplicateFa, tokensFa, BIGRAM_DUP_THRESHOLD } from '../bot/hourly';
import { isEssentialTweetText, isRallySloganText } from '../bot/iran-focus';
import { intakeVerdict, filterNewsIntake } from '../bot/news-intake';
import { parseAnalysisSections, smartTrimFa, paginateAnalysisSections, makeAnalysisCardSvg, analysisPageFixed } from '../bot/analysis-card';
import { makeUrgentTweetBannerSvg, urgentTweetBannerHeight } from '../bot/urgent-tweet-card';
import { domesticAwareSourceLabel, composeNewsMessage, composeGroupMessage, clusterItems, freshTweets, offTopicTweetWithoutTranslation, type BotItem } from '../bot/bot';

const BOT_SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');

// ---------- اولا — حذف نقل منبع داخلی ----------

describe('حذف نقل منبع داخلی — خواستهٔ ۱۰ دسامبر اولا', () => {
  test('همهٔ منابع داخلی → بدون برچسب (فقط متن خبر)', () => {
    const label = domesticAwareSourceLabel(['خبرگزاری تسنیم', 'ایسنا'], () => true);
    expect(label).toBe('');
    const msg = composeNewsMessage({ sourceName: label, text: 'سخنان رئیس مجلس دربارهٔ لایحه بودجه.' });
    expect(msg).not.toContain('منبع');
    expect(msg).toContain('سخنان رئیس مجلس');
  });

  test('مخلوط داخلی/خارجی → فقط منابع خارجی ذکر می‌شوند', () => {
    const label = domesticAwareSourceLabel(['خبرگزاری تسنیم', 'رویترز', 'ایسنا', 'بی‌بی‌سی'], (n) => n.includes('تسنیم') || n.includes('ایسنا'));
    expect(label).toContain('رویترز');
    expect(label).toContain('بی‌بی‌سی');
    expect(label).not.toContain('تسنیم');
    expect(label).not.toContain('ایسنا');
  });

  test('همهٔ خارجی → برچسب کامل پیشین', () => {
    const label = domesticAwareSourceLabel(['رویترز', 'بی‌بی‌سی'], () => false);
    expect(label).toContain('رویترز');
    expect(label).toContain('بی‌بی‌سی');
  });

  test('منبع ناشناس دیگر پیام را آلوده نمی‌کند — متنِ برهنه', () => {
    const msg = composeNewsMessage({ sourceName: '', text: 'متن خبر بدون منبع.' });
    expect(msg).not.toContain('منبع ناشناس');
    expect(msg.startsWith('متن خبر')).toBe(true);
  });

  test('composeGroupMessage — گروه همه‌داخلی بی‌برچسب می‌شود', () => {
    const msg = composeGroupMessage({ members: [{ sourceName: 'خبرگزاری تسنیم' }, { sourceName: 'ایرنا' }] }, 'متن آزمون خبر داخلی.');
    // سیم‌کشی واقعی از sources.json می‌خواند — تسنیم/ایرنا در نام‌های ثابت هم هست
    expect(msg).not.toContain('منبع ناشناس');
  });

  test('سیم‌کشی کپشن عکس خود خبر حذف شد (۲۳ دسامبر) — با بستهٔ خبری؛ قرارداد منبع داخلی در تابع می‌ماند', () => {
    expect(BOT_SRC).not.toContain('isDomesticSourceName(ph.source)'); // مسیر عکس خودِ خبر حذف شد
    expect(BOT_SRC).not.toContain('const srcShown = isDomesticSourceName(it.source)');
    expect(BOT_SRC).toContain('isDomesticSourceName'); // تابع خالص صادرشده می‌ماند
  });
});

// ---------- دومای — کارت فوری با آواتار + علامت هشدار + متن کامل زیر عکس ----------

describe('کارت فوری آواتار‌دار — خواستهٔ ۱۰ دسامبر دومای', () => {
  test('تک‌موردی — آواتار (data URI) + نشان هشدار + خط «متن کامل در ادامهٔ پیام»', () => {
    const svg = makeUrgentTweetBannerSvg({
      items: [{ source: '𝕏 Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', avatarDataUri: 'data:image/jpeg;base64,AAAA' }],
    });
    expect(svg).toContain('data:image/jpeg;base64,AAAA');
    expect(svg).toContain('فوری');
    expect(svg).toContain('متن کامل در ادامهٔ پیام');
    expect(svg).toContain('clipPath'); // برش دایره‌ای آواتار
    expect(svg).not.toContain('undefined');
  });

  test('بدون آواتار → آژیر برداری جایگزین (هیچ فوری‌ای گم نمی‌شود)', () => {
    const svg = makeUrgentTweetBannerSvg({ items: [{ source: '𝕏 Donald Trump' }] });
    expect(svg).toContain('clipPath');
    expect(svg).not.toContain('undefined');
  });

  test('چندموردی — سربرگ «فوری — متن کامل در ادامهٔ پیام» + ردیف هر توییت‌زننده', () => {
    const svg = makeUrgentTweetBannerSvg({
      items: [
        { source: '𝕏 Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)' },
        { source: '𝕏 Benjamin Netanyahu', faName: 'بنیامین نتانیاهو (نخست‌وزیر رژیم صهیونیستی)' },
        { source: '𝕏 Khamenei.ir', faName: 'بیانیه‌های رهبر انقلاب اسلامی' },
      ],
    });
    expect(svg).toContain('دونالد ترامپ');
    expect(svg).toContain('نتانیاهو');
    expect(svg).toContain('رهبر انقلاب');
    // ۱۱ دسامبر — کارت فوری «مربع» شد (پیش‌تر ۳۹۰px پهن)؛ ۱۴ دسامبر — کشش به مربع حذف شد
    // («تا حد ممکن فضای خالی از بین بره»): تک‌موردی ۱۰۸۰×۱۰۸۰ می‌ماند (آواتار مرکزی)،
    // چندموردی کف ۶۴۰ + قد طبیعی + رشد ردیف‌ها — نه فاصلهٔ کش‌شده
    expect(urgentTweetBannerHeight(1)).toBe(1080);
    expect(urgentTweetBannerHeight(3)).toBe(640);
    expect(svg).toMatch(/width="1080" height="640"/);
  });

  test('آیتم بی‌هویت فیلتر می‌شود — خروجی خالی صادقانه', () => {
    expect(makeUrgentTweetBannerSvg({ items: [{ source: '', faName: '' }] })).toBe('');
    expect(makeUrgentTweetBannerSvg({ items: [] })).toBe('');
  });

  test('سیم‌کشی — کپشن = متن کامل زیر عکس؛ آواتار از candidate؛ پلهٔ متن‌دار پشتیبان', () => {
    expect(BOT_SRC).toContain('sendUrgentAvatarBanner');
    expect(BOT_SRC).toContain('splitPhotoCaption(captionLines.filter(Boolean)');
    expect(BOT_SRC).toContain('avatarUrl: b.c.avatarUrl');
    expect(BOT_SRC).toContain('renderUrgentTweetBannerPng');
    expect(BOT_SRC).toContain('renderBreakingCardPng({ source, text, faName, date })'); // پلهٔ دوم دست‌نخورده
  });
});

// ---------- سوما — گیت توییت ضروری ----------

describe('گیت توییت ضروری — خواستهٔ ۱۰ دسامبر سوما', () => {
  test('ایران به‌تنهایی و با ترکیب‌ها می‌گذرد', () => {
    expect(isEssentialTweetText('ایران امروز سپر هوایی خود را فعال کرد')).toBe(true);
    expect(isEssentialTweetText('ایران و جنگ سایبری جدید علیه زیرساخت‌هایش')).toBe(true);
    expect(isEssentialTweetText('انهدام پهپاد در آسمان ایران')).toBe(true);
    expect(isEssentialTweetText('تحریم‌های تازه علیه ایران تصویب شد')).toBe(true);
    expect(isEssentialTweetText('موشک جدید ایران آزمایش شد')).toBe(true);
    expect(isEssentialTweetText('برنامه هسته‌ای ایران در مرکز مذاکرات')).toBe(true);
    expect(isEssentialTweetText('Tehran warns of consequences')).toBe(true);
    expect(isEssentialTweetText('IRGC statement published today')).toBe(true);
  });

  test('عوامل نیابتی ایران می‌گذرند — فهرست صریح پرامپت ۱۰ دسامبر', () => {
    expect(isEssentialTweetText('حوثی‌ها نفتکش دیگری را هدف گرفتند')).toBe(true);
    expect(isEssentialTweetText('حزب‌الله لبنان بیانیهٔ تازه داد')).toBe(true);
    expect(isEssentialTweetText('حشد الشعبی در بغداد اعلام کرد')).toBe(true);
    expect(isEssentialTweetText('Houthi forces attack tanker in Red Sea')).toBe(true);
    expect(isEssentialTweetText('Hezbollah statement on Gaza')).toBe(true);
  });

  test('توییتِ بی‌هستهٔ ایران‌محور حذف می‌شود — تحریم/هسته‌ایِ تنها دیگر عبور نمی‌دهد', () => {
    expect(isEssentialTweetText('کنگره آمریکا تحریم‌های تازه علیه چین را تصویب کرد')).toBe(false);
    expect(isEssentialTweetText('برنامهٔ هسته‌ای کره شمالی گسترش یافت')).toBe(false);
    expect(isEssentialTweetText('سهمیهٔ تحریم اتحادیه اروپا برای روسیه تمدید شد')).toBe(false);
    expect(isEssentialTweetText('Nuclear talks between US and North Korea resume')).toBe(false);
    // «ایران» به‌تنهایی سنگِ محک است — حتی در متن ورزشی گیت ضروری می‌گذرد؛
    // حذفش کار گیت ورزش (isSportsOnlyText — خط لولهٔ توییت) است، نه این گیت.
    expect(isEssentialTweetText('فوتبال ایران در لیگ قهرمانان')).toBe(true);
    expect(isEssentialTweetText('فوتبال اروپا در لیگ قهرمانان')).toBe(false);
  });

  test('گیتِ پیش از ترجمه با همان هستهٔ سخت‌گیرانه کار می‌کند', () => {
    // کلیدواژهٔ موضوعی دارد (تحریم) اما هستهٔ ایران‌محور ندارد → قطعاً غیرمرتبط
    expect(offTopicTweetWithoutTranslation('کنگره آمریکا تحریم‌های تازه علیه چین را تصویب کرد', 'US Congress approves new sanctions on China')).toBe(true);
    // هستهٔ ایران دارد → انتشارشدنی
    expect(offTopicTweetWithoutTranslation('تحریم تازه آمریکا علیه ایران اعلام شد')).toBe(false);
  });

  test('سیم‌کشی — هر دو دروازهٔ توییت گیت ضروری را می‌خوانند', () => {
    expect(BOT_SRC).toContain('const iranOkTw = isEssentialTweetText(fa)');
    expect(BOT_SRC).toContain('const iranOk = isEssentialTweetText(raw)');
  });
});

// ---------- چهارما — فیلتر ضدتکرار محکم ----------

describe('فیلتر ضدتکرار محکم — خواستهٔ ۱۰ دسامبر چهارما', () => {
  // نمونهٔ واقعی کاربر — همان خبرِ آیزنکوت با تغییر چند واژه
  const EISENKOT_A = 'گادی آیزنکوت با امضای توافق با یهودیت متحد توراتی و حمایت حزب یشار، به تشکیل دولت جدید اسرائیل نزدیک شد؛ دکترین پنج محوری او برخلاف نتانیاهو، اقدام نظامی را در خدمت اهداف سیاسی قرار می‌دهد.';
  const EISENKOT_B = 'آیزنکوت با امضای توافق با یهودیت متحد و حمایت حزب یشار، به تشکیل کابینهٔ جدید اسرائیل نزدیک شد؛ دکترین پنج‌محوری او برخلاف نتانیاهو، اقدام نظامی را ابزار اهداف سیاسی قرار می‌دهد.';
  const OTHER_NEWS = 'تلاش دیپلماتیک تهران برای بازگشایی گفت‌وگوهای هسته‌ای در وین با میانجی‌گری اتحادیه اروپا آغاز شد؛ طرفین بر تداوم بازرسی‌ها تأکید کردند.';

  test('ضریب اشتراک — بازنویسیِ بلندِ هم‌محتوا گرفته می‌شود', () => {
    const A = tokensFa(EISENKOT_A);
    const B = tokensFa(EISENKOT_B);
    expect(isDuplicateText(A, B, { strong: 0.55 })).toBe(true);
  });

  test('شباهت دوگرامی — جفت‌واژه‌های مجاورِ همان خبر بالای آستانه', () => {
    const sim = bigramSimilarity(EISENKOT_A, EISENKOT_B);
    expect(sim).toBeGreaterThanOrEqual(BIGRAM_DUP_THRESHOLD);
    // خبرِ متفاوتِ هم‌حوله زیر آستانه می‌ماند
    expect(bigramSimilarity(EISENKOT_A, OTHER_NEWS)).toBeLessThan(BIGRAM_DUP_THRESHOLD);
  });

  test('nearDuplicateFa — جفتِ بازنویسی‌شده تکراری، جفتِ متفاوت سالم', () => {
    expect(nearDuplicateFa(EISENKOT_A, EISENKOT_B)).toBe(true);
    expect(nearDuplicateFa(EISENKOT_A, OTHER_NEWS)).toBe(false);
  });

  test('دو خبرِ واقعاً متفاوت هرگز یکی نمی‌شوند (سفت‌بند ≥۸ توکن مشترک)', () => {
    const X = 'پنتاگون از فروش موشک‌های جدید به ایتالیا خبر داد؛ ارزش قرارداد ۲ میلیارد دلار است.';
    const Y = 'کاخ سفید از مذاکرات صلح میان دو کشور آفریقایی خبر داد؛ توافق در نشست دیروز امضا شد.';
    expect(nearDuplicateFa(X, Y)).toBe(false);
  });

  test('bigramsOf — توالی و نرمال‌سازی عربی/ارقام', () => {
    const b = bigramsOf('ایران و آمریکا');
    expect(b.size).toBeGreaterThanOrEqual(1);
    const b1 = bigramsOf('دولت جديد اسرائيل'); // ي/ء عربی
    const b2 = bigramsOf('دولت جدید اسرائیل'); // فارسی
    expect([...b1].join('|')).toBe([...b2].join('|'));
  });

  test('clusterItems — بازنویسیِ همان خبر درون‌بازه به یک خوشه می‌رود', () => {
    const mkItem = (content: string, h: number): BotItem => ({
      id: `i${h}`, titleKey: `t${h}`, content, language: 'fa', region: 'ایران', sourceName: 'منبع آزمون',
      platform: 'rss', publishedAt: new Date(1700000000000 + h * 600_000), category: 'politics',
    });
    const groups = clusterItems([mkItem(EISENKOT_A, 1), mkItem(EISENKOT_B, 2), mkItem(OTHER_NEWS, 3)]);
    expect(groups.length).toBe(2);
    const eisenkot = groups.find((g) => g.members.length === 2);
    expect(eisenkot).toBeDefined();
  });

  test('freshTweets — توییتِ هم‌متنِ ارسال‌شدهٔ ۳۶ ساعت اخیر بلاک می‌شود', () => {
    const sentTitleTexts = { [EISENKOT_A.slice(0, 160)]: Date.now() };
    const st = { sentIds: {}, sentTitleTexts } as unknown as Parameters<typeof freshTweets>[0];
    const titleSets = Object.keys(sentTitleTexts).map((t) => tokensFa(t));
    const r = freshTweets(st, [{ id: 'tw1', text: EISENKOT_B, createdAt: new Date() } as never], 'test', titleSets, { windowHours: 5, nowMs: Date.now(), limit: 5, rawTexts: Object.keys(sentTitleTexts) });
    expect(r.fresh.length).toBe(0);
    expect(r.blocked).toBe(1);
    // توییت متفاوتِ سالم می‌گذرد
    const r2 = freshTweets(st, [{ id: 'tw2', text: OTHER_NEWS, createdAt: new Date() } as never], 'test', titleSets, { windowHours: 5, nowMs: Date.now(), limit: 5, rawTexts: Object.keys(sentTitleTexts) });
    expect(r2.fresh.length).toBe(1);
  });

  test('سیم‌کشی — لایهٔ دوگرامی: صف خبر حذف شد (۲۳ دسامبر)؛ توییت همان دوگرامی را دارد', () => {
    expect(BOT_SRC).not.toContain('nearDuplicateFa(it.text, s, { jaccard: 0.55 })'); // مسیر بستهٔ خبری حذف
    expect(BOT_SRC).toContain('nearDuplicateFa(tw.text, sent, { jaccard: 0.55 })'); // توییت — زنده
    expect(BOT_SRC).toContain('bigramSimilarity(m.content, it.content) >= 0.46');
  });
});

// ---------- پنجما — گیت تجمع/شعاری ----------

describe('گیت تجمع/شعاری — خواستهٔ ۱۰ دسامبر پنجما', () => {
  test('تجمعات و راهپیمایی‌ها رد می‌شوند', () => {
    expect(isRallySloganText('تجمع اعتراضی دانشجویان در مقابل دانشگاه تهران برگزار شد')).toBe(true);
    expect(isRallySloganText('راهپیمایی روز قدس امسال با حضور گسترده برگزار شد')).toBe(true);
    expect(isRallySloganText('معلمان بازنشسته در چند شهر تجمع اعتراضی برگزار کردند')).toBe(true);
  });

  test('اخبار شعاری رد می‌شوند', () => {
    expect(isRallySloganText('حاضران شعار مرگ بر آمریکا سر دادند و شعار مرگ بر اسرائیل دادند')).toBe(true);
    expect(isRallySloganText('Participants chanted slogans during the protest rally')).toBe(true);
  });

  test('رویداد سنگین در متن — خبر واقعی می‌ماند', () => {
    expect(isRallySloganText('در حاشیهٔ تجمع اعتراضی، انفجار رخ داد و چند نفر کشته شدند')).toBe(false);
    expect(isRallySloganText('تجمع نفتکش‌های تجاری در خلیج فارس افزایش یافت')).toBe(false); // «تجمع» مبهم بی‌پشتیبانِ اعتراضی
  });

  test('گیت در موتور ورودی خبر می‌نشیند — خبر تجمعی حتی با کلیدواژهٔ ایران رد می‌شود', () => {
    const v = intakeVerdict('تجمع اعتراضی دانشجویان در دانشگاه تهران برگزار شد و معترضان شعارهای تازه سر دادند');
    expect(v.ok).toBe(false);
    expect(v.reason).toContain('تجمع');
    const res = filterNewsIntake([{ text: 'راهپیمایی بزرگ در تهران برگزار شد' }], { importance: false });
    expect(res.droppedRally.length).toBe(1);
  });

  test('خبرِ واقعی (جنگ/تحریم) از گیت تجمع نمی‌گذرد — سیم‌کشی دست‌نخورده می‌ماند', () => {
    expect(intakeVerdict('موشک‌های بالستیک ایران در رزمایش مورد آزمایش قرار گرفت').ok).toBe(true);
    expect(BOT_SRC).toContain('isRallySloganText(fa)');
  });
});

// ---------- هفتم — اینفوگرافیک تحلیل‌ها ----------

const SAMPLE_GEO = `🧭 محور مذاکرات و فشار تحریمی بر ایران در کانون توجه دو طیف

🔍 تحلیل
• گشایش مجدد پای مذاکره‌کنندگان در وین با میانجی‌گری اروپا نشانهٔ بازگشت مسیر دیپلماسی است؛ هر دو طیف این را «تنفس دیپلماتیک» می‌خوانند اما از پیامد آن با خوش‌بینی متفاوت می‌گویند.
• فشار تحریمی جدید بر شبکهٔ صادرات نفت ایران در رسانه‌های همسو «آزمون اقتدار» و در رسانه‌های مخالف «اثبات کارایی فشار» توصیف شده؛ تضاد روایت‌ها بر سر اثر واقعی آن است.
• تحرکات نظامی در تنگهٔ هرمز نسبت به بازهٔ قبل آرام‌تر است؛ هر دو روایت بر پرهیز از درگیری مستقیم متمرکزند.

🔮 چشم‌انداز بازهٔ بعد
• واکنش اروپا به پاسخ تهران باید رصد شود؛ احتمال نشست فوری شورای امنیت در صورت شکست گفت‌وگوها جدی است.`;

describe('اینفوگرافیک تحلیل‌ها — خواستهٔ ۱۰ دسامبر هفتم', () => {
  test('پارس ساختار مدل — عنوان، دو بخش، بندها', () => {
    const p = parseAnalysisSections(SAMPLE_GEO);
    expect(p.title).toBe('محور مذاکرات و فشار تحریمی بر ایران در کانون توجه دو طیف');
    expect(p.sections.length).toBe(2);
    expect(p.sections[0]!.icon).toBe('🔍');
    expect(p.sections[0]!.header).toBe('تحلیل');
    expect(p.sections[0]!.items.length).toBe(3);
    expect(p.sections[1]!.header).toBe('چشم‌انداز بازهٔ بعد');
    expect(p.sections[1]!.items.length).toBe(1);
  });

  test('پارس ساختار سحرگاهی — بخش‌های شماره‌دار + منابع', () => {
    const dawn = `🧭 روزی از مذاکره و موشک\n\n📌 رویدادهای کلیدی\n۱. ایران و آمریکا در مسقط گفت‌وگو کردند؛ توافق در دسترس توصیف شد.\n۲. حوثی‌ها یک پهپاد رهگیری کردند؛ خسارتی گزارش نشد.\n\n🔍 تحلیل و پیامدها\n• مسیر مسقط می‌تواند به شروع مذاکرات فنی برگردد؛ فاصلهٔ روایت دو طیف بر سر «توافق نزدیک» است.\n\n🗞 منابع: رویترز، الجزیره، تسنیم`;
    const p = parseAnalysisSections(dawn);
    expect(p.title).toBe('روزی از مذاکره و موشک');
    expect(p.sections.length).toBe(3);
    expect(p.sections[0]!.items.length).toBe(2);
    expect(p.sections[2]!.header).toBe('منابع');
    expect(p.sections[2]!.items[0]).toContain('رویترز');
  });

  test('خلاصه‌برداری هوشمندانه — برش در مرز جمله با «…» صادقانه', () => {
    const long = 'جملهٔ اول کامل اینجاست. جملهٔ دوم هم همین‌طور ادامه دارد و طولانی‌تر است تا از سقف بگذرد. جملهٔ سوم.';
    const r = smartTrimFa(long, 60);
    expect(r.trimmed).toBe(true);
    expect(r.text.endsWith('…')).toBe(true);
    expect(r.text.length).toBeLessThanOrEqual(62);
    const r2 = smartTrimFa('کوتاه.', 60);
    expect(r2.trimmed).toBe(false);
    expect(r2.text).toBe('کوتاه.');
  });

  test('صفحه‌بندی — تحلیل معمولی چند صفحهٔ مربعی موزون؛ بخش عظیم با سربرگ «(ادامه)»', () => {
    const pages1 = paginateAnalysisSections({ headline: 'تحلیل جامع صبحگاهی رصدبان', analysisTitle: 'محور مذاکرات', sections: parseAnalysisSections(SAMPLE_GEO).sections.map((s) => ({ header: s.header, icon: s.icon, items: s.items.map((t) => ({ text: t })) })) }, 8);
    // ۱۱ دسامبر — پوستر مربع ۱۰۸۰: بندهای ~۳خطی نمیشود در یک صفحه؛ موزون میان صفحات می‌شوند
    expect(pages1.length).toBe(2);
    expect(pages1[0]!.sections[0]!.items.length).toBe(2); // موزون — نه ۳+۱
    // بخشِ عظیم — شکستن با سربرگ «(ادامه)»؛ صفحات از سقف بگذرند →
    // رندرکننده (renderAnalysisCardPages) [] صادقانه می‌دهد و فراخواننده به متن کامل می‌رود.
    const big = { headline: 'کارت بزرگ', sections: [{ header: 'تحلیل', icon: '🔍', items: Array.from({ length: 10 }, (_, i) => ({ text: `بند شمارهٔ ${i + 1} — متن نسبتاً بلند برای پرکردن صفحه و آزمون شکستن بخش عظیم در چند صفحه؛ جملهٔ دوم همین بند.` })) }] };
    const pagesN = paginateAnalysisSections(big, 8);
    expect(pagesN.length).toBeGreaterThan(1);
    expect(pagesN[1]!.sections.some((s) => s.header.includes('ادامه'))).toBe(true);
  });

  test('SVG کارت — سربرگ، چیپ عنوان، بخش‌ها و شماره‌های فارسی', () => {
    const p = parseAnalysisSections(SAMPLE_GEO);
    const svg = makeAnalysisCardSvg({
      headline: 'تحلیل جامع صبحگاهی رصدبان',
      analysisTitle: p.title,
      sections: p.sections.map((s) => ({ header: s.header, icon: s.icon, items: s.items.map((t, i) => ({ text: t, num: `${i + 1}` })) })),
    }, 8);
    expect(svg).toContain('تحلیل جامع صبحگاهی رصدبان');
    expect(svg).toContain('محور مذاکرات');
    expect(svg).toContain('تحلیل'); // سربرگ بخش
    expect(svg).toContain('چشم‌انداز بازهٔ بعد');
    expect(svg).not.toContain('undefined');
    // ارتفاع در سقف صفحهٔ ۲۱۰۰ — واحد سنجش صفحه‌بندی
    const fixed = analysisPageFixed({ headline: 'h', sections: [] }, 0);
    expect(fixed).toBeGreaterThan(200);
  });

  test('سیم‌کشی — مسیر سحرگاهی حذف (۲۳ دسامبر)؛ تحلیل تصویری روز = جمع‌بندی یک‌صفحه‌ای ۲۲:۰۰', () => {
    expect(BOT_SRC).not.toContain("headline: 'خلاصه اخبار سحرگاهی'"); // سحرگاهی با بستهٔ خبری حذف شد
    expect(BOT_SRC).toContain('parseAnalysisSections(finalBody)'); // تحلیل ژئو (نیروی مرده) — ماژول زنده
    expect(BOT_SRC).toContain('const aiImg = await generateAiInfographic(prompt, CFG.geminiKeys, CFG.openrouterKey)'); // ماژول تصویر مولد
    expect(BOT_SRC).toContain('renderNightlyImagePng({'); // ۲۳ دسامبر — «در قالب یه عکس»
    expect(BOT_SRC).not.toContain('if (!cardOk) {'); // پشتیبان کارت سحرگاهی حذف شد
  });
});
