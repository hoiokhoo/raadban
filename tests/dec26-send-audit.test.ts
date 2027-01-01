/**
 * ممیزی ارسال‌ها — bot/send-audit.jsonl (خواستهٔ ۲۶ دسامبر ۲۰۲۶):
 * «فردا تمامی خروجی‌های ارسالی ربات به بله رو خودت هم بگیر و ایرادات از قبیل تکراری،
 * ترجمه نامفهوم، خبر اشتباه و ... رو بررسی کن» — ستون فقراتش: ثبت هر فراخوانی send*
 * در فایل JSONL کنار state (شاخهٔ bot-state). همهٔ تست‌ها خالص‌اند — بدون شبکه.
 */
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  recordSendAudit, drainSendAudit, pruneSendAuditLines,
  sendAuditPathFor, appendSendAuditFile, type SendAuditEntry,
} from '../bot/bot';

describe('recordSendAudit — ثبت فراخوانی‌های send*', () => {
  test('متدهای غیر send (getMe/getUpdates) ثبت نمی‌شوند', () => {
    const buf: SendAuditEntry[] = [];
    recordSendAudit('getMe', { chat_id: '1' }, true, undefined, 1000, buf);
    recordSendAudit('getUpdates', undefined, true, undefined, 1000, buf);
    expect(buf).toEqual([]);
  });

  test('sendMessage: متن + مقصد + نتیجه؛ متن فشرده و سقف ۴۸۰ نویسه', () => {
    const buf: SendAuditEntry[] = [];
    const long = 'ا'.repeat(600);
    recordSendAudit('sendMessage', { chat_id: '@ch', text: `  خبرِ\n\nتازه  ` + long }, true, undefined, 1703_000_000_000, buf);
    expect(buf).toHaveLength(1);
    const e = buf[0]!;
    expect(e.m).toBe('sendMessage');
    expect(e.c).toBe('@ch');
    expect(e.ok).toBe(true);
    expect(e.x!.length).toBe(480);
    expect(e.x!.startsWith('خبرِ تازه')).toBe(true); // \s+ → فاصلهٔ تکی
    expect(e.t).toBe(1703_000_000_000);
  });

  test('۲ ژانویه — برشِ ۴۸۰ نیمِ ایموجی را در لاگ نمی‌گذارد (جایگزین یتیم حذف می‌شود)', () => {
    const buf: SendAuditEntry[] = [];
    // ۴۷۹ نویسهٔ فارسی + «🌇» (۲ واحد) → برش روی نیمِ نخست 🌇 می‌افتاد؛ اکنونش یتیم حذف می‌شود
    const text = 'ا'.repeat(479) + '🌇';
    recordSendAudit('sendPhoto', { chat_id: '@ch', caption: text }, true, undefined, 1000, buf);
    const e = buf[0]!;
    expect(e.x!.length).toBe(479);
    // خطِ JSONL قابلِ کدگذاری است — هیچ جایگزین یتیمی نمی‌ماند
    expect(typeof JSON.stringify(e.x!)).toBe('string');
    expect(/[\ud800-\udbff]$/.test(e.x!)).toBe(false);
    expect(/[^\u0000-\uffff]/.test(e.x!)).toBe(false); // نیم‌باقی‌ماندهٔ ایموجی نیست
    // متن کوتاه بدون ایموجی: بدون تغییر
    recordSendAudit('sendPhoto', { chat_id: '@ch', caption: 'سلام کامل' }, true, undefined, 1000, buf);
    expect(buf[1]!.x).toBe('سلام کامل');
  });

  test('sendPhoto: کپشن از payload.caption؛ شکست با پیام خطای کوتاه', () => {
    const buf: SendAuditEntry[] = [];
    recordSendAudit('sendPhoto', { chat_id: 123, caption: 'تصویر مجلس' }, false, 'HTTP 429: Too Many Requests — لرزش شبکه', 1000, buf);
    const e = buf[0]!;
    expect(e.c).toBe('123');
    expect(e.ok).toBe(false);
    expect(e.x).toBe('تصویر مجلس');
    expect(e.e!.length).toBeLessThanOrEqual(120);
    expect(e.e).toContain('HTTP 429');
  });

  test('فراخوانی بی‌متن و بی‌مقصد نادیده؛ فراخوانیِ فقط‌مقصد (عکس بدون کپشن) ثبت می‌شود', () => {
    const buf: SendAuditEntry[] = [];
    recordSendAudit('sendChatAction', { action: 'typing' }, true, undefined, 1, buf); // نه مقصد نه متن
    recordSendAudit('sendPhoto', { chat_id: '@ch' }, true, undefined, 1, buf); // نه متن نه کپشن؛ فقط مقصد
    expect(buf).toHaveLength(1); // دومی ثبت می‌شود (مقصد دارد)؛ اولی نه
  });

  test('drain: بافر خالی می‌شود و برگشتِ دوباره خالی است', () => {
    const buf: SendAuditEntry[] = [];
    recordSendAudit('sendMessage', { chat_id: '1', text: 'x' }, true, undefined, 5, buf);
    expect(drainSendAudit(buf)).toHaveLength(1);
    expect(drainSendAudit(buf)).toHaveLength(0);
  });
});

