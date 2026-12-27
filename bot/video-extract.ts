/**
 * 🎬 استخراج ویدیوی خودِ خبر — خواستهٔ کاربر ۲۸ دسامبر ۲۰۲۶:
 * «الان فقط عکسها و متن های خبری زیرشون داخل کانال بازنشر میشن، میخوام برای فیلم و
 *  کلیپهای خبری هم قابلیت بازنشر باشه از کانال ها یا سایتهای خبری»
 *
 * سه سرچشمهٔ ویدیو، عین همان اصل «عکسِ خودِ خبر» (۳ دسامبر ۲۰۲۶):
 *  ۱) کانال‌های تلگرام — پیش‌نمایش وب t.me/s/ برای ویدیوهای کوچک تگ <video src> با
 *     فایل مستقیم mp4 از CDN تلگرام (cdn4.telesco.pe) می‌گذارد (۲۷/۲۸ دسامبر با
 *     پست واقعی presstv آزموده شد: HTTP 200، video/mp4، پشتیبانی Range). ویدیوی
 *     بزرگ‌تر از سقف وب، تگ ویدیو ندارد («Media is too big») — فقط بندانگشتی
 *     (video_thumb) + مدت (message_video_duration) + لینک پست می‌ماند → مسیر
 *     «پوستر + تماشا» (پلهٔ جایگزین، هیچ ویدیویی بی‌نشر نمی‌ماند).
 *  ۲) فیدهای RSS — enclosure/media:content از نوع video/* (هم‌الگوی extractItemImage).
 *  ۳) صفحهٔ خبر سایت‌ها — og:video / تگ <video> مستقیم / امبد آپارات (اپارات API
 *     رسمی /etc/api/video/videohash/{hash} لینک مستقیم mp4 برای هر کیفیت می‌دهد —
 *     ۲۸ دسامبر با هش واقعی wzmk9vx آزموده شد: فهرست کیفیت‌ها + پوستر + مدت).
 *     یوتیوب/امبد‌های غیرقابل‌دریافت صادقانه فقط لینک‌دار می‌مانند (دانلود نمی‌شوند).
 *
 * همهٔ توابع استخراج «خالص» (ورودی HTML/متن، خروجی ساختار) و در
 * tests/dec28-video-republish.test.ts پوشش دارند؛ فقط resolveAparatVideo و
 * fetchArticleVideo شبکه می‌زنند (fetch ساختگی در آزمون‌ها تزریق می‌شود).
 */

// ── سقف‌ها — محافظه‌کارانه زیر سقف ۵۰MB آپلود multipart بات‌های سازگار با تلگرام؛
//    بله سقف منتشرشدهٔ صریح ندارد (docs.bale.ai) پس ۳۰MB پیش‌فرض + قابل تغییر با VIDEO_MAX_MB ──
export const VIDEO_MAX_MB_DEFAULT = 30;
/** سقف بایت ویدیوی بازنشرشونده — env VIDEO_MAX_MB (پیش‌فرض ۳۰ مگابایت). */
export function videoMaxBytes(): number {
  const mb = Math.max(1, Math.min(48, Number(process.env.VIDEO_MAX_MB || VIDEO_MAX_MB_DEFAULT) || VIDEO_MAX_MB_DEFAULT));
  return mb * 1024 * 1024;
}
/** سقف جست‌وجوی صفحهٔ خبر برای ویدیو در هر چرخه (سپر زمان اجرا؛ ۴=ثانیه‌ای در حدود). */
export const VIDEO_PROBE_MAX_PER_CYCLE = 4;

// ── ۱) فید RSS — enclosure / media:content ویدیویی (هم‌الگوی extractItemImage) ──

