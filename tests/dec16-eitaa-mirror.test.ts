/**
 * آزمونهای ۱۶ دسامبر ۲۰۲۶ — آینهٔ ایتا (خواستهٔ کاربر):
 * «میخوام همزمان کل اخبار و... ای که به بله ارسال میشه به ایتا هم ارسال بشه»
 * (API ایتایار eitaayar.ir: getMe / sendMessage / sendFile — مستند PDF کاربر).
 *
 * پوشش:
 *  ۱) متن ساده: stripHtmlToPlain (تگ‌ها حذف + موجودیت‌ها باز) + شکستن چانک ≤۳۰۰۰.
 *  ۲) پیکربندی: EITAA_TOKEN / EITAA_CHAT_ID / EITAA_CHAT_IDS (چندتایی، بدون @).
 *  ۳) آینه‌های واقعی با fetch ساختگی: sendMessage فرم‌دار، sendFile مالتی‌پارت،
 *     متن HTML → ساده در بدنهٔ ارسالی، عکس با آدرس (دانلود → آپلود؛ شکست دانلود → کپشن متنی).
 *  ۴) اصول ایمنی: DRY_RUN خاموش؛ بدون توکن/مقصد هیچ فراخوانی؛ خطا هرگز به بیرون نمی‌ریزد
 *     (resolve همیشه)؛ خاموشیِ شکست پیاپی (مدار قطع) پس از EITAA_FAIL_BREAKER.
 *  ۵) قلاب‌های bot.ts: آینه در همهٔ مسیرهای ارسال بله نشسته (شمار قلاب‌ها ≥ ۳۵).
 *  ۶) ورک‌فلو: سکرت‌های EITAA_TOKEN/EITAA_CHAT_ID به ربات رسیده‌اند.
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  EITAA_TEXT_LIMIT, EITAA_FAIL_BREAKER, EITAA_API_BASE,
  stripHtmlToPlain, splitEitaaText, eitaaToken, eitaaChatIds, isEitaaMirrorArmed,
  eitaaGetMe, mirrorEitaaText, mirrorEitaaFile, mirrorEitaaPhotoUrl,
  eitaaMirrorStats, resetEitaaMirrorForTest,
} from '../bot/eitaa';

const realFetch = globalThis.fetch;
const ENV = { ...process.env };

beforeEach(() => { resetEitaaMirrorForTest(); });
afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...ENV };
});

// ── ۱ — متن سادهٔ ایتا ────────────────────────────────────────────────

describe('۱۶ دسامبر — متن ساده (ایتا parse_mode ندارد)', () => {
  test('stripHtmlToPlain: تگ‌ها حذف + موجودیت‌ها باز + خطوط خالی فشرده', () => {
    const html = '<b>خبر فوری</b> — Source&nbsp;X\n\n\n<i>خط دوم</i> &amp; more';
    expect(stripHtmlToPlain(html)).toBe('خبر فوری — Source X\n\nخط دوم & more');
  });

  test('stripHtmlToPlain: کپی ایتا موسوم نبود — متن خالی بی‌خطر', () => {
    expect(stripHtmlToPlain('')).toBe('');
    expect(stripHtmlToPlain('   <b></b>  ')).toBe('');
  });

  test('splitEitaaText: چانک‌ها هرگز از سقف بزرگ‌تر نیستند؛ مرز خط رعایت می‌شود', () => {
    const text = Array.from({ length: 90 }, (_, i) => `سطر ${i + 1} — متن آزمون`).join('\n');
    const chunks = splitEitaaText(text, 100);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(100);
    // هیچ سطری از دست نمی‌رود
    expect(chunks.join('\n')).toContain('سطر 1 —');
    expect(chunks.join('\n')).toContain('سطر 90 —');
  });

  test('splitEitaaText: خطِ یگانهٔ بلند از سقف سخت می‌شکند', () => {
    const chunks = splitEitaaText('ا'.repeat(EITAA_TEXT_LIMIT + 250));
    expect(chunks.length).toBe(2);
    expect(chunks[0]!.length).toBe(EITAA_TEXT_LIMIT);
    expect(chunks[1]!.length).toBe(250);
  });

  test('سقف‌های ماژول مطابق مستند پنل ایتایار محافظه‌کارانه‌اند', () => {
    expect(EITAA_TEXT_LIMIT).toBe(3000);
    expect(EITAA_API_BASE).toBe('https://eitaayar.ir/api');
  });
});

// ── ۲ — پیکربندی ─────────────────────────────────────────────────────

describe('۱۶ دسامبر — پیکربندی توکن/مقصد', () => {
  test('EITAA_CHAT_IDS چندتایی با ویرگول/فاصله؛ @ حذف می‌شود', () => {
    delete process.env.EITAA_CHAT_ID;
    process.env.EITAA_CHAT_IDS = 'myChan, @second_one  536416';
    expect(eitaaChatIds()).toEqual(['myChan', 'second_one', '536416']);
  });

  test('EITAA_CHAT_ID تکی؛ بی‌@', () => {
    delete process.env.EITAA_CHAT_IDS;
    process.env.EITAA_CHAT_ID = '@raadban_news';
    expect(eitaaChatIds()).toEqual(['raadban_news']);
  });

  test('مسلح = توکن + دست‌کم یک مقصد؛ خالی = غیرمسلح', () => {
    // ایزوله از فایل پیکربندی ریپو — فقط env (فایل واقعی از ۱۷ دسامبر rasaddban دارد)
    process.env.BOT_CONFIG_FILE = 'tests/tmp-nonexistent-eitaa-config.json';
    process.env.EITAA_TOKEN = 'bot1:x';
    process.env.EITAA_CHAT_IDS = 'ch1';
    expect(isEitaaMirrorArmed()).toBe(true);
    process.env.EITAA_CHAT_IDS = '';
    expect(isEitaaMirrorArmed()).toBe(false);
    process.env.EITAA_TOKEN = '';
    expect(isEitaaMirrorArmed()).toBe(false);
  });

  test('مقصد از فایل bot-config.json (eitaaChatId) وقتی سکرت نیست — ۱۷ دسامبر', () => {
    delete process.env.EITAA_CHAT_IDS;
    delete process.env.EITAA_CHAT_ID;
    delete process.env.BOT_CONFIG_FILE;
    // فایل واقعی ریپو مقصد rasaddban (username کانال ایتا بدون @) را دارد
    expect(eitaaChatIds()).toEqual(['rasaddban']);
    process.env.EITAA_TOKEN = 'bot1:x';
    expect(isEitaaMirrorArmed()).toBe(true);
    // سکرت محیطی اولویت دارد بر فایل
    process.env.EITAA_CHAT_ID = 'secret_chan';
    expect(eitaaChatIds()).toEqual(['secret_chan']);
  });
});

// ── ۳/۴ — آینه‌های واقعی با fetch ساختگی ─────────────────────────────

type Call = { url: string; init?: RequestInit & { body?: unknown } };
const calls: Call[] = [];
function mockFetch(handler: (url: string, body: unknown) => { status: number; text: string }): void {
  calls.length = 0;
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    const u = String(url);
    calls.push({ url: u, init });
    const r = handler(u, init?.body);
    return new Response(r.text, { status: r.status });
  }) as unknown as typeof fetch;
}
const bodyText = (b: unknown): string => (typeof b === 'string' ? b : '');

describe('۱۶ دسامبر — آینهٔ پیام متنی (sendMessage)', () => {
  test('URL طبق مستند: /api/{token}/{method}؛ بدنه فرم chat_id+text؛ متن HTML ساده شد', async () => {
    process.env.EITAA_TOKEN = 'bot536416:test-uuid';
    process.env.EITAA_CHAT_ID = 'my_ch';
    mockFetch(() => ({ status: 200, text: '{"ok":true,"result":{"message_id":85917}}' }));
    const ok = await mirrorEitaaText('<b>خبر آزمون</b> — متن <i>ساده</i> می‌شود');
    expect(ok).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]!.url).toBe(`${EITAA_API_BASE}/bot536416:test-uuid/sendMessage`);
    const body = bodyText(calls[0]!.init?.body);
    expect(body).toContain('chat_id=my_ch');
    expect(decodeURIComponent(body.replace(/\+/g, ' '))).toContain('خبر آزمون — متن ساده می‌شود');
    expect(body).not.toContain('%3Cb%3E'); // تگ HTML در ایتا نمی‌رود
    expect(eitaaMirrorStats().sent).toBe(1);
  });

  test('متن بلند → چند پیام پیاپی (چانک ≤ سقف)', async () => {
    process.env.EITAA_TOKEN = 't1:x';
    process.env.EITAA_CHAT_ID = 'ch';
    mockFetch(() => ({ status: 200, text: '{"ok":true}' }));
    await mirrorEitaaText(`سطر آزمون\n`.repeat(1200)); // ~۱۰۸۰۰ نویسه → ۴ چانک
    expect(calls.length).toBeGreaterThanOrEqual(3);
    for (const c of calls) expect(bodyText(c.init?.body)).toContain('chat_id=ch');
  });
});

describe('۱۶ دسامبر — آینهٔ فایل (sendFile)', () => {
  test('آپلود multipart با نام فایل + کپشن؛ FormData به متد POST می‌رود', async () => {
    process.env.EITAA_TOKEN = 't2:x';
    process.env.EITAA_CHAT_ID = 'ch2';
    mockFetch(() => ({ status: 200, text: '{"ok":true,"result":{"message_id":1}}' }));
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const ok = await mirrorEitaaFile(png, 'raadban-news-1.png', '📊 <b>کارت خبری</b> ۱', 'image/png');
    expect(ok).toBe(true);
    expect(calls.length).toBe(1);
    expect(calls[0]!.url.endsWith('/t2:x/sendFile')).toBe(true);
    expect((calls[0]!.init?.body) instanceof FormData).toBe(true);
    expect(calls[0]!.init?.method).toBe('POST');
  });
});

describe('۱۶ دسامبر — آینهٔ عکس با آدرس (دانلود سپس آپلود)', () => {
  test('دانلود موفق → sendFile؛ شکست دانلود → کپشن به‌صورت پیام متنی می‌رود', async () => {
    process.env.EITAA_TOKEN = 't3:x';
    process.env.EITAA_CHAT_ID = 'ch3';
    // بار اول: دانلود عکس (image/jpeg بایت‌ها)؛ بار دوم: sendFile موفق
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, init });
      if (u.includes('cdn.example')) { // دانلود عکس — بایت‌های JPEG
        return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1]), { status: 200, headers: { 'content-type': 'image/jpeg' } });
      }
      return new Response('{"ok":true}', { status: 200 });
    }) as unknown as typeof fetch;
    const ok = await mirrorEitaaPhotoUrl('http://cdn.example/news.jpg', 'خبر با عکس');
    expect(ok).toBe(true);
    expect(calls.some((c) => c.url === 'http://cdn.example/news.jpg')).toBe(true);
    expect(calls.some((c) => c.url.endsWith('/t3:x/sendFile'))).toBe(true);

    // دانلود می‌شکند → فقط کپشن متنی
    resetEitaaMirrorForTest(); calls.length = 0;
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, init });
      if (u.includes('cdn.example')) throw new TypeError('fetch failed');
      return new Response('{"ok":true}', { status: 200 });
    }) as unknown as typeof fetch;
    const ok2 = await mirrorEitaaPhotoUrl('http://cdn.example/gone.jpg', 'کپشن عکس گمشده');
    expect(ok2).toBe(true);
    expect(calls.some((c) => c.url.endsWith('/t3:x/sendMessage'))).toBe(true);
    expect(decodeURIComponent(bodyText(calls.find((c) => c.url.endsWith('/t3:x/sendMessage'))?.init?.body).replace(/\+/g, ' '))).toContain('کپشن عکس گمشده');
  });
});

describe('۱۶ دسامبر — اصول ایمنی آینه', () => {
  test('DRY_RUN: هیچ فراخوانی ایتا (پیش‌نمایش چیزی نمی‌فرستد)', async () => {
    process.env.DRY_RUN = '1';
    process.env.EITAA_TOKEN = 't:x';
    process.env.EITAA_CHAT_ID = 'ch';
    mockFetch(() => ({ status: 200, text: '{"ok":true}' }));
    expect(await mirrorEitaaText('متن پیش‌نمایش')).toBe(false);
    expect(await mirrorEitaaFile(new Uint8Array([1]), 'a.png')).toBe(false);
    expect(calls.length).toBe(0);
  });

  test('بدون توکن/مقصد: بدون فراخوانی، false صادقانه', async () => {
    delete process.env.EITAA_TOKEN;
    delete process.env.EITAA_CHAT_ID;
    delete process.env.EITAA_CHAT_IDS;
    mockFetch(() => ({ status: 200, text: '{"ok":true}' }));
    expect(await mirrorEitaaText('متن')).toBe(false);
    expect(calls.length).toBe(0);
  });

  test('خطای ایتا هرگز به فراخواننده نمی‌ریزد؛ آمار ناموفق شمرده می‌شود', async () => {
    process.env.EITAA_TOKEN = 't:x';
    process.env.EITAA_CHAT_ID = 'ch';
    mockFetch(() => ({ status: 400, text: '{"ok":false,"description":"Bad Request: chat not found"}' }));
    await expect(mirrorEitaaText('متن')).resolves.toBe(false);
    expect(eitaaMirrorStats().failed).toBe(1);
  });

  test(`مدار قطع: ${EITAA_FAIL_BREAKER} شکست پیاپی → خاموشی تا پایان اجرا`, async () => {
    process.env.EITAA_TOKEN = 't:x';
    process.env.EITAA_CHAT_ID = 'ch';
    mockFetch(() => ({ status: 500, text: '{"ok":false}' }));
    for (let i = 0; i < EITAA_FAIL_BREAKER; i++) await mirrorEitaaText('متن');
    expect(eitaaMirrorStats().offByFails).toBe(true);
    // پس از قطع: فراخوانی بعدی هیچ تماسی نمی‌گیرد
    calls.length = 0;
    await mirrorEitaaText('دیگر نمی‌رود');
    expect(calls.length).toBe(0);
  });

  test('eitaaGetMe: پاسخ ok مستند پنل پارس می‌شود', async () => {
    mockFetch(() => ({ status: 200, text: '{"ok":true,"result":{"id":536416,"is_bot":false}}' }));
    const r = await eitaaGetMe('bot536416:x');
    expect(r.ok).toBe(true);
  });
});

// ── ۵/۶ — قلاب‌های bot.ts و ورک‌فلو ───────────────────────────────────

describe('۱۶ دسامبر — قلاب‌های آینه در bot.ts و ورک‌فلو', () => {
  test('آینه در همهٔ مسیرهای ارسال بله نشسته (شمار قلاب ≥ ۳۵)', () => {
    const src = readFileSync('bot/bot.ts', 'utf8');
    const hooks = src.match(/await mirrorEitaa/g) ?? [];
    expect(hooks.length).toBeGreaterThanOrEqual(35);
    expect(src).toContain("from './eitaa'");
  });

  test('اعلان مدیر (داخلی) آینه نمی‌گیرد — پیام‌های BALE_ADMIN_CHAT به ایتا نمی‌روند', () => {
    const src = readFileSync('bot/bot.ts', 'utf8');
    const adminIdx = src.indexOf('sendBaleMessage(CFG.token, adminChat');
    expect(adminIdx).toBeGreaterThan(0);
    // در پنجرهٔ ±۴۰۰ نویسهٔ اعلان مدیر، هیچ فراخوانی آینه نباید باشد
    const window = src.slice(Math.max(0, adminIdx - 200), adminIdx + 400);
    expect(window.includes('mirrorEitaa')).toBe(false);
  });

  test('ورک‌فلو: سکرت‌های EITAA_TOKEN/EITAA_CHAT_ID به ربات رسیده‌اند', () => {
    const yml = readFileSync('.github/workflows/bale-bot.yml', 'utf8');
    expect(yml).toContain('EITAA_TOKEN: ${{ secrets.EITAA_TOKEN }}');
    expect(yml).toContain('EITAA_CHAT_ID: ${{ secrets.EITAA_CHAT_ID }}');
  });
});
