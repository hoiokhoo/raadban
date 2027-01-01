/**
 * ممیزی شبانهٔ ۱ ژانویهٔ ۲۰۲۷ (Job 587993) — ریشهٔ چهار شکست «HTTP 400: UNSUPPORTED_FILE».
 * یافتهٔ زنده: آیتم هواشناسی ۱۲:۲۵ + خبر ۱۳:۱۴ (هرکدام ×۲ مقصد) — بدون هیچ رکورد آپلود multipart،
 * یعنی دانلود/sniff از رانر شکست خورده و مسیر URL هم از سمت سرور بله رد شده → محتوا کامل می‌باخت.
 * ریشه: sniffِ svg/tiff/heif پشتیبانی نمی‌شد → «پاسخ تصویر نبود» → نردبان به مسیر URL می‌رفت.
 * اصلاحات این پرونده: شناسایی svg/tiff/heif در sniffImageMime + needsBaleTranscode (svg/tiff/bmp
 * هم به JPEG ترنسکد می‌شوند) + فیلد u (آدرس عکس) در send-audit برای تشخیص ریشه‌ایِ شبِ بعد.
 */
import { describe, expect, test, afterAll } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  sniffImageMime,
  needsBaleTranscode,
  recordSendAudit,
  appendSendAuditFile,
  fetchImageBytes,
  type SendAuditEntry,
} from '../bot/bot';

const enc = new TextEncoder();

/** svg با بدنهٔ >۱۰۰۰ بایت (کف «پاسخ خیلی کوچک بود» در fetchImageBytes) */
function svgBytes(withProlog: boolean, withBom = false): Uint8Array {
  const prolog = withProlog ? '<?xml version="1.0" encoding="UTF-8"?>\n' : '';
  const filler = '<!-- ' + 'ن'.repeat(1200) + ' -->';
  const doc = `${prolog}<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10">${filler}</svg>`;
  return enc.encode((withBom ? '\uFEFF  ' : '') + doc);
}

function tiffBytes(littleEndian: boolean): Uint8Array {
  const b = new Uint8Array(64);
  if (littleEndian) { b[0] = 0x49; b[1] = 0x49; b[2] = 0x2a; b[3] = 0x00; }
  else { b[0] = 0x4d; b[1] = 0x4d; b[2] = 0x00; b[3] = 0x2a; }
  return b;
}

function ftypBytes(brand: string): Uint8Array {
  const b = enc.encode('....ftyp' + brand + '....');
  b[0] = 0x00; b[1] = 0x00; b[2] = 0x00; b[3] = 0x18;
  return b;
}

// ────────────────────────────────────────────────────────────────────
// ۱) sniffImageMime — svg/tiff/heif شناسایی می‌شوند؛ HTML همچنان رد می‌شود
// ────────────────────────────────────────────────────────────────────
describe('ممیزی ۱ ژانویه — sniffImageMime: قالب‌های تازهٔ شناسایی‌شده', () => {
  test('svg ساده / با پیش‌روندهٔ xml / با BOM و فاصلهٔ آغازین', () => {
    expect(sniffImageMime(svgBytes(false))).toBe('image/svg+xml');
    expect(sniffImageMime(svgBytes(true))).toBe('image/svg+xml');
    expect(sniffImageMime(svgBytes(true, true))).toBe('image/svg+xml');
  });
  test('tiff کم‌_endian / پر_endian', () => {
    expect(sniffImageMime(tiffBytes(true))).toBe('image/tiff');
    expect(sniffImageMime(tiffBytes(false))).toBe('image/tiff');
  });
  test('heic/heif با امضای ftyp', () => {
    expect(sniffImageMime(ftypBytes('heic'))).toBe('image/heif');
    expect(sniffImageMime(ftypBytes('mif1'))).toBe('image/heif');
  });
  test('منفی‌ها دست‌نخورده — صفحهٔ HTML (حتی با svg درون‌خطی)، متن خام، بایت‌های بی‌معنا', () => {
    const html = enc.encode('<!DOCTYPE html><html><head><title>خطا</title></head><body><svg>؟</svg>' + 'x'.repeat(400) + '</body></html>');
    expect(sniffImageMime(html)).toBeNull();
    expect(sniffImageMime(enc.encode('سلام این یک متن خبری است'))).toBeNull();
    expect(sniffImageMime(new Uint8Array(64))).toBeNull();
  });
  test('مثبت‌های قدیمی دست‌نخورده — png/jpeg/gif/webp/bmp/avif', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
    const gif = enc.encode('GIF89a' + 'x'.repeat(8));
    const webp = enc.encode('RIFF....WEBPVP8 ....');
    const bmp = enc.encode('BM' + 'x'.repeat(10));
    const avif = enc.encode('....ftypavif....');
    expect(sniffImageMime(png)).toBe('image/png');
    expect(sniffImageMime(jpg)).toBe('image/jpeg');
    expect(sniffImageMime(gif)).toBe('image/gif');
    expect(sniffImageMime(webp)).toBe('image/webp');
    expect(sniffImageMime(bmp)).toBe('image/bmp');
    expect(sniffImageMime(avif)).toBe('image/avif');
  });
});

