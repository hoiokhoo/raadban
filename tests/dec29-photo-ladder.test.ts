/**
 * ممیزی شبانهٔ ۲۹ دسامبر ۲۰۲۶ (Job 587993) — ترمیم «message is too long»:
 * ~۲۳٪ تلاش‌های sendPhoto با URL (کپشن‌های ۹۴ تا ۴۷۵ نویسه — زیر هر سقفی) از سمت سرور بله
 * با «HTTP 400: Bad Request: message is too long» رد می‌شدند؛ همان آیتم‌ها با دانلود+آپلود
 * multipart موفق تحویل می‌شدند. نردبان جدید: دانلود-اول → آپلود (با ثبت ممیزی) و URL فقط
 * پشتیبانِ دانلودِ ناموفق. این تست‌ها شبکه را ماک می‌کنند — بدون هیچ درخواست واقعی.
 * اجرا: bun test tests/dec29-photo-ladder.test.ts
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { drainSendAudit, sendBalePhotoBytes, sendBalePhotoLadder } from '../bot/bot';

const realFetch = globalThis.fetch;

/** تصویر ساختگی معتبر برای fetchImageBytes — امضای PNG + طول ≥۱۰۰۰ بایت (کف اعتبارسنجی) */
function fakePng(): Uint8Array {
  const b = new Uint8Array(1200);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  return b;
}

function pngResponse(): Response {
  return new Response(fakePng() as unknown as BodyInit, { status: 200 });
}

function jsonOk(): Response {
  return new Response('{"ok":true}', { status: 200 });
}

beforeEach(() => {
  drainSendAudit();
});

afterEach(() => {
  globalThis.fetch = realFetch;
  drainSendAudit();
});

describe('sendBalePhotoLadder — دانلود-اول (ممیزی ۲۹ دسامبر: too-long → ۰)', () => {
  test('دانلود موفق → آپلود مستقیم multipart؛ هیچ تلاش URL در کار نیست؛ ممیزی ثبت می‌شود', async () => {
    const seenBodies: unknown[] = [];
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://img.example/')) return pngResponse();
      seenBodies.push(init?.body);
      return jsonOk(); // آپلود multipart موفق
    }) as unknown as typeof fetch;
    const r = await sendBalePhotoLadder('TOKEN', '123', 'https://img.example/p.jpg', 'خبر آزمایشی');
    expect(r.ok).toBe(true);
    expect(r.mode).toBe('upload');
    // فقط یک فراخوانی Bale: آپلود multipart — بدون تلاش URL (JSON)
    expect(seenBodies).toHaveLength(1);
    expect(seenBodies[0]).toBeInstanceOf(FormData);
    const entries = drainSendAudit();
    expect(entries).toHaveLength(1);
    expect(entries[0]!.m).toBe('sendPhoto');
    expect(entries[0]!.c).toBe('123');
    expect(entries[0]!.ok).toBe(true);
    expect(entries[0]!.x).toBe('خبر آزمایشی');
  });

  test('کپشن HTML در آپلود به ساده تبدیل و همان در ممیزی ثبت می‌شود', async () => {
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      const u = String(url);
      if (u.startsWith('https://img.example/')) return pngResponse();
      return jsonOk();
    }) as unknown as typeof fetch;
    const r = await sendBalePhotoLadder('TOKEN', '123', 'https://img.example/p.jpg', '<b>منبع</b>\n\nمتن خبر');
    expect(r.ok).toBe(true);
    const e = drainSendAudit()[0]!;
    expect(e.ok).toBe(true);
    expect(e.x).toBe('منبع متن خبر'); // تگ‌ها حذف + فاصله‌ها فشرده (نرمال‌سازی ممیزی)
  });

  test('دانلود ناموفق → پشتیبانِ URL (مسیر قدیم)؛ ارسال موفق با mode=url', async () => {
    const seenBodies: unknown[] = [];
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://img.example/')) return new Response('', { status: 403 });
      seenBodies.push(init?.body);
      return jsonOk(); // تلاش JSON با URL موفق
    }) as unknown as typeof fetch;
    const r = await sendBalePhotoLadder('TOKEN', '123', 'https://img.example/p.jpg', 'خبر');
    expect(r.ok).toBe(true);
    expect(r.mode).toBe('url');
    // تنها فراخوانی Bale = JSON (نه multipart)
    expect(seenBodies).toHaveLength(1);
    expect(typeof seenBodies[0]).toBe('string');
    const entries = drainSendAudit();
    expect(entries).toHaveLength(1);
    expect(entries[0]!.ok).toBe(true);
  });

  test('آپلود ۴xx قطعی → پلهٔ نهایی URL؛ خطای ترکیبی صادق و ممیزی هر دو تلاش', async () => {
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.startsWith('https://img.example/')) return pngResponse();
      if (init?.body instanceof FormData) {
        // آپلود با همان «خطای گمراه‌کننده» رد می‌شود
        return new Response('{"ok":false,"description":"Bad Request: message is too long"}', { status: 400 });
      }
      return jsonOk(); // URL بعدی موفق
    }) as unknown as typeof fetch;
    const r = await sendBalePhotoLadder('TOKEN', '123', 'https://img.example/p.jpg', 'خبر');
    expect(r.ok).toBe(true);
    expect(r.mode).toBe('url');
    const entries = drainSendAudit();
    expect(entries.some((e) => !e.ok && /too long/.test(String(e.e)))).toBe(true); // شکست آپلود
    expect(entries.some((e) => e.ok)).toBe(true); // موفقیت URL
  });

  test('شکست کامل (دانلود و URL هر دو ناموفق) → خطا؛ ممیزی صادق', async () => {
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      const u = String(url);
      if (u.startsWith('https://img.example/')) return new Response('', { status: 404 });
      return new Response('{"ok":false,"description":"Bad Request: chat not found"}', { status: 400 });
    }) as unknown as typeof fetch;
    const r = await sendBalePhotoLadder('TOKEN', '123', 'https://img.example/p.jpg', 'خبر');
    expect(r.ok).toBe(false);
    expect(String(r.error)).toContain('chat not found');
  });
});

describe('sendBalePhotoBytes — ثبت ممیزی multipart کارت‌ها (پوشش جدید)', () => {
  test('ارسال کارت موفق → رکورد ممیزی با کپشن ساده', async () => {
    globalThis.fetch = (async () => jsonOk()) as unknown as typeof fetch;
    const r = await sendBalePhotoBytes('TOKEN', '123', fakePng(), 'card.png', '<b>کپشن کارت</b>', 'image/png');
    expect(r.ok).toBe(true);
    const e = drainSendAudit()[0]!;
    expect(e.m).toBe('sendPhoto');
    expect(e.ok).toBe(true);
    expect(e.c).toBe('123');
    expect(e.x).toBe('کپشن کارت'); // HTML حذف در فرم multipart
  });

  test('کارت بدون کپشن → رکورد بی‌متن (تحویل ثبت می‌شود؛ متن ندارد)', async () => {
    globalThis.fetch = (async () => jsonOk()) as unknown as typeof fetch;
    const r = await sendBalePhotoBytes('TOKEN', '123', fakePng(), 'card.png', undefined, 'image/png');
    expect(r.ok).toBe(true);
    const e = drainSendAudit()[0]!;
    expect(e.m).toBe('sendPhoto');
    expect(e.ok).toBe(true);
    expect(e.x).toBeUndefined();
    expect(e.c).toBe('123');
  });
});