/** ویدیوی آیتم فید: enclosure با type video/* یا نشانی mp4/webm/m4v. */
export function extractItemVideo(block: string): string | undefined {
  const attr = (tagRe: RegExp): string | undefined => {
    const m = block.match(tagRe);
    return m?.[1]?.trim() || undefined;
  };
  const candidates: Array<string | undefined> = [
    attr(/<media:content[^>]*\burl="([^"]+)"[^>]*\btype="video\/[^"]*"/i),
    attr(/<media:content[^>]*\btype="video\/[^"]*"[^>]*\burl="([^"]+)"/i),
    attr(/<enclosure[^>]*\burl="([^"]+)"[^>]*\btype="video\/[^"]*"/i),
    attr(/<enclosure[^>]*\btype="video\/[^"]*"[^>]*\burl="([^"]+)"/i),
    attr(/<media:content[^>]*\burl="([^"]+)"[^>]*\bmedium="video"/i),
    attr(/<enclosure[^>]*\burl="([^"]+\.(?:mp4|webm|m4v|mov)[^"]*)"/i),
    attr(/<link[^>]*\brel="enclosure"[^>]*\btype="video\/[^"]*"[^>]*\bhref="([^"]+)"/i),
  ];
  for (let raw of candidates) {
    if (!raw) continue;
    raw = raw.replace(/&amp;/g, '&').trim();
    if (raw.startsWith('//')) raw = `https:${raw}`;
    if (!/^https?:\/\/.+/i.test(raw)) continue;
    return raw;
  }
  return undefined;
}

// ── ۲) کانال تلگرام — بلوک پستِ پیش‌نمایش وب (t.me/s/) ──

export interface TelegramVideoInfo {
  /** فایل مستقیم mp4 از CDN تلگرام — فقط برای ویدیوهای «کوچکِ» قابل پخش در وب */
  videoUrl?: string;
  /** بندانگشتی ویدیو (کلاس tgme_widget_message_video_thumb — background-image) */
  videoThumbUrl?: string;
  /** مدت پخش از کلاس message_video_duration («2:04») */
  videoDurationSec?: number;
  /** ویدیو برای پیش‌نمایش وب بزرگ است («Media is too big») — مسیر پوستر+تماشا */
  videoTooBig?: boolean;
}

