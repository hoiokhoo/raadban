/**
 * آینهٔ ایتا — رابط برنامه‌نویسی ایتایار (eitaayar.ir)
 * خواستهٔ کاربر ۱۶ دسامبر ۲۰۲۶: «میخوام همزمان کل اخبار و... ای که به بله ارسال میشه
 * به ایتا هم ارسال بشه» — هر محتوایی که به بله تحویل می‌شود، همان لحظه به ایتا هم
 * می‌رود (پیام متنی / فایل تصویری با کپشن).
 *
 * مستند رسمی (PDF «API_eitaayar.ir» — پنل ایتایار):
 *  • آدرس: https://eitaayar.ir/api/{TOKEN}/{METHOD} — متدها به بزرگی/کوچکی حساس نیستند.
 *  • متدها: getMe | sendMessage | sendFile (sendDocument) — هیچ متد فهرست‌چت‌ها ندارد؛
 *    مقصد باید از پنل ایتایار (بخش «کانال‌ها») برداشته و در EITAA_CHAT_ID گذاشته شود.
 *  • sendMessage: chat_id (اجباری؛ شناسه عددی یا username کانال بدون @) + text (اجباری).
 *  • sendFile: file (اجباری، multipart) + caption (به‌جای text) + chat_id.
 *  • پاسخ: {"ok":true,"result":{...}}؛ خطا: {"ok":false,"description":"..."}.
 *
 * اصول آینه (هیچ‌وقت جریان بله را نشکند):
 *  • هر فراخوان آینه try/catch کامل دارد — خطای ایتا فقط لاگ می‌شود.
 *  • DRY_RUN: آینه هم مثل خود ربات خاموش است (پیش‌نمایش چیزی نمی‌فرستد).
 *  • خاموشیِ تنظیم: بدون توکن/مقصد فقط یک هشدار در هر اجرا (نه هر پیام).
 *  • خاموشیِ شکست: N شکست پیاپی (شبکه/توکن/مقصد خراب) → قطع تا پایان همان اجرا
 *    با یک ::error:: — لاگ هر ۱۰ دقیقه با اسپم خطا پر نمی‌شود.
 *  • متن بله HTML است؛ ایتا parse_mode ندارد → متن ساده (تگ‌ها حذف، موجودیت‌ها باز).
 *  • قيود ارسالی: متن ≤۳۰۰۰ نویسه/پیام (چانک مثل بله)، کپشن ≤۱۰۰۰ نویسه.
 *  • ترتیب حفظ می‌شود: آینه پس از موفقیتِ دست‌کم یک مقصد بله، همان محتوا را می‌فرستد.
 */

/** پایهٔ API ایتایار — توکن داخل مسیر می‌نشیند (مستند رسمی). */
export const EITAA_API_BASE = 'https://eitaayar.ir/api';

/** سقف نویسهٔ هر پیام متنی ایتا — محافظه‌کارانه زیر سقف‌های رایج پیام‌رسان‌ها. */
export const EITAA_TEXT_LIMIT = 3000;
/** سقف کپشن فایل — کوتاه‌تر از متن (پنل ایتایار سقف مشخصی مستند نکرده). */
export const EITAA_CAPTION_LIMIT = 1000;
/** شکست پیاپی تا قطع آینهٔ همین اجرا (لاگ یک‌بار، نه اسپم ۱۴۴ چرخه/روز). */
export const EITAA_FAIL_BREAKER = 8;
/** زمان‌سنجی هر فراخوانی API ایتا — پیام کوتاه؛ آپلود فایل سهم جداگانه. */
const EITAA_CALL_TIMEOUT_MS = 20_000;
const EITAA_UPLOAD_TIMEOUT_MS = 90_000;

export interface EitaaSendResult { ok: boolean; error?: string; messageId?: number }
export interface EitaaMirrorStats { sent: number; failed: number; offByFails: boolean }

// ── پیکربندی (env > فایل پیکربندی عمومی برای مقصد) ──────────────────────────

