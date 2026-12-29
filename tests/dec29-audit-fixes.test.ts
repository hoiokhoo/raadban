/**
 * ممیزی ۲۸-۲۹ دسامبر ۲۰۲۶ — اصلاحات ریشه‌ای ممیزی شب ۲۸ دسامبر:
 * ریشه: اصلاحات ممیزی ۲۷ دسامبر (نردبان کپشن ۶۴۰/۳۲۰/۱۲۰/بی‌کپشن + ترنسکد webp→JPEG)
 * هرگز به main نرسیده بود و باتِ دیپلوی‌شده بدون آن اجرا می‌شد — نتیجه در ۲۴ ساعت:
 * ۱۰۵ شکست «message is too long» در sendPhoto + ۲× UNSUPPORTED_FILE.
 * تست‌ها: پله‌های کوتاه‌شوندهٔ کپشن (خالص) + نردبان روی sendBalePhoto با fetch استاب.
 * همهٔ تست‌ها خالص‌اند — بدون شبکه.
 */
import { describe, expect, test } from 'bun:test';
import { shortenCaptionSteps, sendBalePhoto } from '../bot/bot';

const TOO_LONG = '{"ok":false,"error_code":400,"description":"Bad Request: message is too long"}';
const OK_JSON = '{"ok":true,"result":{"message_id":1}}';

// ── ۱) پله‌های کوتاه‌شوندهٔ کپشن ──
describe('shortenCaptionSteps — پلهٔ «message is too long» (ممیزی ۲۸ دسامبر)', () => {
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

  test('کپشن میان‌قد (۱۲۱-۶۴۰): پلهٔ ۱۲۰ هم ساخته می‌شود (continue به‌جای break — شواهد شب ۲۸)', () => {
    const mid = Array.from({ length: 6 }, (_, i) => `جملهٔ شمارهٔ ${i} دربارهٔ رویداد امروز است.`).join(' ');
    expect(mid.length).toBeGreaterThan(120);
    expect(mid.length).toBeLessThanOrEqual(320);
    const steps = shortenCaptionSteps(mid);
    expect(steps.length).toBe(2); // ۱۲۰ + بی‌کپشن (پلهٔ ۶۴۰ و ۳۲۰ رد شدند)
    expect(steps[0]!.length).toBeLessThanOrEqual(126);
    expect(steps[0]!.length).toBeGreaterThan(50);
    expect(steps[1]).toBe('');
  });

  test('کپشن کوتاه: هیچ پله‌ای جز بی‌کپشن', () => {
    expect(shortenCaptionSteps('خبر کوتاه است.')).toEqual(['']);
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

// ── ۲) نردبان روی sendBalePhoto با fetch استاب ──
describe('sendBalePhoto — نردبان کپشن روی «message is too long» (ممیزی ۲۸ دسامبر)', () => {
  test('too-long → پلهٔ کوتاه‌تر ارسال می‌شود و موفق', async () => {
    const orig = globalThis.fetch;
    let n = 0;
    globalThis.fetch = (async () => {
      n++;
      return new Response(n === 1 ? TOO_LONG : OK_JSON, { status: n === 1 ? 400 : 200 });
    }) as unknown as typeof fetch;
    try {
      const r = await sendBalePhoto('T', 'C', 'https://x/i.jpg', 'کپشن بلند خبری. '.repeat(70));
      expect(r.ok).toBe(true);
      expect(n).toBe(2); // تلاش کامل + پلهٔ ۶۴۰
    } finally {
      globalThis.fetch = orig;
    }
  });

  test('تا پلهٔ بی‌کپشن پیش می‌رود اگر همهٔ پله‌های متنی too-long بدهند', async () => {
    const orig = globalThis.fetch;
    const caps: string[] = [];
    globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { caption?: string };
      const hasCap = Boolean(body.caption);
      caps.push(body.caption ?? '(بدون کپشن)');
      return new Response(hasCap ? TOO_LONG : OK_JSON, { status: hasCap ? 400 : 200 });
    }) as unknown as typeof fetch;
    try {
      const r = await sendBalePhoto('T', 'C', 'https://x/i.jpg', 'متن خبری بلند. '.repeat(90));
      expect(r.ok).toBe(true);
      expect(caps.length).toBe(5); // ۱ اصلی + ۶۴۰/۳۲۰/۱۲۰/بی‌کپشن
      expect(caps[4]).toBe('(بدون کپشن)');
    } finally {
      globalThis.fetch = orig;
    }
  });

  test('خطای غیر too-long بدون پله عیناً برمی‌گردد (رفتار قبل حفظ)', async () => {
    const orig = globalThis.fetch;
    let n = 0;
    globalThis.fetch = (async () => {
      n++;
      return new Response('{"ok":false,"error_code":400,"description":"Bad Request: chat not found"}', { status: 400 });
    }) as unknown as typeof fetch;
    try {
      const r = await sendBalePhoto('T', 'C', 'https://x/i.jpg', 'متن بلند '.repeat(80));
      expect(r.ok).toBe(false);
      expect(String(r.error)).toContain('chat not found');
      expect(n).toBe(1); // پله‌ای در کار نبود
    } finally {
      globalThis.fetch = orig;
    }
  });

  test('کپشن خالی: نردبان too-long اصلاً فعال نمی‌شود', async () => {
    const orig = globalThis.fetch;
    let n = 0;
    globalThis.fetch = (async () => {
      n++;
      return new Response(TOO_LONG, { status: 400 });
    }) as unknown as typeof fetch;
    try {
      const r = await sendBalePhoto('T', 'C', 'https://x/i.jpg', '');
      expect(r.ok).toBe(false);
      expect(n).toBe(1); // فقط تلاش اول — پلهٔ کپشن اصلاً فعال نمی‌شود
    } finally {
      globalThis.fetch = orig;
    }
  });
});