/** «2:04» → ۱۲۴ ثانیه؛ «1:02:03» → ۳۷۲۳ ثانیه. خالص. */
export function parseVideoDurationText(s: string): number | undefined {
  const m = (s || '').trim().match(/^(\d+):([0-5]?\d)(?::([0-5]?\d))?$/);
  if (!m) return undefined;
  if (m[3] !== undefined) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** استخراج ویدیو از بلوک HTML پست تلگرام — خالص و تست‌پذیر. */
export function parseTelegramVideo(block: string): TelegramVideoInfo {
  const out: TelegramVideoInfo = {};
  const videoTag = block.match(/<video[^>]*\bsrc="([^"]+)"[^>]*class="[^"]*js-message_video[^"]*"/i)
    || block.match(/<video[^>]*\bclass="[^"]*js-message_video[^"]*"[^>]*\bsrc="([^"]+)"/i)
    || block.match(/<video[^>]*\bsrc="([^"]+\.mp4[^"]*)"/i);
  if (videoTag?.[1]) {
    const u = videoTag[1].replace(/&amp;/g, '&').trim();
    if (/^https?:\/\//i.test(u)) out.videoUrl = u;
  }
  const thumb = block.match(/tgme_widget_message_video_thumb[^>]*style="[^"]*background-image:\s*url\('?([^'")]+)'?\)/i);
  if (thumb?.[1]) {
    let u = thumb[1].replace(/&amp;/g, '&').trim();
    if (u.startsWith('//')) u = `https:${u}`;
    if (/^https?:\/\//i.test(u)) out.videoThumbUrl = u;
  }
  const dur = block.match(/class="[^"]*message_video_duration[^"]*"[^>]*>([^<]+)</i);
  if (dur?.[1]) out.videoDurationSec = parseVideoDurationText(dur[1]);
  // ویدیوی بزرگ: anchor پخش بدون تگ <video> و با نشان not_supported / «VIEW IN TELEGRAM»
  if (!out.videoUrl && /tgme_widget_message_video_player/.test(block)) out.videoTooBig = true;
  return out;
}

// ── ۳) صفحهٔ خبر سایت — og:video / <video> مستقیم / امبد آپارات ──

/** کلیدواژه‌های راهنمای ویدیو — گیت جست‌وجوی صفحهٔ خبر (سپر هزینهٔ fetch). */
export const VIDEO_HINT_RE = /ویدیو|ویدئو|کلیپ|فیلم|تماشای|تماشا|موزیک‌ویدیو|video|watch|clip|footage|live/i;

/** آیا ارزش دارد صفحهٔ خبر برای ویدیو جست‌وجو شود؟ — عکس ندارد و سرشت متن ویدیویی دارد. */
export function shouldProbeArticleForVideo(title: string, desc: string, hasImage: boolean): boolean {
  if (hasImage) return false; // عکس دارد — همان مسیر عکسِ خودِ خبر (۳ دسامبر) کافی است
  return VIDEO_HINT_RE.test(`${title} ${desc}`);
}

export interface ArticleVideoInfo {
  /** mp4 مستقیم از خود صفحه (og:video / تگ video) */
  directUrl?: string;
  /** هش ویدیوی آپارات (از iframe embed یا لینک aparat.com/v/{hash}) */
  aparatHash?: string;
  /** پوستر صفحهٔ خبر (og:image) — پلهٔ جایگزین ویدیو */
  posterUrl?: string;
}

/** استخراج ویدیو از HTML صفحهٔ خبر — خالص. */
export function extractArticleVideo(html: string): ArticleVideoInfo {
  const out: ArticleVideoInfo = {};
  const meta = (propRe: RegExp): string | undefined => {
    const m = html.match(propRe);
    return m?.[1]?.replace(/&amp;/g, '&').trim() || undefined;
  };
  // mp4 مستقیم — og:video (سه نگاشت رایج) سپس تگ video/source
  for (const re of [
    /<meta[^>]+property="og:video:secure_url"[^>]+content="([^"]+)"/i,
    /<meta[^>]+property="og:video:url"[^>]+content="([^"]+)"/i,
    /<meta[^>]+property="og:video"[^>]+content="([^"]+)"/i,
  ]) {
    const u = meta(re);
    if (u && /\.(mp4|webm|m4v)(\?|&|$)/i.test(u)) { out.directUrl = u; break; }
  }
  if (!out.directUrl) {
    const vtag = html.match(/<video[^>]*\bsrc="([^"]+\.(?:mp4|webm|m4v)[^"]*)"/i)
      || html.match(/<source[^>]*\bsrc="([^"]+\.(?:mp4|webm|m4v)[^"]*)"/i);
    if (vtag?.[1]) out.directUrl = vtag[1].replace(/&amp;/g, '&');
  }
  // امبد آپارات — رایج‌ترین روش ویدیوی سایت‌های خبری ایران
  const ap = html.match(/aparat\.com\/(?:embed|v)\/([A-Za-z0-9_-]{4,})/) || html.match(/aparat\.com\/video\/video\/embed\/videohash\/([A-Za-z0-9_-]{4,})/i);
  if (ap?.[1]) out.aparatHash = ap[1];
  // پوستر — og:image (هم‌الگوی استخراج عکس خبر)
  const og = meta(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
  if (og && /^https?:\/\//i.test(og)) out.posterUrl = og;
  return out;
}

// ── آپارات — API رسمی عمومی: /etc/api/video/videohash/{hash} ──
// پاسخ واقعی (۲۸ دسامبر، هش wzmk9vx): video.file_link_all = [{text:"با کیفیت 144p",
// size:"595 کیلوبایت", profile:"144p", urls:["https://….cdn.asset.aparat.com/…-144p.mp4?wmsAuthSign=…"]}, …]
// + video.big_poster (پوستر) + video.duration (ثانیه). لینک‌ها امضادار و موقتی‌اند —
// دانلود باید همان چرخه انجام شود؛ انقضا → پلهٔ پوستر+لینک.

/** «595 کیلوبایت» / «1.2 مگابایت» → بایت. خالص. */
export function parseAparatSize(s: string): number | undefined {
  const m = (s || '').replace(/[\u200f\u200e]/g, '').trim().match(/^([\d.,]+)\s*(مگابایت|گیگابایت|کیلوبایت|MB|GB|KB)/i);
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(n)) return undefined;
  const unit = m[2].toLowerCase();
  if (/کیلوبایت|^kb$/.test(unit)) return Math.round(n * 1024);
  if (/مگابایت|^mb$/.test(unit)) return Math.round(n * 1024 * 1024);
  if (/گیگابایت|^gb$/.test(unit)) return Math.round(n * 1024 * 1024 * 1024);
  return undefined;
}