/** توکن ایتایار — فقط از سکرت Actions (EITAA_TOKEN)؛ هرگز در فایل عمومی ریپو نمی‌نشیند. */
export function eitaaToken(): string {
  return (process.env.EITAA_TOKEN || '').trim();
}

/** مقصدهای ایتا: EITAA_CHAT_IDS (چندتایی، جداشده با ویرگول/فاصله) یا EITAA_CHAT_ID. */
export function eitaaChatIds(configFile?: string): string[] {
  const raw = (process.env.EITAA_CHAT_IDS || process.env.EITAA_CHAT_ID || '').trim();
  if (raw) return raw.split(/[,\s]+/).map((s) => s.trim().replace(/^@/, '')).filter(Boolean);
  // مقصد در فایل پیکربندی ریپو (عمومی — شناسهٔ کانال عمومی راز نیست) — bot/bot-config.json
  try {
    const fs = require('node:fs');
    const path = configFile || process.env.BOT_CONFIG_FILE || 'bot/bot-config.json';
    const cfg = JSON.parse(fs.readFileSync(path, 'utf8') as string) as { eitaaChatId?: string | string[] };
    const v = cfg?.eitaaChatId;
    const list = Array.isArray(v) ? v : (typeof v === 'string' ? v.split(/[,\s]+/) : []);
    return list.map((s) => String(s).trim().replace(/^@/, '')).filter(Boolean);
  } catch { /* فایل نیست/خراب است — مقصدی نیست */ }
  return [];
}

/** آینه مسلح است؟ (توکن + دست‌کم یک مقصد) — برای هشدار راه‌اندازی یک‌بار در هر اجرا. */
export function isEitaaMirrorArmed(): boolean {
  return eitaaToken().length > 0 && eitaaChatIds().length > 0;
}

// ── متن ساده (ایتا parse_mode ندارد — تگ‌های HTML بله حذف می‌شوند) ───────────

const HTML_ENTITIES: Record<string, string> = {
  '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'",
  '&nbsp;': ' ', '&amp;': '&', '&lrm;': '', '&rlm;': '', '&zwnj;': '‌',
};

/** متن HTML بله → متن سادهٔ ایتا: تگ‌ها حذف، موجودیت‌ها باز، خطوط خالی فشرده. */
export function stripHtmlToPlain(html: string): string {
  const noTags = (html || '').replace(/<[^>]+>/g, '');
  const unescaped = noTags.replace(/&(lt|gt|quot|apos|nbsp|amp|lrm|rlm|zwnj|#39);/g,
    (m) => HTML_ENTITIES[m] ?? m);
  return unescaped.replace(/\n{3,}/g, '\n\n').trim();
}

/** شکستن متن بلند برای ایتا — روی مرز خط (نه وسط واژه)؛ خط یگانهٔ بلند از سقف سخت می‌شکند. */
export function splitEitaaText(text: string, limit = EITAA_TEXT_LIMIT): string[] {
  const lines = (text || '').split('\n');
  const out: string[] = [];
  let buf = '';
  for (const ln of lines) {
    // خطِ یگانهٔ بلندتر از سقف — شکستن سخت کاراکتری
    let line = ln;
    while (line.length > limit) {
      if (buf) { out.push(buf); buf = ''; }
      out.push(line.slice(0, limit));
      line = line.slice(limit);
    }
    if ((buf + '\n' + line).trim().length > limit && buf) { out.push(buf); buf = ''; }
    buf = buf ? `${buf}\n${line}` : line;
  }
  if (buf.trim()) out.push(buf);
  return out.filter((c) => c.trim().length > 0);
}

// ── فراخوان خام API (هرگز نمی‌اندازد؛ خطا در نتیجه) ─────────────────────────

async function eitaaFetch(url: string, init: RequestInit, timeoutMs: number): Promise<EitaaSendResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text().catch(() => '');
    let data: { ok?: boolean; description?: string; result?: { message_id?: number } } = {};
    try { data = JSON.parse(text) as typeof data; } catch { /* پاسخ غیرJSON */ }
    if (res.ok && data.ok === true) {
      return { ok: true, messageId: data.result?.message_id };
    }
    return { ok: false, error: `HTTP ${res.status} — ${data.description || text.slice(0, 160) || 'پاسخ نامعتبر'}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: (e as { name?: string })?.name === 'AbortError' ? `زمان‌سنجی ${timeoutMs / 1000}s` : msg };
  } finally {
    clearTimeout(timer);
  }
}

/** getMe — آزمون سلامت توکن/خدمت (کشف چت‌ها و عیب‌یابی). */
export async function eitaaGetMe(token = eitaaToken()): Promise<EitaaSendResult & { result?: Record<string, unknown> }> {
  const r = await eitaaFetch(`${EITAA_API_BASE}/${token}/getMe`, { method: 'GET' }, EITAA_CALL_TIMEOUT_MS);
  return r;
}

/** sendMessage خام — یک chat_id، یک متن (شکستن با splitEitaa بیرون انجام می‌شود). */
export async function eitaaSendMessageRaw(token: string, chatId: string, text: string, title?: string): Promise<EitaaSendResult> {
  const body = new URLSearchParams({ chat_id: chatId, text });
  if (title) body.set('title', title);
  return eitaaFetch(`${EITAA_API_BASE}/${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(),
  }, EITAA_CALL_TIMEOUT_MS);
}

