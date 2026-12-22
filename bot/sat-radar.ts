/**
 * رادار ماهواره‌ای بارش ایران — NASA GIBS / GPM IMERG — خواستهٔ کاربر ۲۳ دسامبر ۲۰۲۶:
 * «رادار چیزی نشون نمیده، خودت ببین و شکلش رو برطرف کن به هر شکل ممکن».
 *
 * ریشهٔ درد (۲۰ دسامبر + تکرار امشب): Open-Meteo در IP مشترک رانر در میانهٔ روز UTC
 * سهمیه‌اش تمام می‌شود (۴۲۹ — «Daily API request limit exceeded») و گیف پیش‌بینی ۲۴ساعته
 * می‌افتد؛ پشتیبان RainViewer روی خاک ایران پوشش راداری تقریباً هیچ دارد → نقشهٔ خالی
 * می‌رود و کاربر «رادار هیچی نمایش نمی‌دهد» می‌بیند. این ماژول پشتیبانِ دوم را می‌سازد:
 *
 *  • داده: کاشی‌های IMERG_Precipitation_Rate_30min از GIBS (WMTS عمومی بدون کلید و
 *    بدون سهمیهٔ روزانه) — بارشِ «مشاهده‌شدهٔ» ماهواره‌ای GPM با پوششِ کامل خاک ایران.
 *  • تأخیر داده ~۳ تا ۶ ساعت است (ورود IMERG به GIBS) — یعنی گیف «ساعات اخیر» را
 *    نشان می‌دهد نه «همین دقیقه»؛ برچسب هر فریم ساعتِ مشاهدهٔ خودش را می‌گوید.
 *  • گیف ~۹ فریم نیم‌ساعته (۴٫۵ ساعت) از تازه‌ترین دادهٔ موجود، همان قالب رادار بارشی
 *    (مرز/استان‌ها/مراکز استان/راهنمای رنگ)؛ فریم بی‌بارش نشان صادقانهٔ «آسمان صاف»
 *    می‌گیرد — خالی‌بودنِ ماهواره‌ای یعنی خالی‌بودنِ هوا.
 *  • شکست هر مرحله → null صادقانه (فراخواننده پشتیبان آخر RainViewer را دارد).
 *
 * همهٔ توابع هندسه/زمان/URL خالص و تست‌پذیرند؛ فقط fetch زنده است — الگوی ریپو.
 * پوشش در tests/dec23-sat-radar.test.ts.
 */
import { type TripleDate } from './calendar';
import { faDigits } from './daily';
import { MERC_BBOX, MAP_W, MAP_H, MARGIN, capitalsSvg, capitalsSvgMeasured } from './iran-map-base';
import { makeRadarFrameSvg, iranTileRange, lonToCompositePx, latToCompositePx, frameClockFa, RADAR_FRAME_DELAY_MS, RADAR_LAST_DELAY_MS, RADAR_GIF_MAX_BYTES, TOTAL_H } from './radar-gif';
import { renderGifDensityFor, DENSITY_15X, DENSITY_1X } from './render-scale';

// ---------- ثابت‌های GIBS (خالص) ----------

export const GIBS_LAYER = 'IMERG_Precipitation_Rate_30min';
export const GIBS_TMS = 'GoogleMapsCompatible_Level6';
/** کاشی GIBS در این لایه ۲۵۶px است (RainViewer ۵۱۲px بود) */
export const GIBS_TILE = 256;
/** بزرگ‌نمایی کاشی — همان z=6 رادار بارشی؛ پوشش ایران: ~۲۰ کاشی در فریم */
export const GIBS_ZOOM = 6;
/** تعداد فریم‌های گیف (نیم‌ساعته) — پنجرهٔ ~۴٫۵ ساعته */
export const SAT_FRAMES = 9;
/** بیشترین گام عقب‌رفتن برای یافتن تازه‌ترین دادهٔ موجود (۳۰دقیقه‌ای × ۱۲ = ۶ ساعت) */
export const SAT_MAX_WALK = 12;