export interface AparatProfile { profile: string; sizeBytes?: number; url: string }

/** انتخاب کیفیت آپارات زیر سقف — خالص. ترتیب ارجحیت: 720p→480p→360p→240p→144p،
 *  نخستین کیفیتِ برنده که حجمش زیر سقف است؛ بدون حجم، فقط اگر url مستقیم .mp4 باشد. */
export function pickAparatProfile(links: Array<{ profile?: string; size?: string; urls?: string[] }>, capBytes: number): AparatProfile | undefined {
  const pref = ['720p', '480p', '360p', '240p', '144p'];
  const parsed: Array<{ profile: string; sizeBytes?: number; url: string }> = [];
  for (const l of links) {
    const url = (l.urls || [])[0];
    if (!url || !/\.mp4(\?|&|$)/i.test(url)) continue;
    parsed.push({ profile: (l.profile || '').toLowerCase(), sizeBytes: parseAparatSize(l.size || ''), url });
  }
  for (const p of pref) {
    const hit = parsed.find((x) => x.profile === p && (x.sizeBytes === undefined || x.sizeBytes <= capBytes));
    if (hit) return hit;
  }
  return undefined;
}

/** فراخوانی API آپارات — fetch تزریقی برای آزمون. صادقانه: خطا → null (پلهٔ پوستر+لینک). */
export async function resolveAparatVideo(
  hash: string,
  capBytes = videoMaxBytes(),
  fetchFn: typeof fetch = fetch,
): Promise<{ url: string; profile: string; posterUrl?: string; durationSec?: number; sizeBytes?: number } | null> {
  try {
    const res = await fetchFn(`https://www.aparat.com/etc/api/video/videohash/${encodeURIComponent(hash)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', Accept: 'application/json' },
      signal: AbortSignal.timeout?.(20_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { video?: { file_link_all?: Array<{ profile?: string; size?: string; urls?: string[] }>; big_poster?: string; small_poster?: string; duration?: number | string } };
    const v = data.video;
    if (!v) return null;
    const pick = pickAparatProfile(v.file_link_all || [], capBytes);
    if (!pick) return null;
    const poster = v.big_poster || v.small_poster || undefined;
    const dur = Number(v.duration);
    return { url: pick.url, profile: pick.profile, posterUrl: poster && /^https?:\/\//i.test(poster) ? poster : undefined, durationSec: Number.isFinite(dur) && dur > 0 ? dur : undefined, sizeBytes: pick.sizeBytes };
  } catch {
    return null; // خطا/انقضا/جیوبلاک — مسیر پوستر+لینک بی‌صدا
  }
}

/** جست‌وجوی صفحهٔ خبر برای ویدیو — fetch تزریقی برای آزمون. خروجی: ویدیو یا فقط پوستر. */
export async function fetchArticleVideo(
  articleUrl: string,
  capBytes = videoMaxBytes(),
  fetchFn: typeof fetch = fetch,
): Promise<{ videoUrl?: string; posterUrl?: string; durationSec?: number } | null> {
  try {
    const res = await fetchFn(articleUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout?.(20_000),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    const info = extractArticleVideo(html.slice(0, 400_000));
    if (info.directUrl) return { videoUrl: info.directUrl, posterUrl: info.posterUrl };
    if (info.aparatHash) {
      const ap = await resolveAparatVideo(info.aparatHash, capBytes, fetchFn);
      if (ap) return { videoUrl: ap.url, posterUrl: ap.posterUrl || info.posterUrl, durationSec: ap.durationSec };
    }
    return info.posterUrl ? { posterUrl: info.posterUrl } : null;
  } catch {
    return null;
  }
}
