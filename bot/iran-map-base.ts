/**
 * زیرساخت نقشهٔ ایران برای گیف‌های هواشناسی — خواستهٔ کاربر ۲۴ نوامبر ۲۰۲۶:
 * «اسامی مرکز شهرها داخل حیطه هر استان قرار داده بشه طوری که بهم نخورن» +
 * «خیلی خفن از یه سایت هواشناسی که مدل پیشبینی ۲۴ ساعته رو داده کپیش کنی یا گیف
 *  متحرکش رو بزاری که بهتره».
 *
 *  → تصویرسازی وب‌مرکاتور (همان تصویر کاشی‌های رادار RainViewer — سازگار با گیف رادار)؛
 *  → مرز استان‌ها از Natural Earth 10m admin-1 (مالکیت عمومی — bot/iran-provinces.ts)؛
 *  → ۳۱ مرکز استان با نشان نقطه و برچسب «بدون هم‌پوشانی» (الگوریتم جابه‌جایی حریصانه)؛
 *  → مرز کشور از bot/iran-radar.ts (IRAN_RINGS) برای clip لایهٔ داده.
 * همهٔ توابع خالص و تست‌پذیرند؛ فقط هندسه و رشتهٔ SVG.
 */
import { IRAN_RINGS, IRAN_SEAS } from './iran-radar';
import { IRAN_PROVINCES } from './iran-provinces';

// ---------- هندسهٔ بوم (وب‌مرکاتور) ----------

export const MAP_W = 1240;
/** جعبهٔ جغرافیایی — خواستهٔ ۲ ژانویهٔ ۲۰۲۷: «پوشش کامل نیست خصوصا سمت خلیج فارس و
 *  دریای عمان قطع شده تصویر». پیشین (lon ۴۳–۶۴ / lat ۲۴–۴۱) آب‌های جنوب را در لبهٔ قاب
 *  می‌بُرید: دریای عمان در لبهٔ شرق (۶۴) و جنوب (۲۴) قطع می‌شد و خلیج فارس نیمهٔ
 *  جنوبی‌اش (سواحل امارات) بیرون می‌ماند. اکنون lat ۲۲٫۰ (پایین‌تر از رأس الحد عمان —
 *  آب‌ها با حاشیهٔ امن از لبهٔ پایین جدا می‌شوند) و lon ۶۷٫۴۸ (تا دماغهٔ کراچی — پهنهٔ
 *  کامل هر دو آب). دقت هزینهٔ کاشی: در z=6 همان بازهٔ کاشی قبلی (x ۳۹–۴۳ / y ۲۳–۲۷)
 *  می‌ماند — واکشی رادار گران‌تر نمی‌شود. */
export const MERC_BBOX = { minLat: 22.0, maxLat: 41, minLon: 43, maxLon: 67.48 } as const;
/** حاشیهٔ داخلی نقشه — کادر پروجکشن دقیقاً [MARGIN .. W−MARGIN] × [MARGIN .. H−MARGIN] است؛
 *  ممیزی ۲۷ نوامبر صادر شد تا گیف رادار تصویر رادار را در «همان» کادر بچیند (پیش‌تر تصویر
 *  تمام‌بوم کشیده می‌شد و لکه‌های بارش تا ۱۲px از مرز استان‌ها جابه‌جا می‌افتاد). */
export const MARGIN = 6;