/** نشانی کاشی GIBS — خالص؛ y/x ترتیب WMTS (Row/Col) */
export function gibsTileUrl(timeIso: string, z: number, y: number, x: number): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${GIBS_LAYER}/default/${timeIso}/${GIBS_TMS}/${z}/${y}/${x}.png`;
}

/** رُند به شبکهٔ نیم‌ساعتهٔ IMERG — :00 و :30 (خالص) */
export function alignToHalfHour(ms: number): number {
  const HALF = 30 * 60_000;
  return Math.floor(ms / HALF) * HALF;
}

/** زمان‌های کاندید (جدید → قدیم) — count گامِ ۳۰دقیقه‌ای روی شبکهٔ :00/:30 (خالص) */
export function gibsCandidateTimes(nowMs: number, count = SAT_FRAMES): string[] {
  const base = alignToHalfHour(nowMs);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(new Date(base - i * 30 * 60_000).toISOString().replace(/\.\d+Z$/, 'Z'));
  }
  return out;
}

/** تبدیل مُهر فریم به رشتهٔ ISO شبکهٔ نیم‌ساعته (خالص) */
export function halfHourIso(ms: number): string {
  return new Date(alignToHalfHour(ms)).toISOString().replace(/\.\d+Z$/, 'Z');
}

// ---------- واکشی + مونتاژ GIF ----------

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

async function fetchBuf(url: string, timeoutMs: number): Promise<Buffer | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
    if (!res.ok) return null;
    const b = Buffer.from(await res.arrayBuffer());
    if (b.length <= 8 || b.slice(0, 4).toString('latin1') !== '\u0089PNG') return null;
    return b;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** واکشی همهٔ کاشی‌های یک فریم و ترکیب+برش به جعبهٔ ایران — null روی شکست.
 *  آمار کانال آلفا = «بارش دیده شد؟» (GIBS پیکسل بدون بارش را شفاف می‌گذارد) */
async function fetchSatFrameComposite(
  timeIso: string,
  range: { x0: number; x1: number; y0: number; y1: number },
  timeoutMs: number,
): Promise<{ buf: Buffer; hasPrecip: boolean } | null> {
  const cols = range.x1 - range.x0 + 1;
  const rows = range.y1 - range.y0 + 1;
  const compW = cols * GIBS_TILE;
  const compH = rows * GIBS_TILE;
  const composites: Array<{ input: Buffer; left: number; top: number }> = [];
  let fetched = 0;
  const jobs: Array<Promise<void>> = [];
  for (let dx = 0; dx < cols; dx++) {
    for (let dy = 0; dy < rows; dy++) {
      const x = range.x0 + dx;
      const y = range.y0 + dy;
      jobs.push((async () => {
        const b = await fetchBuf(gibsTileUrl(timeIso, GIBS_ZOOM, y, x), timeoutMs);
        if (b) {
          composites.push({ input: b, left: dx * GIBS_TILE, top: dy * GIBS_TILE });
          fetched++;
        }
      })());
      if (jobs.length >= 8) await Promise.all(jobs.splice(0, jobs.length));
    }
  }
  await Promise.all(jobs);
  if (fetched < Math.ceil(cols * rows * 0.5)) return null; // بیش از نیمی نیامد
  try {
    const sharp = (await import('sharp')).default;
    const base = sharp({ create: { width: compW, height: compH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
    const comp = await base.composite(composites).png().toBuffer();
    const left = Math.max(0, Math.round(lonToCompositePx(MERC_BBOX.minLon, GIBS_ZOOM, range.x0, GIBS_TILE)));
    const top = Math.max(0, Math.round(latToCompositePx(MERC_BBOX.maxLat, GIBS_ZOOM, range.y0, GIBS_TILE)));
    const width = Math.min(compW - left, Math.round(lonToCompositePx(MERC_BBOX.maxLon, GIBS_ZOOM, range.x0, GIBS_TILE)) - left);
    const height = Math.min(compH - top, Math.round(latToCompositePx(MERC_BBOX.minLat, GIBS_ZOOM, range.y0, GIBS_TILE)) - top);
    if (width < 100 || height < 100) return null;
    const buf = await sharp(comp).extract({ left, top, width, height }).png().toBuffer();
    try {
      const stats = await sharp(buf).stats();
      const alpha = stats.channels[3];
      return { buf, hasPrecip: Boolean(alpha && alpha.max > 8) };
    } catch {
      return { buf, hasPrecip: true }; // آمار ناموفق — بدبین
    }
  } catch {
    return null;
  }
}

export interface SatRadarGif {
  gif: Buffer;
  width: number;
  height: number;
  /** همهٔ فریم‌ها بدون بارش — آسمان صاف واقعیِ مشاهده‌شده از ماهواره */
  clearSky?: boolean;
  /** ساعت (به وقت تهران) از تازه‌ترین فریم موجود — شفافیت تأخیر داده */
  latestFrameFa?: string;
}

/** رادار ماهواره‌ای بارش ایران — GIBS/GPM IMERG. شکست هر مرحله → null صادقانه. */
export async function fetchSatRadarGif(date: TripleDate, timeoutMs = 15_000): Promise<SatRadarGif | null> {
  try {
    const sharp = (await import('sharp')).default;
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const range = iranTileRange(GIBS_ZOOM);
    // ── ۱) یافتن تازه‌ترین دادهٔ موجود — پیمایش از «الان» به عقب روی شبکهٔ نیم‌ساعته.
    //    کاشی کاووشی: تهران (زیرِ مرز، همیشه داخل جعبهٔ ایران). ۴۰۴ = هنوز در GIBS نیست.
    let headMs = alignToHalfHour(Date.now());
    let found = false;
    for (let walk = 0; walk <= SAT_MAX_WALK; walk++) {
      const t = halfHourIso(headMs);
      const probe = await fetchBuf(gibsTileUrl(t, GIBS_ZOOM, 25, 41), Math.min(timeoutMs, 10_000));
      if (probe) { found = true; break; }
      headMs -= 30 * 60_000;
    }
    if (!found) return null;
    // ── ۲) فریم‌ها: تازه‌ترین دادهٔ موجود به عقب، هر ۳۰ دقیقه
    const times: number[] = [];
    for (let i = 0; i < SAT_FRAMES; i++) times.push(headMs - i * 30 * 60_000);
    // برچسب‌ها با عرض واقعی اندازه‌گیری‌شده (یک بار برای همهٔ فریم‌ها)
    const capsBlock = await capitalsSvgMeasured().catch(() => capitalsSvg());
    const frameSvgs: string[] = [];
    let precipFrames = 0;
    let madeFrames = 0;
    for (const t of times) {
      const comp = await fetchSatFrameComposite(halfHourIso(t), range, timeoutMs);
      if (!comp) continue;
      madeFrames++;
      if (comp.hasPrecip) precipFrames++;
      const dataUrl = `data:image/png;base64,${comp.buf.toString('base64')}`;
      frameSvgs.push(makeRadarFrameSvg(date, dataUrl, frameClockFa(t / 1000), 'مشاهدهٔ ماهواره‌ای', capsBlock, !comp.hasPrecip, {
        scanLabel: 'پویش ماهواره‌ای ساعات اخیر — بارش مشاهده‌شدهٔ GPM',
        titleLabel: 'رادار ماهواره‌ای بارش ایران',
        creditLabel: 'تصویر: NASA GPM/IMERG (GIBS)',
      }));
    }
    if (frameSvgs.length < 3) return null;
    const clearSky = madeFrames > 0 && precipFrames === 0;
    // ── ۳) انکود تطبیقی (۲× → ۱٫۵× → ۱×) — واکشی شبکه فقط یک‌بار انجام شد
    const encodeAt = async (density: number): Promise<SatRadarGif | null> => {
      try {
        const encoder = GIFEncoder();
        for (let i = 0; i < frameSvgs.length; i++) {
          const { data, info } = await sharp(Buffer.from(frameSvgs[i]!), { density }).raw().toBuffer({ resolveWithObject: true });
          const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          const palette = quantize(u8, 256);
          const index = applyPalette(u8, palette);
          const isLast = i === frameSvgs.length - 1;
          encoder.writeFrame(index, info.width, info.height, { palette, delay: isLast ? RADAR_LAST_DELAY_MS : RADAR_FRAME_DELAY_MS });
        }
        encoder.finish();
        const gif = Buffer.from(encoder.bytes());
        if (gif.length < 10_000 || gif.length > RADAR_GIF_MAX_BYTES) return null;
        if (gif.slice(0, 3).toString('latin1') !== 'GIF') return null;
        return { gif, width: Math.round(MAP_W * (density / 72)), height: Math.round(TOTAL_H * (density / 72)) };
      } catch {
        return null;
      }
    };
    const densities = [...new Set([renderGifDensityFor(MAP_W, TOTAL_H), DENSITY_15X, DENSITY_1X])];
    for (const density of densities) {
      const out = await encodeAt(density);
      if (out) return { ...out, clearSky, latestFrameFa: frameClockFa(times[0]! / 1000) };
    }
    return null;
  } catch {
    return null;
  }
}

/** نمایش تأخیر داده برای کپشن — «ساعت ۱۶:۳۰ (تازه‌ترین مشاهدهٔ ماهواره‌ای)» (خالص) */
export function satRadarDelayNote(latestFrameFa: string | undefined): string {
  if (!latestFrameFa) return '';
  return `تازه‌ترین مشاهدهٔ ماهواره‌ای: ساعت ${faDigits(latestFrameFa)} — تأخیر داده ~۳ تا ۶ ساعت`;
}