/** sendFile خام — آپلود multipart (فایل + کپشن؛ مستند: gif→mp4 و webp→png تبدیل می‌شود). */
export async function eitaaSendFileRaw(token: string, chatId: string, bytes: Uint8Array, filename: string, caption?: string, mime = 'image/png'): Promise<EitaaSendResult> {
  const form = new FormData();
  form.append('chat_id', chatId);
  if (caption) form.append('caption', caption);
  form.append('file', new Blob([bytes as BlobPart], { type: mime }), filename);
  return eitaaFetch(`${EITAA_API_BASE}/${token}/sendFile`, { method: 'POST', body: form }, EITAA_UPLOAD_TIMEOUT_MS);
}

// ── آینه‌های سطح محتوا — هرگز خطا نمی‌دهند، هرگز بله را متوقف نمی‌کنند ────────

let notConfiguredWarns = 0;
let consecutiveFails = 0;
let offByFails = false;
let stats: EitaaMirrorStats = { sent: 0, failed: 0, offByFails: false };

/** بازنشانی حالت ماژول برای آزمون‌ها. */
export function resetEitaaMirrorForTest(): void {
  notConfiguredWarns = 0; consecutiveFails = 0; offByFails = false;
  stats = { sent: 0, failed: 0, offByFails: false };
}

function precheck(): { token: string; chats: string[] } | null {
  if (process.env.DRY_RUN === '1') return null; // پیش‌نمایش — هیچ چیزی از ایتا نمی‌رود
  const token = eitaaToken();
  const chats = eitaaChatIds();
  if (!token || chats.length === 0) {
    if (notConfiguredWarns < 1) {
      notConfiguredWarns = 1;
      console.warn('⚠️ آینهٔ ایتا غیرفعال — EITAA_TOKEN یا EITAA_CHAT_ID تنظیم نیست (سکرت‌های Actions)؛ محتوا فقط به بله می‌رود. مقصد از پنل ایتایار → «کانال‌ها» برداشته و در سکرت EITAA_CHAT_ID گذاشته شود.');
    }
    return null;
  }
  if (offByFails) return null;
  return { token, chats };
}