describe('pruneSendAuditLines — هرس پنجره/سقف', () => {
  const NOW = 1_700_000_000_000;
  test('خط کهنه‌تر از پنجرهٔ ۳۰ ساعته حذف؛ خط خراب و تهی نیز', () => {
    const old = JSON.stringify({ t: NOW - 31 * 3600_000, m: 'sendMessage', c: '1', ok: true, x: 'کهنه' });
    const fresh = JSON.stringify({ t: NOW - 1000, m: 'sendMessage', c: '1', ok: true, x: 'تازه' });
    const out = pruneSendAuditLines(['', 'not json', old, fresh], NOW);
    expect(out).toEqual([fresh]);
  });

  test('سقف خط: آخرین‌های فایل (جدیدترین‌ها — ترتیب واقعی اپند) می‌مانند', () => {
    // ترتیب فایل واقعی: قدیم → جدید (اپندِ زمانی)
    const lines = Array.from({ length: 10 }, (_, i) => JSON.stringify({ t: NOW - (9 - i) * 1000, m: 'sendMessage', c: '1', ok: true, x: `x${i}` }));
    const out = pruneSendAuditLines(lines, NOW, 30 * 3600_000, 4);
    expect(out).toHaveLength(4);
    expect(out[0]).toContain('x6'); // چهار تازه‌ترین: x6..x9
    expect(out[3]).toContain('x9');
  });
});

describe('appendSendAuditFile — نوشتن اتمیک کنار state', () => {
  test('پرساختِ فایل: هرس + افزودن + پشت‌سرهمِ تکراری نمی‌نشیند', () => {
    const dir = mkdtempSync(join(tmpdir(), 'audit-'));
    try {
      const statePath = join(dir, 'state.json');
      const auditPath = join(dir, 'send-audit.jsonl');
      const NOW = 1_700_000_000_000;
      writeFileSync(auditPath, JSON.stringify({ t: NOW - 3600_000, m: 'sendMessage', c: 'old', ok: true, x: 'پیشین' }) + '\n');
      const wrote = appendSendAuditFile(statePath, NOW, [
        { t: NOW, m: 'sendMessage', c: '@ch', ok: true, x: 'خبر تازه' },
        { t: NOW, m: 'sendMessage', c: '@ch', ok: true, x: 'خبر تازه' }, // بازنویسی همان پیام
      ]);
      expect(wrote).toBe(2);
      const lines = readFileSync(auditPath, 'utf8').split('\n').filter(Boolean);
      expect(lines).toHaveLength(2); // پیشین + یکی از تازه‌ها (تکرارِ عینِ همان خط نمی‌نشیند)
      expect(lines[0]).toContain('پیشین');
      expect(lines[1]).toContain('خبر تازه');
      expect(sendAuditPathFor(statePath)).toBe(auditPath);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('نبودِ فایل پیشین — از صفر ساخته می‌شود؛ شکست هرگز استثنا نمی‌اندازد', () => {
    const dir = mkdtempSync(join(tmpdir(), 'audit-'));
    try {
      const statePath = join(dir, 'state.json');
      const n = appendSendAuditFile(statePath, 1000, [{ t: 1000, m: 'sendPhoto', c: '@ch', ok: true, x: 'کپشن' }]);
      expect(n).toBe(1);
      expect(readFileSync(join(dir, 'send-audit.jsonl'), 'utf8')).toContain('کپشن');
      // مسیر غیرواقعی — بهترین‌تلاش: صفر برگردد، نه استثنا
      expect(appendSendAuditFile('/no-such-dir-xyz/state.json', 1000, [{ t: 1, m: 'sendMessage', c: '1', ok: true, x: 'y' }])).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
