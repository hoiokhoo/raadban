/**
 * گیف متحرک پیش‌بینی ۲۴ساعتهٔ بارش ایران — خواستهٔ کاربر ۲۴ نوامبر ۲۰۲۶:
 * «از یه سایت هواشناسی که مدل پیشبینی ۲۴ ساعته رو داده … گیف متحرکش رو بزاری که بهتره».
 *
 * دادهٔ «مدل عددی» واقعی است: Open-Meteo (همان سرویسی که کارت‌های هواشناسی شهرها را
 * می‌سازد — تجمیع مدل‌های ملی DWD ICON/GFS) روی گرید ~۰٫۷° داخل مرز ایران؛ ۲۵ فریم ساعتی
 * (اکنون تا +۲۴ ساعت، گام ساعتی) از بارش/برف/ابری، رندر نرمِ هم‌الگوی نقشه‌های حرفه‌ای
 * (لکه‌های هم‌پوشان تارشده) روی همان نقشهٔ استان‌ها/مراکز استان (iran-map-base).
 * زبان رنگ (۲۵ دسامبر — خواستهٔ کاربر): سبز کم‌رنگ→پررنگ=باران سبک→شدید، آبی=برف،
 * سفیدِ محو=ابری — هماهنگ با پنل «راهنمای نقشه» کنار نقشه.
 *
 * صادقانه: شکست واکشی/رندر → null؛ فریمِ کمتر از ۳ → null. هیچ عدد ساختگی.
 *
 * کیفیت (خواستهٔ ۲۵ نوامبر: «عکسها کیفیتشون کمه») — انکود تطبیقی ۲×→۱٫۵×→۱×: فریم‌ها
 * یک بار ساخته می‌شوند و بزرگ‌ترین تراکمی که حجم گیف را در سقف نگه دارد برنده است؛
 * نقشه/متن برداری است و تراکم بالاتر واقعاً شارپ‌تر رندر می‌شود.
 *
 * خواستهٔ ۲۵ دسامبر ۲۰۲۶: «ساعت رو هم بزرگ‌تر نشون بده» و «کنار نقشه یه
 * راهنمایی — سبز بارندگی، آبی برف، سبز کم‌رنگ بارش کمتر، سفید ابر و… یه نمودار
 * تصویری برای راهنمای نقشه» → پنل عمودی «راهنمای نقشه» کنار نقشه (LEGEND_W) با
 * مقیاس سه‌پله‌ای برف/بارش + ابر/آفتابی + میلهٔ گرادیان شدت؛ زبان رنگ نقشه هم‌زمان
 * سبز شد (radarColor) تا با راهنما یکی باشد.
 *
 * خواستهٔ ۲۵ دسامبر (بعدازظهر): «ساعت رو بزرگتر کن و ببرش سمت اون ور» → ساعتِ فریم
 * با فونت ۷۲ به سمت راستِ سربرگ می‌رود (عنوان/تاریخ به چپ). «پیکسل های رادار رو هم ریز
 * تر کن تا کیفیت پیشبینی جزییات بیشتری داشته باشه» → گرید ۰٫۲۵° در صدر نردبان +
 * مقیاسِ لکه/ابر/تاری با گام گرید (blobScaleFor/blurStdDevFor).
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { faDigits } from './daily';
import { type TripleDate } from './calendar';
import {
  MAP_W, MAP_H, MERC_BBOX, MARGIN,
  provinceFillsSvg, provinceBordersSvg, iranOutlineSvg, iranPlusSeasClipPath, graticuleSvg, seasSvg, seaLabelsSvg,
  capitalsSvg, placeCapitalLabels, placeCapitalLabelsMeasured, provinceNamesSvgMeasured, mercProject,
} from './iran-map-base';
import { buildIranGrid, classifyRadarSample, radarColor, num, type RadarCell, type RadarSample } from './iran-radar';
import { renderGifDensityFor, DENSITY_15X, DENSITY_1X } from './render-scale';

export interface ForecastGif {
  gif: Buffer;
  width: number;
  height: number;
  /** گام گریدِ برندهٔ نردبان (۲۰ دسامبر) — برای لاگ/تست؛ پشتیبان رادار آن را ندارد */
  gridStep?: number;
}

// ---------- هندسه ----------

const HEADER_H = 200;
const FOOTER_H = 52;
const TOTAL_H = HEADER_H + MAP_H + FOOTER_H;

/** پهنای پنل «راهنمای نقشه» کنار نقشه — خواستهٔ ۲۵ دسامبر ۲۰۲۶:
 *  «کنار نقشه یه راهنمایی داشته باشه — سبز بارندگی، آبی برف، سبز کم‌رنگ بارش کمتر،
 *  سفید ابر و… یه نمودار تصویری برای راهنمای نقشه». ستون کنار نقشه = بوم نمی‌کشد،
 *  همهٔ توابع نقشه (پیش‌بینی مرکاتور روی MAP_W) دست‌نخورده می‌مانند و فقط جابه‌جا می‌شوند. */
export const LEGEND_W = 180;
/** پهنای کل فریم — نقشه (MAP_W) + پنل راهنما (LEGEND_W) */
export const FRAME_W = MAP_W + LEGEND_W;

/** فریم‌ها: اکنون + هر «۱ ساعت» تا ۲۴ ساعت — ۲۵ فریم ساعتی.
 *  خواستهٔ کاربر ۲۵ نوامبر ۲۰۲۶: «پیشبینی مدل ۲۴ ساعت آینده رو گیف متحرک کن نه فقط سه ساعته» —
 *  گام ساعتی، حرکت روان سامانهٔ بارش در کل شبانه‌روز.
 *  دادهٔ واکشی هم‌چنان ساعتی است (forecast_hours=25) — فقط گام نمایش ساعتی شد. */
export const FORECAST_STEPS: readonly number[] = Array.from({ length: 25 }, (_, i) => i);