async function dispatch(fn: () => Promise<EitaaSendResult>): Promise<boolean> {
  const r = await fn().catch((e: unknown) => ({ ok: false, error: e instanceof Error ? e.message : String(e) }) as EitaaSendResult);
  if (r.ok) { consecutiveFails = 0; stats.sent++; return true; }
  stats.failed++; consecutiveFails++;
  if (consecutiveFails >= EITAA_FAIL_BREAKER) {
    offByFails = true; stats.offByFails = true;
    console.error(`::error::آینهٔ ایتا پس از ${EITAA_FAIL_BREAKER} شکست پیاپی تا پایان همین اجرا خاموش شد — آخرین خطا: ${r.error}. توکن/مقصد (EITAA_CHAT_ID) را از پنل ایتایار بررسی کنید.`);
  } else {
    console.warn(`⚠️ آینهٔ ایتا: ${r.error}`);
  }
  return false;
}

/** آمار آینهٔ این اجرا — برای لاگ پایان چرخه. */
export function eitaaMirrorStats(): EitaaMirrorStats {
  return { ...stats };
}

/** آینهٔ پیام متنی — متن HTML بله → متن سادهٔ ایتا (چانک ≤۳۰۰۰). */
export async function mirrorEitaaText(html: string): Promise<boolean> {
  const cfg = precheck();
  const plain = stripHtmlToPlain(html);
  if (!cfg || !plain) return false;
  const chunks = splitEitaaText(plain);
  let anyOk = false;
  for (const chat of cfg.chats) {
    for (const ch of chunks) {
      const ok = await dispatch(() => eitaaSendMessageRaw(cfg.token, chat, ch));
      anyOk = anyOk || ok;
    }
  }
  return anyOk;
}

/** آینهٔ فایل (PNG/GIF/…) — کپشن HTML → متن ساده ≤۱۰۰۰. */
export async function mirrorEitaaFile(bytes: Uint8Array, filename: string, captionHtml?: string, mime = 'image/png'): Promise<boolean> {
  const cfg = precheck();
  if (!cfg || !bytes?.length) return false;
  const caption = captionHtml ? stripHtmlToPlain(captionHtml).slice(0, EITAA_CAPTION_LIMIT) : undefined;
  let anyOk = false;
  for (const chat of cfg.chats) {
    const ok = await dispatch(() => eitaaSendFileRaw(cfg.token, chat, bytes, filename, caption, mime));
    anyOk = anyOk || ok;
  }
  return anyOk;
}

/** آینهٔ عکس با آدرس (sendBalePhotoLadder مسیر URL) — دانش سپس آپلود به ایتا؛
 *  شکست دانلود → دست‌کم کپشن به‌صورت متن می‌رود (محتوا بی‌صدا گم نمی‌شود). */
export async function mirrorEitaaPhotoUrl(imageUrl: string, captionHtml?: string): Promise<boolean> {
  const cfg = precheck();
  if (!cfg || !imageUrl) return false;
  const caption = captionHtml ? stripHtmlToPlain(captionHtml) : '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EITAA_CALL_TIMEOUT_MS);
  let bytes: Uint8Array | null = null;
  let mime = 'image/jpeg';
  try {
    const res = await fetch(imageUrl, { signal: controller.signal });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length > 0) { bytes = buf; mime = res.headers.get('content-type')?.split(';')[0] || mime; }
      else bytes = null;
    }
  } catch { bytes = null; } finally { clearTimeout(timer); }
  if (!bytes) {
    if (caption) {
      console.warn(`⚠️ آینهٔ ایتا: دانلود عکس ناموفق (${imageUrl.slice(0, 80)}) — کپشن به‌صورت متن می‌رود`);
      return mirrorEitaaText(caption);
    }
    console.warn(`⚠️ آینهٔ ایتا: دانلود عکس ناموفق (${imageUrl.slice(0, 80)}) — این مورد در ایتا رفت نشد`);
    return false;
  }
  const ext = mime.includes('gif') ? 'gif' : mime.includes('webp') ? 'webp' : mime.includes('png') ? 'png' : 'jpg';
  return mirrorEitaaFile(bytes, `raadban-mirror.${ext}`, caption ? caption.slice(0, EITAA_CAPTION_LIMIT) : undefined, mime);
}