// ────────────────────────────────────────────────────────────────────
// ۲) needsBaleTranscode — فهرست قالب‌های ناپذیرفتِ بله (مقصد نهایی: JPEG)
// ────────────────────────────────────────────────────────────────────
describe('ممیزی ۱ ژانویه — needsBaleTranscode', () => {
  test('قالب‌های ناپذیرفت — همه به JPEG می‌روند', () => {
    for (const m of ['image/webp', 'image/avif', 'image/heif', 'image/heic', 'image/svg+xml', 'image/tiff', 'image/bmp']) {
      expect(needsBaleTranscode(m)).toBe(true);
    }
  });
  test('قالب‌های پذیرفت‌شده دست‌نخورده می‌مانند', () => {
    for (const m of ['image/png', 'image/jpeg', 'image/gif', 'image/x-unknown', '']) {
      expect(needsBaleTranscode(m)).toBe(false);
    }
  });
});

// ────────────────────────────────────────────────────────────────────
// ۳) fetchImageBytes — svg حالا دانلود می‌شود (قبلاً «پاسخ تصویر نبود»)
// ────────────────────────────────────────────────────────────────────
const origFetch = globalThis.fetch;
afterAll(() => { globalThis.fetch = origFetch; });

describe('ممیزی ۱ ژانویه — fetchImageBytes با svg', () => {
  test('svg ≥۱۰۰۰ بایت → ok=true با contentType=image/svg+xml', async () => {
    const svg = svgBytes(true);
    globalThis.fetch = (async () => new Response(svg as unknown as BodyInit, { status: 200, headers: { 'content-type': 'image/svg+xml' } })) as typeof fetch;
    const r = await fetchImageBytes('https://src.example.ir/chart.svg');
    expect(r.ok).toBe(true);
    expect(r.contentType).toBe('image/svg+xml');
    expect((r.bytes?.length ?? 0)).toBeGreaterThan(1000);
  });
  test('صفحهٔ HTML همچنان رد می‌شود — «تصویر نبود»', async () => {
    const html = enc.encode('<!DOCTYPE html><html><body>خطای ۴۰۳ — ' + 'e'.repeat(1200) + '</body></html>');
    globalThis.fetch = (async () => new Response(html as unknown as BodyInit, { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch;
    const r = await fetchImageBytes('https://src.example.ir/blocked');
    expect(r.ok).toBe(false);
    expect((r.error || '')).toContain('تصویر نبود');
  });
});

// ────────────────────────────────────────────────────────────────────
// ۴) فیلد u در send-audit — آدرس عکس برای تشخیص ریشه‌ایِ شکست‌های مسیر URL
// ────────────────────────────────────────────────────────────────────
describe('ممیزی ۱ ژانویه — recordSendAudit: فیلد u (آدرس عکس)', () => {
  test('sendPhoto مسیر URL: u ثبت می‌شود (سقف ۲۰۰ نویسه) — سناریوی شکست واقعی شب', () => {
    const buf: SendAuditEntry[] = [];
    const longUrl = 'https://irimo.example.ir/chaharmahal/' + 'a'.repeat(300) + '.svg';
    recordSendAudit('sendPhoto', { chat_id: '1663835599', photo: longUrl, caption: 'سازمان هواشناسی…' }, false, 'HTTP 400: Bad Request: UNSUPPORTED_FILE', 1798831800000, buf);
    expect(buf).toHaveLength(1);
    expect(buf[0].u).toBe(longUrl.slice(0, 200));
    expect(buf[0].x).toBe('سازمان هواشناسی…');
    expect(buf[0].e).toBe('HTTP 400: Bad Request: UNSUPPORTED_FILE');
    expect(buf[0].ok).toBe(false);
  });
  test('آپلود multipart (بدون photo) و متدهای متنی: بدون u', () => {
    const buf: SendAuditEntry[] = [];
    recordSendAudit('sendPhoto', { chat_id: '111', caption: 'کارت رندرشده' }, true, undefined, 1798831800000, buf);
    recordSendAudit('sendMessage', { chat_id: '111', text: 'سلام' }, true, undefined, 1798831800001, buf);
    expect(buf).toHaveLength(2);
    expect(buf.every((e) => e.u === undefined)).toBe(true);
  });
  test('appendSendAuditFile — u در JSONL می‌ماند (ممیزی شبِ بعد URL را می‌بیند)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'raadban-audit-u-'));
    try {
      const st = join(dir, 'state.json');
      const buf: SendAuditEntry[] = [{ t: 1798831800000, m: 'sendPhoto', c: '6182009632', ok: false, x: 'رسانه‌های منطقه‌ای…', e: 'HTTP 400: Bad Request: UNSUPPORTED_FILE', u: 'https://src.example.ir/w.png' }];
      expect(appendSendAuditFile(st, 1798831800000, buf)).toBe(1);
      const line = readFileSync(join(dir, 'send-audit.jsonl'), 'utf8').trim();
      const parsed = JSON.parse(line) as SendAuditEntry;
      expect(parsed.u).toBe('https://src.example.ir/w.png');
      expect(parsed.e).toBe('HTTP 400: Bad Request: UNSUPPORTED_FILE');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