/** ضلع لکهٔ «فعلی» بر پایهٔ شدت — ریز‌تر از نسل پیشین برای نقشهٔ نرم‌تر.
 *  خواستهٔ ۴ دسامبر ۲۰۲۶: «هر پیکسل رو کوچیک‌تر کن تا نقشهٔ هواشناسی نرم‌تر بشه» —
 *  گرید ۰٫۷°→۰٫۴° (لکه‌های ~۳ برابر کوچک‌تر و ~۳ برابر بیشتر) + همان تارِ گاوسی
 *  = میدان پیوستهٔ بارش به‌جای خشم مربع‌های درشت. ضلع ≥ فاصلهٔ گرید (۰٫۴° ≈ ۲۱-۲۷px)
 *  تا پوشش همیشه پیوسته بماند. */
export function blobRadius(level: 0 | 1 | 2): number {
  return [28, 34, 40][level]!;
}

/** مقیاس لکه/ابر/تاری برای گام گرید — خواستهٔ ۲۵ دسامبر (بعدازظهر): «پیکسل های رادار
 *  رو هم ریز تر کن». اعداد blobRadius «شعاع مرجع در گام ۰٫۴°»اند و در رندر با
 *  min(1, گام/۰٫۴) مقیاس می‌شوند — گرید ریزترِ ۰٫۲۵° → لکه‌های ~۶۲٪ ضلع و ~۲٫۶ برابر
 *  شمار = پیکسل‌های ریزتر با جزئیات بیشتر؛ گام ≥۰٫۴° همان رفتار پیشین. خالص. */
export function blobScaleFor(gridStepDeg: number): number {
  return Math.min(1, Math.max(0.25, gridStepDeg) / 0.4);
}

/** انحراف معیار تارِ گاوسی متناسب با ریز‌بودن پیکسل‌ها — همان نسبتِ طراحی (۶ در ۰٫۴°)
 *  اما هرگز کمتر از ۳٫۵ و بیشتر از ۶: با لکه‌های ریزِ ۰٫۲۵° تاری هم کوچک می‌شود تا
 *  جزئیاتِ تازه دیده شود، نه اینکه تارِ پیشین پوشاننده‌اش کند. خالص. */
export function blurStdDevFor(gridStepDeg: number): number {
  return Math.min(6, Math.max(3.5, 6 * blobScaleFor(gridStepDeg)));
}

/** پله‌های تفکیک گرید — خواستهٔ ۲۰ دسامبر ۲۰۲۶: «رادار بارشی هیچی نمایش نمیده!»
 * ریشه: Open-Meteo درخواست چندنقطه‌ای را «به‌ازای هر نقطه» می‌شمارد (وزن = max(vars/10, …) ×
 * locations)؛ گرید ۰٫۴° = ۹۷۴ نقطه ≈ ۳۹۰ فراخوانیِ سهمیه — روی IP مشترک رانر (که دیگران
 * آن را در میانهٔ روز UTC پر کرده‌اند) ۴۲۹ «سهمیهٔ روزانه تمام شد» می‌شود و گیف اصلی
 * بی‌صدا می‌افتد و رادار پشتیبانِ RainViewer (بدون پوشش زمینی ایران = نقشهٔ خالی) می‌رود.
 * درمان: نردبان تفکیک — ۰٫۴° (~۳۹۰ فراخوانی) → ۰٫۸° (~۹۶) → ۱٫۲° (~۴۴، هم‌قدِ درخواست‌های
 * شهری که همان شب جواب می‌گیرند). هر پله فقط یک درخواست HTTP باقی می‌ماند و شانس عبور
 * از سهمیهٔ باقی‌ماندهٔ IP چند برابر می‌شود؛ رندر لکه‌ها با فاصلهٔ گرید مقیاس می‌شود تا
 * پوشش پیوسته بماند (نرمی نهایی کار فیلتر تار است). خالص و تست‌پذیر. */
/** (۲۵ دسامبر بعدازظهر) خواستهٔ «پیکسل های رادار رو هم ریز تر کن تا کیفیت پیشبینی
 *  جزییات بیشتری داشته باشه»: پلهٔ ریزِ ۰٫۲۵° (~۲٬۴۰۰ نقطه، وزن سهمیه ~۹۶۰) در صدر
 *  نردبان می‌نشیند؛ اگر Open-Meteo به‌خاطر سهمیهٔ IP مشترک ۴۲۹ داد، همان نردبان
 *  به ۰٫۴° و درشت‌تر برمی‌گردد — ریزترین کیفیتِ ممکن در هر چرخه. */
export const FORECAST_GRID_LADDER: readonly number[] = [0.25, 0.4, 0.8, 1.2];

/** فاصلهٔ گرید به پیکسل بوم — بدترین محور (شمالی‌ترین عرض — مرکاتور شمال را می‌کشد).
 *  ضلعِ لکه ≥ این فاصله ⇒ هم‌پوشانی پیوسته در هر تفکیکی. خالص. */
export function gridSpacingPx(stepDeg: number): number {
  const deg = Math.max(0.25, Math.min(1.5, stepDeg));
  const pxLon = (MAP_W - MARGIN * 2) / (MERC_BBOX.maxLon - MERC_BBOX.minLon);
  const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const ySpan = mercY(MERC_BBOX.maxLat) - mercY(MERC_BBOX.minLat);
  const pxLatTop = ((mercY(MERC_BBOX.maxLat) - mercY(MERC_BBOX.maxLat - 1)) / ySpan) * (MAP_H - MARGIN * 2);
  return Math.ceil(deg * Math.max(pxLon, pxLatTop));
}

// ---------- واکشی ساعتی چندنقطه‌ای — خالصِ ساختِ نشانی ----------

/** نشانی درخواست ساعتی گرید — خالص تست‌پذیر.
 *  ۳۰ دسامبر ۲۰۲۶ — «rain» از درخواست حذف شد: هر متغیر در سهمیهٔ Open-Meteo وزن دارد و
 *  همین اضافه‌بار گرید ریز را از سقف ۱۰٬۰۰۰ فراخوانی/روز بیرون می‌برد؛ باران از
 *  «بارش − برف» بازسازی می‌شود (parseHourlyAt). سهمیه ۲۵٪ سبک‌تر شد. */