/** عرض جغرافیایی → y مرکاتور (رادیان‌نما) — خالص */
function mercY(latDeg: number): number {
  const rad = (latDeg * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

const Y_TOP = mercY(MERC_BBOX.maxLat); // مرکاتورِ شمالِ جعبه (بزرگ‌تر)
const Y_SPAN = Y_TOP - mercY(MERC_BBOX.minLat); // مثبت — شمال→جنوب
const X_SPAN = ((MERC_BBOX.maxLon - MERC_BBOX.minLon) * Math.PI) / 180;

/** ارتفاع بوم — نسبت مرکاتوری واقعی (~۱۰۷۵ برای عرض ۱۱۰۰) */
export const MAP_H = Math.round(((MAP_W - MARGIN * 2) * Y_SPAN) / X_SPAN) + MARGIN * 2;

/** lon/lat → پیکسل بوم (بالا=شمال). خالص تست‌پذیر. */
export function mercProject(lon: number, lat: number): [number, number] {
  const x = MARGIN + (((lon - MERC_BBOX.minLon) * Math.PI) / 180 / X_SPAN) * (MAP_W - MARGIN * 2);
  const y = MARGIN + ((Y_TOP - mercY(lat)) / Y_SPAN) * (MAP_H - MARGIN * 2);
  return [x, y];
}

// ---------- مراکز استان‌ها — ۳۱ استان (مختصات جغرافیایی مرجع) ----------

export interface ProvinceCap {
  name: string;
  province: string;
  lat: number;
  lon: number;
  /** شهرهای بزرگ/شلوغ ناحیهٔ مرکزی — اولویت در چینش برچسب */
  big?: boolean;
}

export const PROVINCE_CAPS: ProvinceCap[] = [
  { name: 'تهران', province: 'تهران', lat: 35.689, lon: 51.389, big: true },
  { name: 'مشهد', province: 'خراسان رضوی', lat: 36.297, lon: 59.607, big: true },
  { name: 'اصفهان', province: 'اصفهان', lat: 32.654, lon: 51.666, big: true },
  { name: 'شیراز', province: 'فارس', lat: 29.592, lon: 52.584, big: true },
  { name: 'تبریز', province: 'آذربایجان شرقی', lat: 38.08, lon: 46.292, big: true },
  { name: 'کرج', province: 'البرز', lat: 35.84, lon: 50.939, big: true },
  { name: 'اهواز', province: 'خوزستان', lat: 31.318, lon: 48.671 },
  { name: 'قم', province: 'قم', lat: 34.642, lon: 50.874, big: true },
  { name: 'کرمان', province: 'کرمان', lat: 30.284, lon: 57.083 },
  { name: 'یزد', province: 'یزد', lat: 31.897, lon: 54.357 },
  { name: 'ارومیه', province: 'آذربایجان غربی', lat: 37.553, lon: 45.076 },
  { name: 'رشت', province: 'گیلان', lat: 37.281, lon: 49.583 },
  { name: 'زاهدان', province: 'سیستان و بلوچستان', lat: 29.496, lon: 60.862 },
  { name: 'کرمانشاه', province: 'کرمانشاه', lat: 34.315, lon: 47.065 },
  { name: 'همدان', province: 'همدان', lat: 34.799, lon: 48.515 },
  { name: 'اردبیل', province: 'اردبیل', lat: 38.25, lon: 48.293 },
  { name: 'بندرعباس', province: 'هرمزگان', lat: 27.183, lon: 56.267 },
  { name: 'اراک', province: 'مرکزی', lat: 34.092, lon: 49.689 },
  { name: 'ساری', province: 'مازندران', lat: 36.563, lon: 53.06 },
  { name: 'سنندج', province: 'کردستان', lat: 35.322, lon: 46.986 },
  { name: 'بیرجند', province: 'خراسان جنوبی', lat: 32.866, lon: 59.221 },
  { name: 'گرگان', province: 'گلستان', lat: 36.843, lon: 54.445 },
  { name: 'خرم‌آباد', province: 'لرستان', lat: 33.488, lon: 48.356 },
  { name: 'زنجان', province: 'زنجان', lat: 36.678, lon: 48.479 },
  { name: 'قزوین', province: 'قزوین', lat: 36.269, lon: 50.005 },
  { name: 'بوشهر', province: 'بوشهر', lat: 28.923, lon: 50.82 },
  { name: 'شهرکرد', province: 'چهارمحال و بختیاری', lat: 32.329, lon: 50.863 },
  { name: 'بجنورد', province: 'خراسان شمالی', lat: 37.471, lon: 57.329 },
  { name: 'ایلام', province: 'ایلام', lat: 33.637, lon: 46.423 },
  { name: 'یاسوج', province: 'کهگیلویه و بویراحمد', lat: 30.668, lon: 51.588 },
  { name: 'سمنان', province: 'سمنان', lat: 35.573, lon: 53.4 },
];

// ---------- چینش برچسب بدون هم‌پوشانی — خالص و تست‌پذیر ----------

export interface PlacedLabel {
  cap: ProvinceCap;
  x: number;
  y: number;
  /** x نقطهٔ نشان (نقطهٔ مرکز استان) */
  dotX: number;
  dotY: number;
  anchor: 'start' | 'middle' | 'end';
  /** تخمین عرض برچسب برای برخورد */
  w: number;
  forced?: boolean;
}

/** تخمین عرض متن فارسی (فونت ۱۷) — نویسه‌های فارسی ~۹px + حاشیه. خالص. */
export function estLabelWidth(name: string): number {
  return (name || '').length * 9.4 + 6;
}

// ---------- احاطهٔ برچسب درون استان خویش — خواستهٔ کاربر ۲۵ نوامبر ۲۰۲۶: ----------
// «اسم برخی استانها درست نیست و داخل مرز هر استان هم نیست» — علت: جابه‌جایی حریصانه
// فقط از برخورد برچسب‌ها جلوگیری می‌کرد و برچسب می‌توانست تا ±۵۲px از نشان دور شود و
// در استان همسایه بیفتد (نام «غلط» در حیطهٔ استان دیگر). حالا جعبهٔ برچسب باید
// درون مضلع استان خودش بماند (تست نقطه‌درمضلع — ray casting).

/** کش چندضلعی‌های استان‌ها در مختصات پیکسلی (تنبل) */
let POLY_CACHE: Map<string, Array<Array<[number, number]>>> | null = null;
function provincePolys(): Map<string, Array<Array<[number, number]>>> {
  if (!POLY_CACHE) {
    POLY_CACHE = new Map();
    for (const p of IRAN_PROVINCES) {
      POLY_CACHE.set(p.nameFa, p.rings.map((r) => r.map(([lon, lat]) => mercProject(lon, lat) as [number, number])));
    }
  }
  return POLY_CACHE;
}

/** نقطه در مضلع (ray casting) — خالص و تست‌پذیر */
export function pointInPolygon(x: number, y: number, poly: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]![0]!, yi = poly[i]![1]!;
    const xj = poly[j]![0]!, yj = poly[j]![1]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** جعبهٔ برچسب درون استان؟ — سخت: مرکز + ۴ گوشه همه درون «یک» حلقهٔ همان استان */
function boxInsideProvinceStrict(box: { x: number; y: number; w: number; h: number }, polys: Array<Array<[number, number]>>): boolean {
  const pts: Array<[number, number]> = [
    [box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h],
    [box.x + box.w / 2, box.y + box.h / 2],
  ];
  return polys.some((poly) => pts.every(([px, py]) => pointInPolygon(px, py, poly)));
}

/** نرم: فقط مرکز جعبه درون یکی از حلقه‌های استان — پلهٔ دوم برای استان‌های کوچک */
function boxInsideProvinceLoose(box: { x: number; y: number; w: number; h: number }, polys: Array<Array<[number, number]>>): boolean {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return polys.some((poly) => pointInPolygon(cx, cy, poly));
}

/** آیا دو جعبه (با بالشتک ۳px) برخورد دارند؟ — خالص */
function boxesHit(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  const pad = 3;
  return Math.abs(a.x + a.w / 2 - (b.x + b.w / 2)) < (a.w + b.w) / 2 + pad
    && Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) < (a.h + b.h) / 2 + pad;
}

/** مساحت پیکسلی استان (بزرگ‌ترین حلقه، shoelace) — برای اولویت استان‌های تنگ‌تر */
function provincePixelArea(nameFa: string): number {
  const polys = provincePolys().get(nameFa) || [];
  let best = 0;
  for (const poly of polys) {
    let s = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      s += poly[j]![0]! * poly[i]![1]! - poly[i]![0]! * poly[j]![1]!;
    }
    const a = Math.abs(s) / 2;
    if (a > best) best = a;
  }
  return best;
}

