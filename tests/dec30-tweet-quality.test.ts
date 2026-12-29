/**
 * ممیزی ۳۰ دسامبر ۲۰۲۶ — شکایت زندهٔ کاربر: «الآن متن توییتها رو دیدم، افتضاح بود،
 * ترجمهٔ ناقص، کلمات روسی و انگلیسی، متن توییت ناقص و…»
 *
 * سه ریشه و سه ترمیم — این تست‌ها همهٔ مسیرهای خالص را پوشش می‌دهند (شبکه ماک می‌شود):
 *  ۱) «متن توییت ناقص»: خط زمانی سندیکاسیون پست‌های بلند را در ~۲۷۵-۲۸۰ نویسه می‌بُرد
 *     (شاهد زنده: CENTCOM «…launched the sea drone from Iran's https://t.co/…»)؛
 *     ترمیم‌گرِ ۲۳ دسامبر فقط دو سرویسِ ازکارافتاده را می‌شناخت (tweet-result → Forbidden،
 *     oembed → پاسخ تهی) و پذیرشِ طولی‌اش متنِ کاملِ بی‌لینکِ فِکسیتر را هم «کوتاه‌تر» می‌پنداشت.
 *     حالا: fxtwitter/vxtwitter اول + مقایسهٔ «طول محتوا بدون t.co».
 *  ۲) «کلمات روسی و انگلیسی»: گارد دوزبانهٔ ۲۷ دسامبر فقط جملهٔ تمام‌لاتین می‌گرفت؛
 *     جملهٔ تمام‌سیریلیک (روسی/اوکراینی — زلنسکی/مدودف) از همهٔ گیت‌ها رد می‌شد. حالا
 *     گارد «جملهٔ تمام‌بیگانه» برای همهٔ خط‌ها + سپر روی «خروجیِ» ترجمه در gateFa.
 *  ۳) «ترجمهٔ ناقص»: ترجمهٔ وفادارِ متنِ بریده = ترجمهٔ ناقص؛ ریشه با ۱ حل می‌شود و
 *     ویرایشگر ادبی حالا نشتِ واژهٔ سیریلیک را هم آشکار می‌کند (needsFaPolish).
 *
 * اجرا: bun test tests/dec30-tweet-quality.test.ts
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  hasMixedForeignSentences,
  hasMixedLatinSentences,
  isFullForeignSentence,
  needsTranslationLang,
  stripForeignSentences,
  stripLatinSentences,
} from '../bot/lang';
import {
  contentLengthWithoutTco,
  fetchFullTweetText,
  needsFaPolish,
  parseFxTweetText,
  syndicationTokenOf,
  tweetTextFromOembedHtml,
} from '../bot/persons-intel';
import { tweetDisplayBody } from '../bot/bundle';
import { gateFa } from '../bot/bot';

const realFetch = globalThis.fetch;

beforeEach(() => {
  // هیچ تستی نباید به شبکه بزند — fetch پیش‌فرض صریحاً خطا می‌دهد
  globalThis.fetch = (async () => {
    throw new Error('NO-NETWORK-IN-TEST');
  }) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

// ── شواهد زندهٔ ۳۰ دسامبر (syndication.twitter.com) ──
const CENTCOM_TRUNCATED =
  "CENTCOM forces destroyed an Iranian sea drone suspected of attempting to lay mines in the Strait of Hormuz, Dec. 28. A U.S. military aircraft struck the unmanned vessel using precision munitions after the Islamic Revolutionary Guard Corps launched the sea drone from Iran's https://t.co/bKI5Y2EPPx";
const CENTCOM_FULL =
  "CENTCOM forces destroyed an Iranian sea drone suspected of attempting to lay mines in the Strait of Hormuz, Dec. 28. A U.S. military aircraft struck the unmanned vessel using precision munitions after the Islamic Revolutionary Guard Corps launched the sea drone from Iran's central coastal area.";
const RU_SENT = 'Сторонники мира выступают за переговоры и прекращение огня.';
const LAT_SENT = 'Minister of Foreign Affairs announced the agreement this evening.';
const FA_OK = 'وزیر خارجهٔ آمریکا از توافق تازه خبر داد و گفت مذاکرات ادامه دارد.';

describe('۱) متن توییت ناقص — آشکارساز بریدگی و ترمیم‌گر', () => {
  test('looksTruncatedTweetText — شاهد CENTCOM بریده است (با لینک رسانه، بی‌علامت پایان)', async () => {
    // import دیرهنگام برای دسترسی به آشکارساز
    const { looksTruncatedTweetText } = await import('../bot/persons-intel');
    expect(looksTruncatedTweetText(CENTCOM_TRUNCATED)).toBe(true);
    expect(looksTruncatedTweetText(CENTCOM_FULL)).toBe(false);
    expect(looksTruncatedTweetText('خبر کوتاه https://t.co/abc')).toBe(false); // <۱۲۰ نویسه
    expect(looksTruncatedTweetText('بیانیهٔ رسمی دربارهٔ قدس و آزادی قدس و مقاومت و… #مقاومت')).toBe(false);
    expect(looksTruncatedTweetText('متن آزمایشی که در میانهٔ جمله بریده شده است و ادامه ندارد و برای رسیدن به آستانهٔ لازم باید طولش را زیاد کنیم تا آشکارساز آن را بریدهٔ سندیکاسیون بیندیشد و درست همان گونه که انتظار داریم مثبت شود و این جملهٔ طولانی هم بدون هیچ علامت پایان جمله‌ای به پایان می‌رسد تا سنجش نهایی درست انجام گیرد و بریده بودن ثابت شود')).toBe(true);
  });

  test('contentLengthWithoutTco — مقایسهٔ عادلانه؛ لینک رسانه شمرده نمی‌شود', () => {
    expect(contentLengthWithoutTco(CENTCOM_TRUNCATED)).toBeLessThan(contentLengthWithoutTco(CENTCOM_FULL));
    // متنِ بریده (۲۹۷ با لینک) و متنِ کامل (۲۹۵ بی‌لینک) — محتوای کاملِ کامل، بلندتر است
    expect(contentLengthWithoutTco(CENTCOM_TRUNCATED)).toBeLessThanOrEqual(275);
  });

  test('parseFxTweetText — پاسخ fxtwitter و vxtwitter هر دو خوانده می‌شود', () => {
    expect(parseFxTweetText({ code: 200, tweet: { text: CENTCOM_FULL } })).toBe(CENTCOM_FULL);
    expect(parseFxTweetText({ text: 'متن vxtwitter آزمایشی.' })).toBe('متن vxtwitter آزمایشی.');
    expect(parseFxTweetText({ tweet: {} })).toBeNull();
    expect(parseFxTweetText(null)).toBeNull();
  });

  test('fetchFullTweetText — fxtwitter اول است؛ متنِ کاملِ بی‌لینکِ «کوتاه‌ترِ خام» پذیرفته می‌شود', async () => {
    const calledUrls: string[] = [];
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      const u = String(url);
      calledUrls.push(u);
      if (u.startsWith('https://api.fxtwitter.com/')) {
        return new Response(JSON.stringify({ code: 200, tweet: { text: CENTCOM_FULL } }), { status: 200 });
      }
      throw new Error('provider failed: ' + u); // بقیهٔ تأمین‌کننده‌ها به دردسر می‌خورند
    }) as unknown as typeof fetch;
    const full = await fetchFullTweetText('CENTCOM', '2137692876062515306', CENTCOM_TRUNCATED);
    expect(full).toBe(CENTCOM_FULL);
    expect(calledUrls).toHaveLength(1); // fxtwitter کافی بود — بقیه صدا زده نشدند
    expect(calledUrls[0]).toContain('api.fxtwitter.com');
  });

  test('fetchFullTweetText — fxtwitter مفت بخورد → vxtwitter امتحان می‌شود', async () => {
    const order: string[] = [];
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      const u = String(url);
      order.push(u.split('/')[2]!);
      if (u.startsWith('https://api.vxtwitter.com/')) {
        return new Response(JSON.stringify({ text: CENTCOM_FULL }), { status: 200 });
      }
      return new Response('{"error":"Forbidden."}', { status: 403 });
    }) as unknown as typeof fetch;
    const full = await fetchFullTweetText('CENTCOM', '2137692876062515306', CENTCOM_TRUNCATED);
    expect(full).toBe(CENTCOM_FULL);
    expect(order[0]).toBe('api.fxtwitter.com');
    expect(order[1]).toBe('api.vxtwitter.com');
  });

  test('fetchFullTweetText — همهٔ تأمین‌کننده‌ها مردند → null صادقانه (هیچ ساختگی)', async () => {
    globalThis.fetch = (async () => new Response('{"error":"Forbidden."}', { status: 403 })) as unknown as typeof fetch;
    const r = await fetchFullTweetText('CENTCOM', '2137692876062515306', CENTCOM_TRUNCATED);
    expect(r).toBeNull();
  });

  test('syndicationTokenOf — فرمول رسمی ویجت دست‌نخورده', () => {
    expect(syndicationTokenOf('2137692876062515306').length).toBeGreaterThan(0);
  });

  test('tweetTextFromOembedHtml — تگ/موجودیت/t.co پاک می‌شود', () => {
    const html = '<blockquote><p>سلام &amp; خداحافظ https://t.co/xyz123</p></blockquote>';
    expect(tweetTextFromOembedHtml(html)).toBe('سلام & خداحافظ');
  });
});

describe('۲) کلمات روسی و انگلیسی — گارد جملهٔ تمام‌بیگانه', () => {
  test('isFullForeignSentence — سیریلیک/لاتین/عبری = بیگانه؛ فارسیِ با برند لاتین = نه', () => {
    expect(isFullForeignSentence(RU_SENT)).toBe(true);
    expect(isFullForeignSentence(LAT_SENT)).toBe(true);
    expect(isFullForeignSentence('Israel must strike now, and the deal is done.' )).toBe(true);
    expect(isFullForeignSentence('דיווחים על מבצע צבאי באזור')).toBe(true);
    expect(isFullForeignSentence(FA_OK)).toBe(false);
    expect(isFullForeignSentence('اپلیکیشن بی‌سانسور از Radio Farda راه‌اندازی شد.')).toBe(false);
  });

  test('hasMixedForeignSentences — فارسی + جملهٔ روسی آشکار می‌شود؛ فارسیِ سالم نه', () => {
    const dirty = `${FA_OK} ${RU_SENT}`;
    expect(hasMixedForeignSentences(dirty)).toBe(true);
    expect(hasMixedForeignSentences(FA_OK)).toBe(false);
    expect(hasMixedForeignSentences(RU_SENT)).toBe(false); // اساساً فارسی نیست — دروازهٔ needsTranslation
    expect(hasMixedForeignSentences('متن کوتاه')).toBe(false);
  });

  test('stripForeignSentences — جملهٔ روسی حذف، فارسی می‌ماند؛ برند لاتینِ داخل جملهٔ فارسی می‌ماند', () => {
    const dirty = `${FA_OK} ${RU_SENT}`;
    const out = stripForeignSentences(dirty);
    expect(out).toBe(FA_OK);
    expect(out).not.toContain('Сторонники');
    const withBrand = stripForeignSentences('اپلیکیشن بی‌سانسور از Radio Farda راه‌اندازی شد. کاربران کتاب می‌خوانند.');
    expect(withBrand).toContain('Radio Farda');
  });

  test('stripLatinSentences — مورد ۲۷ دسامبر (فؤاد حسین) هنوز پاس می‌شود', () => {
    const dirty = 'فؤاد حسین گفت مذاکرات ادامه دارد. Minister of Foreign Affairs announced the deal.';
    expect(hasMixedLatinSentences(dirty)).toBe(true);
    const out = stripLatinSentences(dirty);
    expect(out).toBe('فؤاد حسین گفت مذاکرات ادامه دارد.');
  });

  test('گارد زبانی پایه — متن تمام‌روسی نیازمند ترجمه است (رفتار قدیم دست‌نخورده)', () => {
    expect(needsTranslationLang(RU_SENT)).toBe(true);
    expect(needsTranslationLang(FA_OK)).toBe(false);
  });

  test('needsFaPolish — نشت واژهٔ سیریلیک ویرایش را می‌خواهد؛ فارسیِ سالم نه', () => {
    expect(needsFaPolish('زلینسکی گفت گفتگوها ادامه دارد но переговоры сложные هستند و ادامه دارد')).toBe(true);
    expect(needsFaPolish(FA_OK)).toBe(false);
    expect(needsFaPolish('وزیر امور خارجهٔ اوکراین گفت گفتگوها ادامه دارد ولی بر سر این نکته توافق نشد:')).toBe(true); // پایان آویزان — قدیم
  });
});

describe('۳) سپر نمایش — tweetDisplayBody و gateFa', () => {
  test('tweetDisplayBody — جملهٔ روسیِ نشته از ترجمه پیش از نمایش حذف می‌شود', () => {
    const dirty = `${FA_OK} ${RU_SENT}`;
    const out = tweetDisplayBody(undefined, dirty, 'ولودیمیر زلنسکی (رئیس‌جمهور اوکراین)');
    expect(out).toContain('ولودیمیر زلنسکی');
    expect(out).toContain(FA_OK);
    expect(out).not.toContain('Сторонники');
  });

  test('tweetDisplayBody — ترجمهٔ سالم دست‌نخورده می‌ماند', () => {
    const out = tweetDisplayBody(undefined, FA_OK, 'دونالد ترامپ (رئیس‌جمهور آمریکا)');
    expect(out).toBe('دونالد ترامپ (رئیس‌جمهور آمریکا): ' + FA_OK);
  });

  test('gateFa — فارسیِ تک‌زبانه بی‌هیچ درخواستِ شبکه همان برمی‌گردد', async () => {
    // fetch در beforeEach خطا می‌دهد؛ اگر gateFa به شبکه بزند تست مرد است
    const r = await gateFa(FA_OK);
    expect(r).toBe(FA_OK);
  });

  test('gateFa — متنِ بی‌نویسه (عدد/نشانه) همان برمی‌گردد', async () => {
    const r = await gateFa('۱۲۳۴۵ - ۶۷۸۹');
    expect(r).toBe('۱۲۳۴۵ - ۶۷۸۹');
  });
});