export function buildOpenMeteoHourlyUrl(lats: number[], lons: number[], hours = 25): string {
  const p = new URLSearchParams({
    latitude: lats.map((v) => v.toFixed(2)).join(','),
    longitude: lons.map((v) => v.toFixed(2)).join(','),
    hourly: 'precipitation,snowfall,cloud_cover',
    forecast_hours: String(hours),
    timezone: 'Asia/Tehran',
  });
  return `https://api.open-meteo.com/v1/forecast?${p.toString()}`;
}

/** نمونهٔ ساعتی یک نقطه در t ساعت آینده — خالص؛ نبود داده → null.
 *  ۳۰ دسامبر: باران اگر در پاسخ نبود از «بارش − برف» بازسازی می‌شود (rain حذف شد). */
export function parseHourlyAt(p: unknown, t: number): RadarSample | null {
  if (!p || typeof p !== 'object') return null;
  const h = (p as { hourly?: { precipitation?: unknown[]; rain?: unknown[]; snowfall?: unknown[]; cloud_cover?: unknown[] } }).hourly;
  if (!h || !Array.isArray(h.precipitation) || h.precipitation.length <= t) return null;
  const has = (a: unknown[] | undefined): a is unknown[] => Array.isArray(a) && a.length > t;
  const at = (a: unknown[] | undefined) => (has(a) ? num(a[t]) : 0);
  const precipitation = at(h.precipitation);
  const snowfall = at(h.snowfall);
  const rain = has(h.rain) ? num(h.rain[t]) : Math.max(0, precipitation - snowfall);
  return { precipitation, rain, snowfall, cloudCover: at(h.cloud_cover) };
}

// ---------- سهمیهٔ Open-Meteo — خالص (۳۰ دسامبر ۲۰۲۶) ----------
// یافتهٔ «چک اساسی رادار ۳۰ دسامبر»: گیف اصلیِ پیش‌بینی از ۲۵ دسامبر هر شب ۴۲۹ می‌خورد —
// هر متغیر در Open-Meteo وزن سهمیه دارد (۱۰٬۰۰۰ فراخوانی/روز به‌ازای IP) و IP مشترکِ
// رانرهای گیت‌هاب در ۲۱:۳۰ تهران (~۱۸:۰۰ UTC، میانهٔ روز سهمیه) تمام شده است؛ حتی
// درشت‌ترین پله (وزن ~۳۵) شکست می‌خورد و هشت درخواستِ محکوم در هر چرخه سوزانده می‌شدند.
// حالا پیش از گرید، یک کاوش تک‌نقطه‌ای «وزن باقی‌مانده» را می‌خواند
// (x-ratelimit-remaining) و فقط پله‌های سبک‌تر از آن امتحان می‌شوند: شبِ سهمیه‌تمام‌شده
// → یک درخواست و پشتیبان؛ شبِ تازه → ریزترین پلهٔ خریدنی.

/** شمار متغیرهای ساعتی درخواستی — وزن سهمیه = max(vars/10, vars/10 × days/7) × locations */
export const FORECAST_VARS = 3;

/** وزن سهمیه‌ای یک درخواست چندنقطه‌ای — همان فرمول رسمی (تست ۲۰ دسامبر). خالص. */
export function openMeteoWeight(locations: number, vars = FORECAST_VARS, hours = 25): number {
  return Math.max(vars / 10, (vars / 10) * (hours / 24) / 7) * locations;
}

/** پله‌های نردبانی که با سهمیهٔ باقی‌مانده خریدنی‌اند — خالص؛ سهمیهٔ نامعلوم = همه.
 *  ترتیب نردبان (ریز → درشت) حفظ می‌شود: کیفیت ریزتر اگر خریدنی باشد برنده است. */
export function affordableForecastSteps(remaining: number | null | undefined, ladder: readonly number[] = FORECAST_GRID_LADDER): number[] {
  if (remaining === null || remaining === undefined || !Number.isFinite(remaining)) return [...ladder];
  const budget = remaining * 0.95; // حاشیهٔ امن برای مصرف هم‌زمان سایر مستأجران IP
  return ladder.filter((step) => openMeteoWeight(buildIranGrid(step).length) <= budget);
}

/** کاوش سهمیه — یک نقطه/یک متغیر/یک ساعت (وزن ~۰٫۱): سهمیهٔ باقی‌مانده یا null.
 *  نبود هدر/شکست → null («نمی‌دانیم») و نردبان مثل پیش رفتار می‌کند. */
export async function probeOpenMeteoQuota(timeoutMs = 8_000): Promise<{ ok: boolean; remaining: number | null; limit: number | null } | null> {
  try {
    const p = new URLSearchParams({ latitude: '35.70', longitude: '51.39', hourly: 'precipitation', forecast_hours: '1', timezone: 'Asia/Tehran' });
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${p.toString()}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RaadbanBot/1.0; +https://github.com)' }, signal: AbortSignal.timeout(timeoutMs) });
    const remRaw = res.headers.get('x-ratelimit-remaining');
    const limRaw = res.headers.get('x-ratelimit-limit');
    const rem = remRaw === null ? NaN : Number(remRaw);
    const lim = limRaw === null ? NaN : Number(limRaw);
    return { ok: res.ok, remaining: Number.isFinite(rem) ? rem : null, limit: Number.isFinite(lim) ? lim : null };
  } catch {
    return null;
  }
}

/** همهٔ فریم‌ها از پاسخ چندنقطه‌ای — نقاط گرید × گام‌های زمانی. خالص.
 *  ۳۱ دسامبر: steps پارامتر شد — پیش‌واکشی ۴۸ساعته ۴۸ فریم می‌خواهد، نه فقط ۲۵. */
export function parseForecastFrames(json: unknown, grid: Array<{ lat: number; lon: number }>, steps: readonly number[] = FORECAST_STEPS): RadarCell[][] {
  const arr = Array.isArray(json) ? json : [json];
  if (!arr || arr.length < grid.length * 0.5) return [];
  const out: RadarCell[][] = [];
  for (const t of steps) {
    const cells: RadarCell[] = [];
    grid.forEach((g, i) => {
      const s = parseHourlyAt(arr[i], t);
      if (s) cells.push({ lat: g.lat, lon: g.lon, cur: s, fc: null });
    });
    out.push(cells);
  }
  return out;
}

// ---------- لایهٔ دادهٔ SVG — خالص ----------