/** یک چینش کامل با ترتیب مشخص — سه پلهٔ سخت‌گیری برای هر مرکز:
 *  ۱) بی‌برخورد + کاملاً درون استان خویش؛ ۲) بی‌برخورد + مرکز جعبه درون استان؛
 *  ۳) ناگزیر — بی‌برخوردِ نزدیک‌ترین (forced). خالص. */
function placeWithOrder(caps: ProvinceCap[], order: ProvinceCap[], widthOf: (name: string) => number): PlacedLabel[] {
  const polysOf = provincePolys();
  const placed: PlacedLabel[] = [];
  // کاندیدها: نزدیک به دور (dx از نشان، dy، anchor) — متن کنار/بالا/پایینِ نشان
  const CANDS: Array<{ dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = [
    { dx: -10, dy: -16, anchor: 'end' }, // بالای نشان، متن به چپ پایان می‌یابد
    { dx: 10, dy: -16, anchor: 'start' }, // بالای نشان، به راست
    { dx: -10, dy: 20, anchor: 'end' }, // پایین نشان
    { dx: 10, dy: 20, anchor: 'start' },
    { dx: 0, dy: -30, anchor: 'middle' }, // بالاتر وسط
    { dx: 0, dy: 34, anchor: 'middle' }, // پایین‌تر وسط
    { dx: -12, dy: 3, anchor: 'end' }, // هم‌سطح نشان
    { dx: 12, dy: 3, anchor: 'start' },
    { dx: 0, dy: -48, anchor: 'middle' },
    { dx: 0, dy: 52, anchor: 'middle' },
    { dx: -24, dy: -16, anchor: 'end' },
    { dx: 24, dy: -16, anchor: 'start' },
    { dx: -24, dy: 20, anchor: 'end' },
    { dx: 24, dy: 20, anchor: 'start' },
    { dx: -26, dy: 3, anchor: 'end' },
    { dx: 26, dy: 3, anchor: 'start' },
    { dx: 0, dy: -66, anchor: 'middle' },
    { dx: 0, dy: 70, anchor: 'middle' },
    { dx: -42, dy: 3, anchor: 'end' },
    { dx: 42, dy: 3, anchor: 'start' },
  ];
  for (const cap of order) {
    const [dotX, dotY] = mercProject(cap.lon, cap.lat);
    const w = widthOf(cap.name);
    const polys = polysOf.get(cap.province) || [];
    // ارزیابی هر کاندید — بالاترین پلهٔ ممکن
    let best: { c: (typeof CANDS)[number]; x: number; y: number; tier: number } | null = null;
    for (const c of CANDS) {
      const cx = c.anchor === 'end' ? dotX + c.dx - w / 2 : c.anchor === 'start' ? dotX + c.dx + w / 2 : dotX + c.dx;
      const cy = dotY + c.dy;
      const box = { x: cx - w / 2, y: cy - 11, w, h: 22 };
      if (box.x < 4 || box.x + box.w > MAP_W - 4 || box.y < 4 || box.y + box.h > MAP_H - 4) continue;
      if (placed.some((p) => boxesHit(box, { x: p.x - p.w / 2, y: p.y - 11, w: p.w, h: 22 }))) continue;
      const tier = boxInsideProvinceStrict(box, polys) ? 1 : boxInsideProvinceLoose(box, polys) ? 2 : 3;
      if (!best || tier < best.tier) {
        best = { c, x: cx, y: cy, tier };
        if (tier === 1) break; // بهترین ممکن — همین
      }
    }
    if (!best) {
      // بدترین حالت — بالای نشان با anchor وسط (تحمیلی؛ رخداد نادر)
      placed.push({ cap, x: dotX, y: dotY - 30, dotX, dotY, anchor: 'middle', w, forced: true });
      continue;
    }
    placed.push({ cap, x: best.x, y: best.y, dotX, dotY, anchor: best.c.anchor, w, forced: best.tier === 3 ? true : undefined });
  }
  return placed;
}

/** چینش برچسب مراکز استان — دو ترتیب آزموده می‌شود و بهترین (کمترین «تحمیلی») برمی‌گردد:
 *  ۱) استان‌های تنگ‌تر (مساحت کمتر) اول — قم/البرز/قزوین/تهران جای خود را زودتر می‌گیرند
 *     و استان‌های پهناور بعداً حول آن‌ها جا می‌شوند (اصلاح تداخل زنجان/کرج/قزوین — ۲۵ نوامبر)؛
 *  ۲) ترتیب قدیمی «بزرگ‌ها اول» — پشتیبان.
 *  widthOf اختیاری: عرض واقعی هر نام (اندازه‌گیری رندر — measureLabelWidths)؛
 *  پیش‌فرض تخمین estLabelWidth. خروجی همیشه برای همهٔ ۳۱ مرکز جا دارد. خالص تست‌پذیر. */
export function placeCapitalLabels(caps: ProvinceCap[] = [...PROVINCE_CAPS], widthOf: (name: string) => number = estLabelWidth): PlacedLabel[] {
  const crampedFirst = [...caps].sort((a, b) => provincePixelArea(a.province) - provincePixelArea(b.province));
  const best = placeWithOrder(caps, crampedFirst, widthOf);
  if (!best.some((p) => p.forced)) return best;
  const bigFirst = [...caps].sort((a, b) => (b.big ? 1 : 0) - (a.big ? 1 : 0));
  const alt = placeWithOrder(caps, bigFirst, widthOf);
  const forcedBest = best.filter((p) => p.forced).length;
  const forcedAlt = alt.filter((p) => p.forced).length;
  return forcedAlt < forcedBest ? alt : best;
}

// ---------- اندازه‌گیری واقعی عرض برچسب‌ها — چون تخمین طول×۹٫۴ با عرض رندر واقعی
// (شکل حروف/فونت موجود در محیط) تا ±۳۰٪ فاصله دارد (یافتهٔ ۲۵ نوامبر: ایلام ۳۵px واقعی
// در برابر ۵۳ تخمینی) و کادر برخورد ناهم‌مکان با متن رندرشده، مرکزِ چند برچسب بیرون
// استان خویش می‌افتاد. راه‌حل: همهٔ نام‌ها را «همان‌جا که رندر می‌شود» یک‌بار با sharp
// اندازه می‌گیریم و عرض واقعی (+۸px هالهٔ stroke=۳) به چینش می‌دهیم. شکست اندازه‌گیری →
// بازگشت به تخمین (همان رفتار قبلی). کش ماژولی — در هر فرایند فقط یک رندر کوچک.

/** کش هر اندازهٔ فونت → نام → عرض (برچسب مرکز ۱۷ / نام استان ۱۵ و ۱۳) */
const WIDTH_CACHES = new Map<number, Map<string, number>>();

/** اندازه‌گیری عرض واقعی نام‌ها با رندر یک SVG خطی — خروجی: نام → عرض px (+هالهٔ stroke).
 *  fontPx: اندازهٔ فونتی که برچسب با آن رندر می‌شود (پیش‌فرض ۱۷ = مراکز استان). */
export async function measureLabelWidths(names: string[], fontPx = 17): Promise<Map<string, number>> {
  if (!names.length) return new Map<string, number>();
  const cached = WIDTH_CACHES.get(fontPx);
  if (cached) return cached;
  try {
    const sharp = (await import('sharp')).default;
    const ROW = Math.max(34, Math.round(fontPx * 2));
    const W = Math.max(400, fontPx * 26);
    const MID = W / 2;
    const rows = names
      .map((n, i) => `<text x="${MID}" y="${i * ROW + 24}" font-family="${FONT_FA}" font-size="${fontPx}" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(esc(n))}</text>`)
      .join('\n  ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${names.length * ROW}"><rect width="${W}" height="${names.length * ROW}" fill="#000000"/>\n  ${rows}\n</svg>`;
    const { data, info } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
    const map = new Map<string, number>();
    names.forEach((n, i) => {
      const yA = i * ROW;
      const yB = Math.min(info.height, (i + 1) * ROW);
      let x0 = W;
      let x1 = -1;
      for (let y = yA; y < yB; y++) {
        for (let x = 0; x < W; x++) {
          const idx = (y * W + x) * info.channels;
          if (data[idx]! > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
        }
      }
      // پهنای هالهٔ تیره متن — هم‌مقیاس با فونت (۱۷ → ~۸px از دو طرف)
      const halo = Math.round(fontPx * 0.47);
      if (x1 >= x0 && x1 >= 0) map.set(n, x1 - x0 + 1 + halo); // +هالهٔ stroke از دو طرف
    });
    if (map.size === names.length) {
      WIDTH_CACHES.set(fontPx, map);
      return map;
    }
    return new Map();
  } catch {
    return new Map();
  }
}

/** چینش مراکز استان با «عرض واقعی اندازه‌گیری‌شده» — شکست اندازه‌گیری → چینش تخمینی.
 *  جدا از رندر تا چینش نام استان‌ها هم دقیقاً همین برچسب‌ها را رعایت کند. */
export async function placeCapitalLabelsMeasured(): Promise<PlacedLabel[]> {
  const m = await measureLabelWidths(PROVINCE_CAPS.map((c) => c.name));
  const widthOf = (n: string) => m.get(n) ?? estLabelWidth(n);
  return placeCapitalLabels([...PROVINCE_CAPS], widthOf);
}

/** برچسب مراکز استان با «عرض واقعی اندازه‌گیری‌شده» — نسخهٔ async برای خط تولید؛
 *  در صورت شکست اندازه‌گیری، همان چینش تخمینی (رفتار قبلی). */
export async function capitalsSvgMeasured(): Promise<string> {
  return capitalsSvg(await placeCapitalLabelsMeasured());
}

// ---------- SVG — خالص ----------

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

const FONT_FA = "'B Nazanin', Vazirmatn, sans-serif";

function ringPath(ring: Array<[number, number]>): string {
  return ring
    .map(([lon, lat], i) => {
      const [x, y] = mercProject(lon, lat);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ') + ' Z';
}

/** پرکردن ملایم استان‌ها — دو ته‌رنگ یک‌نواخت برای تمایز «حیطهٔ هر استان». خالص. */
export function provinceFillsSvg(): string {
  return IRAN_PROVINCES
    .map((p, i) => {
      const fill = i % 2 === 0 ? '#122b46' : '#102540';
      return p.rings.map((r) => `<path d="${ringPath(r)}" fill="${fill}"/>`).join('');
    })
    .join('\n  ');
}

/** مرز استان‌ها — خط ظریف آبی. خالص. */
export function provinceBordersSvg(): string {
  return IRAN_PROVINCES
    .map((p) => p.rings.map((r) => `<path d="${ringPath(r)}" fill="none" stroke="#2b5d8a" stroke-width="1.1" stroke-opacity="0.85"/>`).join(''))
    .join('\n  ');
}

/** مرز کشور (IRAN_RINGS) — خط پررنگ‌تر. خالص. */
export function iranOutlineSvg(): string {
  return IRAN_RINGS.map((r) => `<path d="${ringPath(r)}" fill="none" stroke="#3f83c0" stroke-width="2.2"/>`).join('\n  ');
}

/** مسیر کلیپ مرز کشور — لایهٔ داده هرگز از خاک بیرون نمی‌زند. خالص. */
export function iranMapClipPath(id = 'iranClip'): string {
  const d = IRAN_RINGS.map((r) => ringPath(r)).join(' ');
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
}

/** مسیر کلیپ «خاک + آب‌های پیرامون» — خواستهٔ ۱۴ دسامبر: کاربر رادار را «کاملاً خالی از
 *  ابر و بارندگی» دید و «دریای عمان داخل تصویر نیست!» — لایهٔ بارشِ رادار/پیش‌بینی پیش‌تر
 *  فقط روی خاک ایران کلیپ می‌شد؛ بارشِ روی خلیج فارس، دریای عمان و خزر نامرئی بود و آب‌های
 *  جنوب‌شرق اصلاً رسم نمی‌شدند. حالا رادار روی آب‌های ایران هم دیده می‌شود — خاک بیرون
 *  (عراق/عربستان/ترکیه/افغانستان) همچنان مرئی نیست («فقط ایران» + آب‌هایش). خالص. */
export function iranPlusSeasClipPath(id = 'iranSeaClip'): string {
  const d = [...IRAN_RINGS, ...IRAN_SEAS].map((r) => ringPath(r)).join(' ');
  return `<clipPath id="${id}"><path d="${d}" fill-rule="evenodd"/></clipPath>`;
}

/** آب‌های پیرامون — خلیج فارس، دریای عمان (۱۴ دسامبر) و دریای خزر؛ زیر خاک. خالص. */
export function seasSvg(): string {
  return IRAN_SEAS.map((ring) => {
    const d = ring
      .map(([lon, lat], i) => {
        const [x, y] = mercProject(lon, lat);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
    return `<path d="${d} Z" fill="#0f3a5c" stroke="#2f6fa8" stroke-width="1.3" stroke-opacity="0.5"/>`;
  }).join('\n  ');
}

// ---------- نام آب‌ها روی پهنهٔ آب — خواستهٔ ۲ ژانویهٔ ۲۰۲۷: ----------
// «میخوام کلمه خلیج فارس روی بخش آبی جنوب نقش ببنده» — نام هر آب روی خودش، هم‌راستا با
// محور آن آب (خلیج فارس شمال‌غربی→جنوب‌شرقی، دریای عمان/خزر ملایم)؛ متن روشن با هالهٔ
// تیره روی هر رنگ دادهٔ بارش خوانا می‌ماند. خلیج فارس درشت‌تر (خواستهٔ صریح کاربر)؛
// دریای عمان و خزر هم‌سبکِ نقشه‌های حرفه‌ای هواشناسی. خالص و تست‌پذیر.

/** نام آب‌ها — مکان/چرخش/اندازه؛ چرخش = زاویهٔ محور آب روی بوم مرکاتور (درجه، ساعتگرد) */
export const SEA_LABELS: ReadonlyArray<{ name: string; lon: number; lat: number; rotate: number; size: number }> = [
  { name: 'خلیج فارس', lon: 52.9, lat: 26.4, rotate: 29, size: 26 },
  { name: 'دریای عمان', lon: 61.5, lat: 24.3, rotate: 14, size: 22 },
  { name: 'دریای خزر', lon: 51.3, lat: 38.6, rotate: 13, size: 22 },
];

/** لایهٔ نام آب‌ها — متن با هالهٔ تیره روی پهنهٔ آب؛ بالای لایهٔ داده می‌نشیند تا بارش
 *  سنگین نام را نپوشاند (سبک نقشه‌های حرفه‌ای). خالص. */
export function seaLabelsSvg(labels: ReadonlyArray<{ name: string; lon: number; lat: number; rotate: number; size: number }> = SEA_LABELS): string {
  return labels
    .map((l) => {
      const [x, y] = mercProject(l.lon, l.lat);
      const by = (y + l.size * 0.35).toFixed(1); // خط مبنا ≈ مرکز عمودی متن
      const rot = `transform="rotate(${l.rotate} ${x.toFixed(1)} ${y.toFixed(1)})"`;
      const halo = Math.max(1.6, l.size * 0.16).toFixed(1);
      const w = l.size >= 26 ? 700 : 600;
      return `
  <text x="${x.toFixed(1)}" y="${by}" ${rot} font-family="${FONT_FA}" font-size="${l.size}" font-weight="${w}" fill="#0a1c30" stroke="#0a1c30" stroke-width="${halo}" text-anchor="middle" opacity="0.85">${rtl(esc(l.name))}</text>
  <text x="${x.toFixed(1)}" y="${by}" ${rot} font-family="${FONT_FA}" font-size="${l.size}" font-weight="${w}" fill="#86c7ef" text-anchor="middle" opacity="0.96">${rtl(esc(l.name))}</text>`;
    })
    .join('\n  ');
}

/** خطوط راهنمای جغرافیایی هر ۴ درجه — بسیار کم‌رنگ؛ حلقهٔ مرز را از خود جعبه می‌گیرد
 *  (۲ ژانویه — جعبهٔ گسترش‌یافتهٔ آب‌های جنوب). خالص. */
export function graticuleSvg(): string {
  const L: string[] = [];
  for (let lat = 24; lat < MERC_BBOX.maxLat; lat += 4) {
    const [, y] = mercProject(50, lat);
    L.push(`<line x1="0" y1="${y.toFixed(1)}" x2="${MAP_W}" y2="${y.toFixed(1)}" stroke="#1e3d5f" stroke-width="1" opacity="0.45"/>`);
  }
  for (let lon = 44; lon < MERC_BBOX.maxLon; lon += 4) {
    const [x] = mercProject(lon, 35);
    L.push(`<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${MAP_H}" stroke="#1e3d5f" stroke-width="1" opacity="0.45"/>`);
  }
  return L.join('\n  ');
}

/** نشان + برچسب مراکز استان — نقطهٔ روشن + متن با هالهٔ تیره (خوانا روی هر رنگ داده).
 *  نکتهٔ حیاتی (۲۵ نوامبر ۲۰۲۶): آزمایش کنترل‌شده با librsvg نشان داد text-anchor
 *  «start/end» برای متن فارسی RTL همچنان مثل LTR لنگر می‌شود — یعنی متنِ برچسب‌های
 *  end/start به اندازهٔ «یک عرض برچسب» از کادر برخورد دور رندر می‌شد و نام مرکز استان
 *  در استان همسایه می‌افتاد (خواستهٔ کاربر: «اسم برخی استانها درست نیست و داخل مرز هر
 *  استان هم نیست»). راه‌حل قطعی: همهٔ برچسب‌ها text-anchor=middle — متقارن در هر دو
 *  تفسیر RTL/LTR؛ کادر برخورد و متن رندرشده هم‌مکان می‌شوند. خالص. */
export function capitalsSvg(placed: PlacedLabel[] = placeCapitalLabels()): string {
  return placed
    .map((p) => {
      const by = p.y + 6; // خط مبنا = مرکز جعبه + ~۶px (فونت ۱۷)
      return `
  <circle cx="${p.dotX.toFixed(1)}" cy="${p.dotY.toFixed(1)}" r="3.2" fill="#eaf4ff" stroke="#0a1c30" stroke-width="1.2"/>
  <text x="${p.x.toFixed(1)}" y="${by.toFixed(1)}" font-family="${FONT_FA}" font-size="17" font-weight="700" fill="#0a1c30" stroke="#0a1c30" stroke-width="3" text-anchor="middle" opacity="0.9">${rtl(esc(p.cap.name))}</text>
  <text x="${p.x.toFixed(1)}" y="${by.toFixed(1)}" font-family="${FONT_FA}" font-size="17" font-weight="700" fill="#f2f8ff" text-anchor="middle">${rtl(esc(p.cap.name))}</text>`;
    })
    .join('\n  ');
}

// ---------- نام استان‌ها درون قلمرو خویش — خواستهٔ کاربر ۴ دسامبر ۲۰۲۶: ----------
// «اسم هر استان رو هم تا جای ممکن بنداز داخل محدوده ی استان» — لایهٔ دوم برچسب،
// آرام‌تر (فونت کوچک‌تر/محوتر) از مراکز استان؛ جعبهٔ نام باید «کاملاً» درون مضلع
// همان استان بماند و با برچسب مرکز استان و نام استان‌های دیگر برخورد نکند؛
// استان‌هایی که نامشان با برچسب مرکزشان یکی است (تهران/قم/یزد/…) تکرار نمی‌شوند؛
// استان‌های ریز که نمی‌گنجند حذف می‌شوند («تا جای ممکن»).

/** برچسب نام استان — یک یا دو خط (نام‌های مرکب دو خطی می‌شوند تا در استان‌های کشیده جا شوند) */
export interface ProvinceNameLabel {
  name: string;
  /** مرکز جعبهٔ متن */
  x: number;
  y: number;
  w: number;
  size: number;
  /** خطوط رندر — یک یا دو خط */
  lines: string[];
}

/** اندازه‌های فونت نام استان — از بزرگ به کوچک؛ نمی‌گنجد → رد (البرز/چهارمحال/
 *  کهگیلویه ریزترین استان‌های‌اند — «تا جای ممکن») */
export const PROVINCE_NAME_SIZES = [15, 13, 12] as const;

/** چیدمان‌های خطی نام — تک‌خطی + همهٔ شکست‌های دوعبده (نمونه: «خراسان رضوی» →
 *  [«خراسان», «رضوی»])؛ ترتیب: تک‌خطی اول، بعد دوعبدها. خالص تست‌پذیر. */
export function splitNameLines(name: string): string[][] {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length < 2) return [[name]];
  const opts: string[][] = [[name]];
  for (let i = 1; i < words.length; i++) {
    opts.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  }
  return opts;
}

/** مساحت پیکسلی یک حلقه (shoelace) — خالص */
export function ringAreaPixel(poly: Array<[number, number]>): number {
  let s = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    s += poly[j]![0]! * poly[i]![1]! - poly[i]![0]! * poly[j]![1]!;
  }
  return Math.abs(s) / 2;
}

/** فاصلهٔ نقطه تا پاره‌خط — خالص */
export function pointSegDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** مرکز دیدی (pole of inaccessibility) حلقه — نقطه‌ای درون مضلع با بیشترین فاصله
 *  تا مرز؛ جست‌وجوی گرید ۸px روی جعبهٔ محصور. جعبهٔ نام استان را حول همین نقطه
 *  می‌چینیم تا «داخل محدودهٔ استان» بماند. خالص تست‌پذیر. */
export function polyVisualCenter(poly: Array<[number, number]>): [number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return [0, 0];
  const STEP = 8;
  let best: [number, number] = [(minX + maxX) / 2, (minY + maxY) / 2];
  let bestD = -1;
  for (let y = minY + STEP / 2; y <= maxY; y += STEP) {
    for (let x = minX + STEP / 2; x <= maxX; x += STEP) {
      if (!pointInPolygon(x, y, poly)) continue;
      let d = Infinity;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        d = Math.min(d, pointSegDist(x, y, poly[j]![0]!, poly[j]![1]!, poly[i]![0]!, poly[i]![1]!));
        if (d <= bestD) break; // بدتر از بهترینِ فعلی — ادامه بی‌معنی
      }
      if (d > bestD) {
        bestD = d;
        best = [x, y];
      }
    }
  }
  return best;
}

/** کش کاندیدهای داخلی هر حلقه (گام پیش‌فرض ۱۰) — چینش چند اندازه/چیدمان، اسکنِ تکراری بی‌فایده است */
const INTERIOR_CACHE = new WeakMap<object, Array<[number, number, number]>>();
const INTERIOR_CACHE_STEP = 10;

/** نقاط کاندید داخل حلقه — همهٔ نقاط گریدِ درون مضلع با «فاصله تا مرز»، مرتب نزولی.
 *  کاندیدِ نخست همان مرکز دیدی است؛ نقاط بعدی ترتیب «داخلی‌ترین اول» را دارند تا
 *  استان‌هایی که مرکزشان اشغال شده (برچسب مرکز استان) جای دیگری درون قلمرو بیابند.
 *  خالص تست‌پذیر. */
export function interiorCandidates(poly: Array<[number, number]>, step = 10): Array<[number, number, number]> {
  const useCache = step === INTERIOR_CACHE_STEP;
  if (useCache) {
    const cached = INTERIOR_CACHE.get(poly);
    if (cached) return cached;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return [];
  const out: Array<[number, number, number]> = [];
  for (let y = minY + step / 2; y <= maxY; y += step) {
    for (let x = minX + step / 2; x <= maxX; x += step) {
      if (!pointInPolygon(x, y, poly)) continue;
      let d = Infinity;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        d = Math.min(d, pointSegDist(x, y, poly[j]![0]!, poly[j]![1]!, poly[i]![0]!, poly[i]![1]!));
      }
      out.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, d]);
    }
  }
  out.sort((a, b) => b[2]! - a[2]!);
  if (useCache) INTERIOR_CACHE.set(poly, out);
  return out;
}

/** چینش نام استان‌ها درون قلمرو خودشان — «تا جای ممکن»:
 *  برای هر استان (به ترتیب مساحت، تنگ‌ترها اول) جعبهٔ متن را روی کاندیدهای داخلیِ
 *  حلقهٔ بزرگش (داخلی‌ترین نقطه اول — همان مرکز دیدی؛ بعد نقاط بعدی) می‌آزماییم؛
 *  چیدمان تک‌خطی اول، بعد دوخطی (نام‌های مرکب — جعبهٔ مربع‌تر در استان‌های کشیده
 *  جا می‌شود)؛ جعبه باید گوشه‌ها + مرکزش درون همان استان بماند و با برچسب
 *  مراکز استان و نام استان‌های قبلی برخورد نکند. اندازه ۱۵ → ۱۳؛ نمی‌گنجد → حذف.
 *  خالص تست‌پذیر. */
export function placeProvinceNameLabels(
  widthOf: (line: string, size: number) => number,
  caps: PlacedLabel[] = placeCapitalLabels(),
  provinces = IRAN_PROVINCES,
): ProvinceNameLabel[] {
  const placed: ProvinceNameLabel[] = [];
  const polysOf = provincePolys();
  // نام‌هایی که برچسب مرکز استان همین متن را نشان می‌دهد — تکرار لازم نیست
  const capNames = new Set(caps.map((c) => c.cap.name));
  const order = [...provinces].sort((a, b) => provincePixelArea(a.nameFa) - provincePixelArea(b.nameFa));
  for (const prov of order) {
    if (capNames.has(prov.nameFa)) continue; // «قم» مرکز، «قم» استان — یک برچسب کافی است
    const polys = polysOf.get(prov.nameFa) || [];
    if (!polys.length) continue;
    // حلقه‌های قابل‌اتکا (مساحت ≥ ۲۵۰۰px²) به ترتیب بزرگی — کاندیدهای هرکدام جدا
    const rings = polys
      .map((poly) => ({ poly, area: ringAreaPixel(poly) }))
      .filter((r) => r.area >= 2500)
      .sort((a, b) => b.area - a.area);
    if (!rings.length) continue;
    let done = false;
    for (const size of PROVINCE_NAME_SIZES) {
      if (done) break;
      const lineH = Math.round(size * 1.35);
      for (const lines of splitNameLines(prov.nameFa)) {
        if (done) break;
        const w = Math.max(10, ...lines.map((l) => widthOf(l, size)));
        const h = lines.length * lineH;
        for (const { poly } of rings) {
          if (done) break;
          const cands = interiorCandidates(poly, 10);
          for (const [cx, cy, d] of cands) {
            if (d! < h / 2) break; // کاندیدهای بعدی باز هم کنار مرزترند — بی‌فایده
            const box = { x: cx! - w / 2, y: cy! - h / 2, w, h };
            if (box.x < 4 || box.x + box.w > MAP_W - 4 || box.y < 4 || box.y + box.h > MAP_H - 4) continue;
            if (!boxInsideProvinceStrict(box, polys)) continue; // گوشه‌ها + مرکز درون همان استان
            if (caps.some((p) => boxesHit(box, { x: p.x - p.w / 2, y: p.y - 11, w: p.w, h: 22 }))) continue;
            const pH = (p: ProvinceNameLabel) => p.lines.length * Math.round(p.size * 1.35);
            if (placed.some((p) => boxesHit(box, { x: p.x - p.w / 2, y: p.y - pH(p) / 2, w: p.w, h: pH(p) }))) continue;
            placed.push({ name: prov.nameFa, x: cx!, y: cy!, w, size, lines });
            done = true;
            break;
          }
        }
      }
    }
  }
  return placed;
}

/** لایهٔ نام استان‌ها — متن آرام‌تر/ریز‌تر از مراکز استان، هالهٔ تیره، روی لایهٔ مرزها؛
 *  نام‌های مرکب دوخطی با فاصلهٔ خطِ هم‌اندازهٔ فونت. خالص. */
export function provinceNamesSvg(placed: ProvinceNameLabel[]): string {
  return placed
    .map((p) => {
      const lineH = Math.round(p.size * 1.35);
      const halo = Math.max(1.8, p.size * 0.18).toFixed(1);
      const n = p.lines.length;
      const parts = p.lines.map((line, i) => {
        const cy = p.y + (i - (n - 1) / 2) * lineH; // مرکز عمودی خط i
        const by = cy + Math.round(p.size * 0.38); // خط مبنا ≈ مرکز + نیم‌فونت
        return `<text x="${p.x.toFixed(1)}" y="${by.toFixed(1)}" font-family="${FONT_FA}" font-size="${p.size}" font-weight="600" fill="#0a1c30" stroke="#0a1c30" stroke-width="${halo}" text-anchor="middle" opacity="0.92">${rtl(esc(line))}</text>
  <text x="${p.x.toFixed(1)}" y="${by.toFixed(1)}" font-family="${FONT_FA}" font-size="${p.size}" font-weight="600" fill="#a7c6e4" text-anchor="middle" opacity="0.96">${rtl(esc(line))}</text>`;
      });
      return `
  ${parts.join('\n  ')}`;
    })
    .join('\n  ');
}

/** نام استان‌ها با «عرض واقعی اندازه‌گیری‌شده» — نسخهٔ async خط تولید؛ caps اختیاری:
 *  همان چینش مراکزی که رندر می‌شود تا نام استان دقیقاً دور همان برچسب‌ها بچیند.
 *  همهٔ خطوط ممکن (تک‌خطی/دوخطی) در هر دو اندازه اندازه‌گیری می‌شوند. شکست اندازه‌گیری
 *  → تخمین هم‌مقیاس estLabelWidth. */
export async function provinceNamesSvgMeasured(caps?: PlacedLabel[]): Promise<string> {
  const capLabels = caps ?? (await placeCapitalLabelsMeasured().catch(() => placeCapitalLabels()));
  const names = IRAN_PROVINCES.map((p) => p.nameFa).filter((n) => !capLabels.some((c) => c.cap.name === n));
  const lineSet = new Set<string>();
  for (const n of names) for (const ls of splitNameLines(n)) for (const l of ls) lineSet.add(l);
  const lineArr = [...lineSet];
  const m15 = await measureLabelWidths(lineArr, 15);
  const m13 = await measureLabelWidths(lineArr, 13);
  const widthOf = (l: string, size: number) => (size <= 13 ? m13 : m15).get(l) ?? estLabelWidth(l) * (size / 17);
  return provinceNamesSvg(placeProvinceNameLabels(widthOf, capLabels));
}