/** لکه‌های نرم بارش/برف/ابری یک فریم — هم‌پوشان و تار (فیلتر گاوسی در SVG فریم).
 *  نکتهٔ هم‌مقیاسی ۴ دسامبر (خواستهٔ «نرم‌تر»): کدر بودن هر لایه روی «گروه» نشسته
 *  نه هر مربع — آلفای گروه بعد از مسطح‌شدن اعمال می‌شود و هم‌پوشانی مربع‌های
 *  همسایه هیچ کدرشدنِ پلکانی/شطرنجی نمی‌سازد؛ میدان ابری پیوسته و یکدست درمی‌آید.
 *  gridStepDeg (۲۰ دسامبر): ضلع لکه‌ها با فاصلهٔ گرید مقیاس می‌شود — تفکیک درشت‌ترِ نردبان
 *  پوشش پیوسته می‌ماند (ضلع ≥ فاصله). خالص. */
export function makeForecastCellsSvg(cells: RadarCell[], gridStepDeg = 0.4): string {
  const clouds: string[] = [];
  const rainSnow: string[] = [];
  const spacing = gridSpacingPx(gridStepDeg);
  const scale = blobScaleFor(gridStepDeg);
  for (const c of cells) {
    const [x, y] = mercProject(c.lon, c.lat);
    const cur = classifyRadarSample(c.cur);
    if (cur.kind === 'cloud') {
      const cs = Math.max(34 * scale, spacing);
      const rx = Math.max(4, Math.round(cs * 0.3));
      // سفیدِ محو — «سفید ابر» (خواستهٔ ۲۵ دسامبر)؛ گروه‌آلفای 0.22 پایین‌تر همان حس مه را می‌سازد
      clouds.push(`<rect x="${(x - cs / 2).toFixed(1)}" y="${(y - cs / 2).toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" rx="${rx}" fill="#e8f1f8"/>`);
    } else if (cur.kind === 'rain' || cur.kind === 'snow') {
      const fill = radarColor(cur.kind, cur.level);
      const s = Math.max(blobRadius(cur.level) * scale, spacing);
      rainSnow.push(`<rect x="${(x - s / 2).toFixed(1)}" y="${(y - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="${(Math.round(s * 0.32)).toFixed(1)}" fill="${fill}"/>`);
    }
  }
  const cloudBlock = clouds.length ? `<g opacity="0.22">\n  ${clouds.join('\n  ')}\n  </g>` : '';
  const rainBlock = rainSnow.length ? `<g opacity="0.88">\n  ${rainSnow.join('\n  ')}\n  </g>` : '';
  return [cloudBlock, rainBlock].filter(Boolean).join('\n  ');
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

const FONT_FA = "'B Nazanin', Vazirmatn, sans-serif";

/** برچسب فارسی گام زمانی — «همین حالا» | «+۳ ساعت» | «+۲۴ ساعت». خالص. */
export function stepLabelFa(t: number): string {
  if (t === 0) return 'همین حالا';
  return `+${faDigits(String(t))} ساعت`;
}

/** ساعت تهرانِ فریم از ستون زمانی ساعتی — «۱۸:۰۰». خالص. */
export function frameClockFromTimes(times: string[] | undefined, t: number): string {
  if (!Array.isArray(times) || times.length <= t) return '';
  const raw = String(times[t] || '');
  const m = raw.match(/T(\d{2}:\d{2})/);
  return m ? faDigits(m[1]!) : '';
}

/** پنل «راهنمای نقشه» — نمودار تصویری رنگ‌ها کنار نقشه (خواستهٔ ۲۵ دسامبر ۲۰۲۶):
 *  «کنار نقشه یه راهنمایی باشه که مثلا سبز بارندگی، آبی برفه، سبز کم‌رنگ بارندگی کمتر،
 *  سفید ابر و… به همین ترتیب یه نمودار تصویری برای راهنمای نقشه».
 *  ستون کنار نقشه: عنوان + مقیاس سه‌پله‌ای برف (آبی کم‌رنگ→پررنگ) و بارش (سبز کم‌رنگ→پررنگ)
 *  + ابر (سفید محو) + آفتابی (بی‌رنگ/خط‌چین) + میلهٔ گرادیان شدت با سرنوشن «زیاد/کم» —
 *  «نمودار تصویری» همان مقیاس رنگی نقشه‌های حرفه‌ای. خالص و تست‌پذیر.
 *  ارتفاع کوتاه (جای گرادیان نمی‌شود) → گرادیان حذف می‌شود، بقیه می‌ماند. */
export function legendPanelSvg(w: number, h: number): string {
  const R = w - 14; // لبهٔ راستِ محتوا — RTL
  const lab = (y: number, s: string, fill = '#cde4f5', size = 19, weight = 400) =>
    `<text x="${R - 46}" y="${y}" font-family="${FONT_FA}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="end">${rtl(esc(s))}</text>`;
  const chip = (y: number, color: string, opts: { dashed?: boolean; dim?: boolean } = {}) =>
    `<rect x="${R - 36}" y="${y - 15}" width="36" height="22" rx="6" fill="${opts.dashed ? 'none' : color}"${opts.dim ? ` fill-opacity="0.38"` : ''}${opts.dashed ? ` stroke="#9fc3e8" stroke-width="1.5" stroke-dasharray="5,4"` : ''}/>`;
  const rule = (y: number) => `<line x1="16" y1="${y}" x2="${R}" y2="${y}" stroke="#1e3d5f" stroke-width="1.5"/>`;
  // ردیف‌های هر بخش: [برچسب، رنگ، گزینه‌ها]
  const rows = (y0: number, items: Array<[string, string] | [string, string, { dashed?: boolean; dim?: boolean }]>, stepY = 40) =>
    items.map((it, i) => {
      const [s, color] = it;
      const opts = (it[2] ?? {}) as { dashed?: boolean; dim?: boolean };
      return `${chip(y0 + i * stepY, color, opts)}${lab(y0 + i * stepY + 5, s)}`;
    }).join('\n  ');
  // میلهٔ گرادیان شدت — «نمودار تصویری»: کم (پایین، سبز کم‌رنگ) → زیاد (بالا، سبز پررنگ)
  const gradTop = 560;
  const gradBottom = h - 34;
  const gradient = gradBottom - gradTop >= 150
    ? `<linearGradient id="intensity" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#15803d"/><stop offset="0.5" stop-color="#22c55e"/><stop offset="1" stop-color="#86efac"/>
    </linearGradient>` : '';
  const gradBar = gradBottom - gradTop >= 150
    ? `${lab(gradTop + 6, 'زیاد', '#9fc3e8', 18)}
  <rect x="${R - 36}" y="${gradTop}" width="14" height="${gradBottom - gradTop}" rx="7" fill="url(#intensity)"/>
  ${lab(gradBottom - 12, 'کم', '#9fc3e8', 18)}
  ${lab(gradTop + (gradBottom - gradTop) / 2 + 6, 'شدت بارش', '#cde4f5', 19, 700)}`
    : '';
  return `<g>
  <rect x="8" y="16" width="${w - 16}" height="${h - 32}" rx="14" fill="#0e2743" stroke="#1e3d5f" stroke-width="1.5"/>
  <text x="${w / 2}" y="52" font-family="${FONT_FA}" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('راهنمای نقشه')}</text>
  ${rule(66)}
  ${lab(96, 'برف', '#9fc3e8', 20, 700)}
  ${rows(126, [['برف سبک', '#7db9f5'], ['برف', '#3b82f6'], ['برف شدید', '#1d4ed8']])}
  ${rule(244)}
  ${lab(274, 'بارش', '#9fc3e8', 20, 700)}
  ${rows(304, [['بارش کم', '#86efac'], ['بارش', '#22c55e'], ['بارش شدید', '#15803d']])}
  ${rule(422)}
  ${rows(452, [['ابر', '#e8f1f8', { dim: true }], ['آفتابی', 'none', { dashed: true }]])}
  ${rule(530)}
  <defs>${gradient}</defs>
  ${gradBar}
  <text x="${w / 2}" y="${h - 64}" font-family="${FONT_FA}" font-size="17" fill="#8fb8d9" text-anchor="middle">${rtl('رنگ پررنگ‌تر')}</text>
  <text x="${w / 2}" y="${h - 38}" font-family="${FONT_FA}" font-size="17" fill="#8fb8d9" text-anchor="middle">${rtl(esc('= بارش شدیدتر'))}</text>
</g>`;
}

/** SVG کامل یک فریم پیش‌بینی — خالص. capsBlock اختیاری: برچسب‌های اندازه‌گیری‌شده
 *  (capitalsSvgMeasured) — در نبودش همان چینش تخمینی. provBlock اختیاری: لایهٔ نام
 *  استان‌ها درون قلمرو خویش (provinceNamesSvgMeasured).
 *  ساعت (۲۵ دسامبر بعدازظهر: «ساعت رو بزرگتر کن و ببرش سمت اون ور») — ساعتِ فریم
 *  درشت‌تر (فونت ۷۲) در سمت راستِ سربرگ؛ عنوان/تاریخ سمت چپ. نقشه همان توابع پیشین است و
 *  فقط با LEGEND_W به راست جابه‌جا می‌شود تا پنل «راهنمای نقشه» (نمودار تصویری
 *  رنگ‌ها) کنارش بنشیند. gridStepDeg (۲۰ دسامبر): به makeForecastCellsSvg می‌رود. */
export function makeForecastFrameSvg(date: TripleDate, cells: RadarCell[], clockFa: string, label: string, capsBlock?: string, provBlock?: string, gridStepDeg = 0.4): string {
  // ساعت فریم — (۲۵ دسامبر بعدازظهر: «ساعت رو بزرگتر کن و ببرش سمت اون ور») درشت‌تر (فونت ۷۲)
  // در سمت راستِ سربرگ؛ عنوان/تاریخ به سمت چپ می‌روند — RTL: ساعت اول دیده می‌شود
  const clockText = clockFa ? `ساعت ${clockFa}` : label;
  const blurStd = blurStdDevFor(gridStepDeg);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_W}" height="${TOTAL_H}" viewBox="0 0 ${FRAME_W} ${TOTAL_H}">
  <defs>
    ${iranPlusSeasClipPath()}
    <filter id="soft" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="${blurStd.toFixed(1)}"/>
    </filter>
  </defs>
  <rect width="${FRAME_W}" height="${TOTAL_H}" fill="#0a1c30"/>
  <rect width="${FRAME_W}" height="${HEADER_H}" fill="#122f4f"/>
  <text x="24" y="58" font-family="${FONT_FA}" font-size="40" font-weight="700" fill="#ffffff" text-anchor="start">${rtl('پیش‌بینی ۲۴ ساعتهٔ بارش ایران')}</text>
  <text x="24" y="106" font-family="${FONT_FA}" font-size="24" fill="#9fc3e8" text-anchor="start">${rtl(esc(`${date.weekdayFa} ${date.shamsi} • ${date.miladi}`))}</text>
  <text x="${FRAME_W - 24}" y="96" font-family="${FONT_FA}" font-size="72" font-weight="700" fill="#8ef0c0" text-anchor="end">${rtl(esc(clockText))}</text>
  <text x="${FRAME_W - 24}" y="134" font-family="${FONT_FA}" font-size="22" fill="#cde4f5" text-anchor="end">${rtl(esc(label))}</text>
  <text x="24" y="${HEADER_H - 16}" font-family="${FONT_FA}" font-size="20" fill="#8fb8d9" text-anchor="start">${rtl(esc('گام ساعتی تا ۲۴ ساعت'))}</text>
  <g transform="translate(${LEGEND_W}, ${HEADER_H})">
    ${seasSvg()}
    ${graticuleSvg()}
    ${provinceFillsSvg()}
    <g clip-path="url(#iranSeaClip)">
      <g filter="url(#soft)">${makeForecastCellsSvg(cells, gridStepDeg)}</g>
    </g>
    ${provinceBordersSvg()}
    ${iranOutlineSvg()}
    ${provBlock ?? ''}
    ${capsBlock ?? capitalsSvg()}
    ${seaLabelsSvg()}
  </g>
  <g transform="translate(0, ${HEADER_H})">
    ${legendPanelSvg(LEGEND_W, MAP_H)}
  </g>
  <text x="${FRAME_W - 24}" y="${TOTAL_H - 18}" font-family="${FONT_FA}" font-size="19" fill="#6f93b4" text-anchor="end">${rtl('رصدبان • فقط ایران')}</text>
  <text x="24" y="${TOTAL_H - 18}" font-family="${FONT_FA}" font-size="19" fill="#6f93b4" text-anchor="start">${rtl('پیش‌بینی ساعتی بارش — مدل عددی')}</text>
</svg>`;
}

// ---------- واکشی زنده + مونتاژ GIF ----------

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
export const FORECAST_GIF_MAX_BYTES = 8_000_000;
/** ۲۵ فریم × ۵۵۰ms ≈ ۱۳٫۸ ثانیه برای هر دور حلقه — روان و خوانا */
export const FORECAST_FRAME_DELAY_MS = 550;
/** ممیزی ۲۷ نوامبر — مکث پایان دور (هم‌الگوی گیف رادار RADAR_LAST_DELAY_MS): حلقهٔ
 *  بی‌مکث ۲۴ ساعته مانند اژدهای خوردنِ دُمش می‌گذرد؛ فریم آخر ۱۳۰۰ms می‌ماند تا چشم
 *  «امروز» را قفل کند و شروع دور بعدی ناگهانی نباشد. */
export const FORECAST_LAST_DELAY_MS = 1300;

/** دادهٔ خام فریم‌های رادار — ۳۱ دسامبر ۲۰۲۶: جدا از رندر تا پیش‌واکشی صبحگاهی آن را
 *  در کش بنویسد و شبِ سهمیه‌تمام بدون مصرف سهمیه رندر شود. hours=۲۵ (زنده) / ۴۸ (کش). */
export interface ForecastFramesData { frames: RadarCell[][]; times: string[]; gridStep: number }

export async function fetchForecastFramesData(date: TripleDate, timeoutMs = 25_000, hours = 25): Promise<ForecastFramesData | null> {
  try {
    let frames: RadarCell[][] = [];
    let gridStep = 0.4;
    let times: string[] | undefined;
    // ۳۰ دسامبر ۲۰۲۶ — سهمیه‌آگاه: پیش از گرید یک کاوش تک‌نقطه‌ای وزنِ باقی‌مانده را
    // می‌خواند؛ شبِ سهمیه‌تمام بدون هشت درخواستِ محکوم مستقیم به پشتیبان می‌رود و شبِ
    // تازه ریزترین پلهٔ «خریدنی» را برمی‌گزیند (نه لزوماً ۰٫۲۵°). یافتهٔ چک رادار: از
    // ۲۵ دسامبر هر شب ۴۲۹ در همهٔ پله‌ها؛ فقط پشتیبان ماهواره‌ای می‌رسید.
    const quota = await probeOpenMeteoQuota(Math.min(timeoutMs, 8_000)).catch(() => null);
    if (quota && !quota.ok && (quota.remaining ?? 0) <= 0) {
      console.warn('⚠️ Open-Meteo: سهمیهٔ روزانهٔ IP تمام (کاوش ۴۲۹) — بدون تلاشِ گرید؛ پشتیبان');
      return null;
    }
    const steps = affordableForecastSteps(quota?.remaining);
    if (steps.length === 0) {
      console.warn(`⚠️ Open-Meteo: سهمیهٔ باقی‌مانده (${quota?.remaining ?? '?'}) برای حتی درشت‌ترین گرید کافی نیست — پشتیبان`);
      return null;
    }
    let remaining: number | null = quota?.remaining ?? null;
    // شمار گام‌های زمانی پاسخ — پیش‌واکشی ۴۸ساعته ۴۸ فریم می‌خواهد (زنده: ۲۵)
    const stepsIdx = Array.from({ length: Math.max(3, Math.min(48, hours)) }, (_, i) => i);
    for (const step of steps) {
      const grid = buildIranGrid(step);
      if (grid.length < 20) continue;
      if (remaining !== null && openMeteoWeight(grid.length) > remaining * 0.95) {
        console.warn(`⚠️ Open-Meteo (گرید ${step}°): وزن ${Math.round(openMeteoWeight(grid.length))} > سهمیهٔ باقی‌مانده ${Math.round(remaining)} — پلهٔ درشت‌تر/پشتیبان`);
        continue;
      }
      // فاصلهٔ واکشی هم‌چنان تکه‌های ۳۵۰نقطه‌ای با مکث ۲۵۰ms — مهربان با سرویس عمومی.
      const perChunk = 350;
      const arr: unknown[] = [];
      let timesRef: { v?: string[] } = {};
      let failed = false;
      for (let off = 0; off < grid.length; off += perChunk) {
        const part = grid.slice(off, off + perChunk);
        const url = buildOpenMeteoHourlyUrl(part.map((g) => g.lat), part.map((g) => g.lon), hours);
        const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeoutMs) });
        // سهمیهٔ باقی‌مانده از هدر هر پاسخ تازه می‌شود (مصرف هم‌زمانِ سایر مستأجران IP)
        const remRaw = res.headers.get('x-ratelimit-remaining');
        const rem = remRaw === null ? NaN : Number(remRaw);
        if (Number.isFinite(rem)) remaining = rem;
        if (!res.ok) {
          console.warn(`⚠️ Open-Meteo گیف بارش (گرید ${step}°): HTTP ${res.status}${res.status === 429 ? ' — سهمیهٔ IP تمام' : ''} — پلهٔ درشت‌تر/پشتیبان`);
          failed = true;
          break;
        }
        const json = await res.json();
        const list = Array.isArray(json) ? json : [json];
        arr.push(...list);
        if (!timesRef.v) {
          const t0 = (list[0] as { hourly?: { time?: string[] } })?.hourly?.time;
          if (Array.isArray(t0)) timesRef.v = t0;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      if (failed) continue;
      const f = parseForecastFrames(arr, grid, stepsIdx);
      if (f.length < 3) continue;
      frames = f;
      gridStep = step;
      times = timesRef.v;
      break;
    }
    if (frames.length < 3) return null;
    return { frames, times: times ?? [], gridStep };
  } catch {
    return null;
  }
}

/** رندر گیف ۲۴ساعته از دادهٔ فریم‌ها — بدون واکشی (کش صبحگاهی یا پاسخ زنده).
 *  ۲۰ دسامبر — رندر با همان گریدِ برندهٔ نردبان مقیاس می‌شود. */
export async function renderForecastGif(date: TripleDate, data: ForecastFramesData): Promise<ForecastGif | null> {
  try {
    const { frames, times } = data;
    const gridStep = data.gridStep;
    if (frames.length < 3) return null;
    const sharp = (await import('sharp')).default;
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    // برچسب‌ها با عرض واقعی اندازه‌گیری‌شده (یک بار برای همهٔ فریم‌ها) + لایهٔ نام
    // استان‌ها درون قلمرو خویش (خواستهٔ ۴ دسامبر) — همین چینش مراکز در هر دو لایه
    const capsPlaced = await placeCapitalLabelsMeasured().catch(() => placeCapitalLabels());
    const capsBlock = capitalsSvg(capsPlaced);
    const provBlock = await provinceNamesSvgMeasured(capsPlaced).catch(() => '');
    // ── کیفیت (خواستهٔ ۲۵ نوامبر: «عکسها کیفیتشون کمه») — فریم‌ها یک بار ساخته می‌شوند و
    //    انکود در بزرگ‌ترین تراکمِ ممکن (۲× → ۱٫۵× → ۱×) تکرار می‌شود تا حجم گیف در سقف
    //    ۸MB بماند: نقشهٔ استان‌ها/متن برداری است؛ ۲× واقعاً شارپ‌تر است؛ ۲۵فریمِ ۲× اگر
    //    سنگین بود ۱٫۵× می‌نشیند (گیف پیشین ۲.۳MB در ۱× → ~۵.۲MB در ۱٫۵×). ──
    const frameSvgs: string[] = [];
    for (let i = 0; i < FORECAST_STEPS.length; i++) {
      const cells = frames[i];
      if (!cells || cells.length < 10) continue;
      const t = FORECAST_STEPS[i]!;
      frameSvgs.push(makeForecastFrameSvg(date, cells, frameClockFromTimes(times, t), stepLabelFa(t), capsBlock, provBlock, gridStep));
    }
    if (frameSvgs.length < 3) return null;
    const encodeAt = async (density: number): Promise<ForecastGif | null> => {
      try {
        const encoder = GIFEncoder();
        for (let i = 0; i < frameSvgs.length; i++) {
          const { data, info } = await sharp(Buffer.from(frameSvgs[i]!), { density }).raw().toBuffer({ resolveWithObject: true });
          const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          const palette = quantize(u8, 256);
          const index = applyPalette(u8, palette);
          encoder.writeFrame(index, info.width, info.height, { palette, delay: i === frameSvgs.length - 1 ? FORECAST_LAST_DELAY_MS : FORECAST_FRAME_DELAY_MS });
        }
        encoder.finish();
        const gif = Buffer.from(encoder.bytes());
        if (gif.length < 10_000 || gif.length > FORECAST_GIF_MAX_BYTES) return null;
        if (gif.slice(0, 3).toString('latin1') !== 'GIF') return null;
        return { gif, width: Math.round(FRAME_W * (density / 72)), height: Math.round(TOTAL_H * (density / 72)) };
      } catch {
        return null;
      }
    };
    // پلهٔ آغازین بر پایهٔ شمار فریم: ≤۱۰ فریم از ۲×؛ ۲۵فریمیِ ۲× همیشه از سقف ۸MB
    // می‌گذرد — مستقیم از ۱٫۵× شروع می‌کند و انکودِ محکوم‌به‌شکست و ~۴۵ ثانیه CPU
    // بیهوده صرف نمی‌شود. (۲۵ دسامبر: FRAME_W = نقشه + پنل راهنما کنار نقشه.)
    const startDensity = frameSvgs.length >= 15 ? DENSITY_15X : renderGifDensityFor(FRAME_W, TOTAL_H);
    const densities = [...new Set([startDensity, DENSITY_15X, DENSITY_1X])];
    for (const density of densities) {
      const out = await encodeAt(density);
      if (out) return { ...out, gridStep };
    }
    return null;
  } catch {
    return null;
  }
}

/** گیف زنده — واکشی + رندر (مسیر پیشین؛ شبِ بدون کش یا کشِ کهنه). */
export async function fetchForecastGif(date: TripleDate, timeoutMs = 25_000): Promise<ForecastGif | null> {
  const data = await fetchForecastFramesData(date, timeoutMs, 25).catch(() => null);
  if (!data) return null;
  return renderForecastGif(date, data);
}

// ---------- کش صبحگاهی رادار — ۳۱ دسامبر ۲۰۲۶ ----------
// ریشهٔ باقی‌ماندهٔ «رادار نیست»: سهمیهٔ روزانهٔ Open-Meteo به‌ازای IP است و در ۲۱:۳۰ تهران
// (۱۸:۰۰ UTC — میانهٔ روز سهمیه) روی IP مشترکِ رانرها تمام است؛ هر تلاشِ شبانه ۴۲۹ است.
// راه‌حل: پیش‌واکشی در پنجرهٔ تازهٔ سهمیه (۰۴:۰۰–۰۶:۳۰ تهران = ۰۰:۳۰–۰۳:۰۰ UTC، کمتر از
// سه ساعت پس از ریستِ ۰۰:۰۰ UTC) — دادهٔ ۴۸ساعتهٔ گرید گرفته و برش‌خورده از ساعت اسلات
// (۲۱:۰۰ همان روز) در فایل کنار state (روی bot-state، مثل send-audit) می‌ماند؛ شبِ ۲۱:۳۰
// گیف از کش رندر می‌شود (بدون هیچ درخواست به Open-Meteo) و رادارِ اصلیِ پیش‌بینی برمی‌گردد.
// کشِ کهنه/نبود → مسیر زندهٔ سهمیه‌آگاه → پشتیبان ماهواره‌ای.

/** قالب کش — فشرده: نقاط یک‌بار + سه‌تایی [بارش، برف، ابر] برای هر فریم/نقطه */
export interface RadarCacheData {
  v: 1;
  dateKey: string;
  madeAt: number;
  gridStep: number;
  times: string[];
  pts: Array<[number, number]>;
  samples: number[][][];
}

/** نام فایل کش از مسیر state — bot/state.json → bot/radar-cache.json. خالص. */
export function radarCachePathFor(statePath: string): string {
  const slash = statePath.lastIndexOf('/');
  return `${slash >= 0 ? statePath.slice(0, slash + 1) : ''}radar-cache.json`;
}

/** برش فریم‌ها از «ساعت اسلات» همان روز — خالص؛ نبود ساعت → null.
 *  پیش‌واکشی صبح ۴۸ فریم می‌دهد؛ شب فقط ۲۵ فریم از ساعت اسلات (۲۱:۰۰) به بعد لازم است. */
export function sliceFramesFromSlot(data: ForecastFramesData, dateKey: string, slotHHMM: string): ForecastFramesData | null {
  const hh = Number(slotHHMM.slice(0, 2));
  if (!Number.isFinite(hh)) return null;
  const idx = data.times.findIndex((t) => t.startsWith(dateKey) && Number(t.slice(11, 13)) >= hh);
  if (idx < 0) return null;
  const times = data.times.slice(idx, idx + FORECAST_STEPS.length);
  const frames = data.frames.slice(idx, idx + FORECAST_STEPS.length);
  if (frames.length < 3 || frames.length !== times.length) return null;
  return { frames, times, gridStep: data.gridStep };
}

/** فشرده‌سازی فریم‌ها برای کش — خالص؛ گردکردن نیم‌میلی‌متری/ابر صحیح */
export function compactRadarCache(data: ForecastFramesData, dateKey: string, madeAt = Date.now()): RadarCacheData | null {
  const f0 = data.frames[0];
  if (!f0 || f0.length < 20 || data.frames.length < 3) return null;
  const pts = f0.map((c) => [Number(c.lat.toFixed(2)), Number(c.lon.toFixed(2))] as [number, number]);
  const samples = data.frames.map((frame) => frame.map((c) => [
    Number((c.cur.precipitation ?? 0).toFixed(2)),
    Number((c.cur.snowfall ?? 0).toFixed(2)),
    Math.round(c.cur.cloudCover ?? 0),
  ]));
  return { v: 1, dateKey, madeAt, gridStep: data.gridStep, times: data.times, pts, samples };
}

/** بازگشایی کش به فریم‌های رندر — خالص. */
export function expandRadarCache(cache: RadarCacheData): ForecastFramesData {
  const frames = cache.samples.map((frame) => frame.map((s, i): RadarCell => {
    const pt = cache.pts[i]!;
    const precip = s[0] ?? 0;
    const snow = s[1] ?? 0;
    return { lat: pt[0], lon: pt[1], cur: { precipitation: precip, rain: Math.max(0, precip - snow), snowfall: snow, cloudCover: s[2] ?? 0 }, fc: null };
  }));
  return { frames, times: cache.times, gridStep: cache.gridStep };
}

/** خواندن کش برای «همین امروز» — کهنه/خراب/روز دیگر → null.
 *  ۱ ژانویه ۲۰۲۷ — سقف تازگی ۲۲h → ۲۵h: پیش‌واکشیِ «پس از اسلات» برای اسلات فردا نوشته میشود و
 *  در ۲۱:۳۰ فردا ~۲۳٫۵ ساعت عمر دارد؛ ۲۲h آن را بی‌دلیل دور می‌ریخت. */
export function readRadarCache(statePath: string, dateKey: string, nowMs = Date.now(), maxAgeMs = 25 * 3600_000): ForecastFramesData | null {
  try {
    const raw = readFileSync(radarCachePathFor(statePath), 'utf8');
    const c = JSON.parse(raw) as RadarCacheData;
    if (c.v !== 1 || c.dateKey !== dateKey) return null;
    if (!Array.isArray(c.samples) || c.samples.length < 3) return null;
    if (nowMs - (c.madeAt ?? 0) > maxAgeMs) return null;
    return expandRadarCache(c);
  } catch {
    return null;
  }
}

/** نوشتن اتمیک کش — tmp+rename؛ هرگز جریان را نمی‌شکند. */
export function writeRadarCache(statePath: string, cache: RadarCacheData): boolean {
  try {
    const path = radarCachePathFor(statePath);
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, JSON.stringify(cache), 'utf8');
    renameSync(tmp, path);
    return true;
  } catch {
    return false;
  }
}

/** هدف پیش‌واکشی — تابع خالص تست‌پذیر (۱ ژانویه ۲۰۲۷، ممیزی ۳۱ دسامبر):
 *  پیش از اسلات → کش برای اسلات همین امروز؛ پس از اسلات → کش برای اسلات فردا.
 *  (پنجرهٔ ثابت صبحگاهی ۰۴:۰۰–۰۶:۳۰ هرگز موفق نشد: سهمیهٔ Open-Meteo پنجرهٔ غلتان ۲۴ساعته دارد
 *  و استخر IP رانرها پیوسته تخلیه میشود — کاوش ۰۴:۰۱ تهران هم باقی‌مانده ۰ دید.)
 *  ورودی نامعتبر (ساعت/کلید بد) → null (پیش‌واکشی خاموش). */
export function radarPrefetchTargetKey(dateKey: string, hhmm: string, slotHHMM: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^\d{2}:\d{2}/.test(hhmm || '') || !/^\d{2}:\d{2}/.test(slotHHMM || '')) return null;
  const hh = Number(hhmm.slice(0, 2)), mm = Number(hhmm.slice(3, 5));
  const sh = Number(slotHHMM.slice(0, 2)), sm = Number(slotHHMM.slice(3, 5));
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || !Number.isFinite(sh) || !Number.isFinite(sm)) return null;
  const before = hh * 60 + mm < sh * 60 + sm;
  const [y, m, d] = dateKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + (before ? 0 : 1)));
  const yy = t.getUTCFullYear();
  const mm2 = String(t.getUTCMonth() + 1).padStart(2, '0');
  const dd2 = String(t.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm2}-${dd2}`;
}
