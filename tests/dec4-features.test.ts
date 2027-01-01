/**
 * خواستهٔ کاربر ۴ دسامبر ۲۰۲۶ — بازطراحی نقشهٔ رادار هواشناسی (گیف پیش‌بینی ۲۴ساعته):
 *  ۱) «در بخش رادار هر پیکسل رو کوچیک‌تر کن تا نقشه هواشناسی نرم‌تر بشه» — گرید ۰٫۷°→۰٫۴°،
 *     لکه‌های ۴۶/۵۴/۶۲ → ۲۸/۳۴/۴۰، ابری ۶۰→۳۴، آلفای گروهی به‌جای آلفای هرمربع (رفع شطرنجی‌شدن).
 *  ۲) «ساعت رو بزرگ‌تر کن و بیار سمت چپ» — ساعت فونت ۴۰ در سمت چپ سربرگ (کنار عنوان راست)
 *     (۲۵ دسامبر: درشت‌تر شد — فونت ۵۸؛ رنگ‌ها سبز بارش/سفید ابر — خواستهٔ ۲۵ دسامبر).
 *  ۳) «اسم هر استان رو هم تا جای ممکن بنداز داخل محدودهٔ استان» — لایهٔ نام استان‌ها درون
 *     قلمرو خودشان؛ نام‌های مرکب دوخطی؛ بدون هم‌پوشانی با مراکز استان و با هم؛ استان‌هایی که
 *     نامشان = نام مرکزشان تکرار نمی‌شوند؛ ریزترین استان‌ها که نمی‌گنجند حذف می‌شوند.
 * همهٔ تست‌ها خالص‌اند — بدون شبکه.
 */
import { describe, expect, test } from 'bun:test';
import {
  MAP_W, MAP_H, mercProject, pointInPolygon, estLabelWidth,
  placeCapitalLabels, placeProvinceNameLabels, provinceNamesSvg,
  splitNameLines, polyVisualCenter, interiorCandidates, PROVINCE_NAME_SIZES,
} from '../bot/iran-map-base';
import { IRAN_PROVINCES } from '../bot/iran-provinces';
import {
  makeForecastFrameSvg, makeForecastCellsSvg, stepLabelFa, blobRadius, FORECAST_STEPS, FRAME_W,
} from '../bot/forecast-gif';
import { buildIranGrid } from '../bot/iran-radar';
import type { RadarCell } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-04', 'Asia/Tehran', 'umalqura');
const estWidthOf = (l: string, size: number) => estLabelWidth(l) * (size / 17);

/** نقشهٔ چندضلعی پیکسلی استان‌ها — همان ساختار تست nov24 */
const POLYS_OF: Map<string, Array<Array<[number, number]>>> = new Map(
  IRAN_PROVINCES.map((p) => [p.nameFa, p.rings.map((r) => r.map(([lon, lat]) => mercProject(lon, lat) as [number, number]))]),
);

// ---------- (۱) پیکسل‌های ریزتر — نقشهٔ نرم‌تر ----------

describe('پیکسل‌های ریزتر — گرید ۰٫۴° و لکه‌های کوچک‌تر (خواستهٔ ۴ دسامبر)', () => {
  test('گرید ۰٫۴° — ~۳ برابر نقاطِ ۰٫۷°؛ هنوز تکه‌پذیر در ۳۵۰نقطه‌ای', () => {
    const fine = buildIranGrid(0.4);
    const coarse = buildIranGrid(0.7);
    expect(fine.length).toBeGreaterThan(coarse.length * 2.5);
    expect(fine.length).toBeLessThan(coarse.length * 3.5); // ~۹۷۴ در برابر ~۳۱۶
    expect(Math.ceil(fine.length / 350)).toBeLessThanOrEqual(3); // ۳ تکهٔ API
  });

  test('لکه‌ها: ۲۸/۳۴/۴۰ — ریزتر از نسل ۴۶/۵۴/۶۲ و ≥ فاصلهٔ گرید ۰٫۴° (~۲۱px) برای پوشش پیوسته', () => {
    expect(blobRadius(0)).toBe(28);
    expect(blobRadius(1)).toBe(34);
    expect(blobRadius(2)).toBe(40);
    expect(blobRadius(0)).toBeLessThan(46); // هر سطح از نسل پیشین ریزتر است
    // فاصلهٔ افقی گرید: ۲۱° طول روی ~۱۰۸۸px → ~۵۲px/درجه × ۰٫۴ = ~۲۱px
    const spacing = 0.4 * ((MAP_W - 12) / 21);
    expect(blobRadius(0)).toBeGreaterThanOrEqual(spacing); // کم‌بارش هم پیوسته می‌پوشاند
    expect(blobRadius(2)).toBeGreaterThan(blobRadius(1)); // شدید درشت‌تر
  });

  test('آلفای لایه روی گروه است نه هر مربع — هم‌پوشانی‌ها شطرنجی نمی‌شوند', () => {
    const cells: RadarCell[] = [
      { lat: 35.7, lon: 51.4, cur: { precipitation: 2, rain: 2, snowfall: 0 }, fc: null }, // باران
      { lat: 32.6, lon: 51.7, cur: { precipitation: 0, rain: 0, snowfall: 0.9 }, fc: null }, // برف
      { lat: 31.3, lon: 48.7, cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 90 }, fc: null }, // ابری
      { lat: 30.2, lon: 57.1, cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 88 }, fc: null }, // ابری دوم (هم‌پوشان)
    ];
    const svg = makeForecastCellsSvg(cells);
    expect(svg).toContain('#22c55e'); // باران (سبز — خواستهٔ ۲۵ دسامبر)
    expect(svg).toContain('#3b82f6'); // برف
    expect(svg).toContain('#e8f1f8'); // ابری (سفید محو)
    // آلفا فقط روی <g> — هیچ rect خودش opacity ندارد (هم‌پوشانی دوبار آلفا نمی‌گذارد)
    expect(svg).not.toMatch(/<rect[^>]*opacity=/);
    expect(svg).toContain('<g opacity="0.22">'); // لایهٔ ابری
    expect(svg).toContain('<g opacity="0.88">'); // لایهٔ بارش/برف
  });
});

// ---------- (۲) ساعت بزرگ — ۲۵ دسامبر بعدازظهر: بزرگ‌تر (۷۲) و سمت راست ----------

describe('ساعت فریم — درشت‌تر (۷۲ — «ساعت رو بزرگتر کن و ببرش سمت اون ور») و سمت راستِ سربرگ', () => {
  const cells: RadarCell[] = [
    { lat: 35.7, lon: 51.4, cur: { precipitation: 2, rain: 2, snowfall: 0 }, fc: null },
  ];

  test('ساعت با فونت ۷۲ و text-anchor=end در سمت راستِ سربرگ (x=FRAME_W-24) رندر می‌شود', () => {
    const svg = makeForecastFrameSvg(DATE, cells, '۱۸:۰۰', stepLabelFa(3));
    expect(svg).toMatch(new RegExp(`<text x="${FRAME_W - 24}"`)); // لبهٔ راست فریم
    expect(svg).toMatch(/<text x="\d+" y="96" [^>]*font-size="72"[^>]*text-anchor="end">/);
    expect(svg).toContain('ساعت ۱۸:۰۰');
  });

  test('دیگر ساعتِ درشت سمت چپ وجود ندارد — خط ساعت قبلی (فونت ۵۸، سمت چپ) حذف شد', () => {
    const svg = makeForecastFrameSvg(DATE, cells, '۱۸:۰۰', stepLabelFa(0));
    expect(svg).not.toMatch(/font-size="58"[^>]*text-anchor="start"[^>]*>[^<]*ساعت/);
    const big = svg.match(/font-size="72" font-weight="700" fill="#8ef0c0"/);
    expect(big).not.toBeNull();
  });

  test('برچسب گام زمانی زیر ساعت بزرگ (سمت راست) — ردیف راهنماکنار نقشه جایگزین چیپ‌های سربرگ شد', () => {
    const svg = makeForecastFrameSvg(DATE, cells, '۱۸:۰۰', stepLabelFa(7));
    expect(svg).toContain('+۷ ساعت'); // برچسب گام زیر ساعت
    expect(svg).toContain('گام ساعتی تا ۲۴ ساعت');
    // متن راهنمای چپ با فونت ۲۰ از x=24 شروع می‌شود
    expect(svg).toMatch(/<text x="24" y="\d+" font-family="[^"]*" font-size="20" fill="#8fb8d9" text-anchor="start">/);
  });

  test('در نبود ساعت (دادهٔ زمانی نیامد) برچسب گام جای ساعت بزرگ می‌نشیند', () => {
    const svg = makeForecastFrameSvg(DATE, cells, '', stepLabelFa(0));
    expect(svg).toMatch(/font-size="72"[^>]*text-anchor="end">[^<]*همین حالا/);
  });

  test('۲۵ گام ساعتی دست‌نخورده — پیش‌بینی هنوز ۲۴ ساعته است', () => {
    expect(FORECAST_STEPS.length).toBe(25);
    expect(FORECAST_STEPS[24]).toBe(24);
    expect(stepLabelFa(0)).toBe('همین حالا');
  });
});

// ---------- (۳) نام استان‌ها درون قلمرو خویش ----------

describe('نام استان‌ها داخل محدودهٔ استان (خواستهٔ ۴ دسامبر)', () => {
  test('splitNameLines — تک‌خطی + همهٔ شکست‌های دوعبدهٔ نام مرکب', () => {
    expect(splitNameLines('گیلان')).toEqual([['گیلان']]);
    expect(splitNameLines('خراسان رضوی')).toEqual([['خراسان رضوی'], ['خراسان', 'رضوی']]);
    const four = splitNameLines('چهارمحال و بختیاری');
    expect(four[0]).toEqual(['چهارمحال و بختیاری']); // تک‌خطی اول
    expect(four.length).toBe(3); // دو شکست ممکن: [چهارمحال | و بختیاری] و [چهارمحال و | بختیاری]
    for (const ls of four) expect(ls.join(' ')).toBe('چهارمحال و بختیاری'); // هیچ کلمه‌ای گم نمی‌شود
  });

  test('polyVisualCenter — مرکز دیدیِ مربع ۱۰۰×۱۰۰ وسط آن است با فاصلهٔ ~۵۰ تا مرز', () => {
    const sq: Array<[number, number]> = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const [x, y] = polyVisualCenter(sq);
    expect(x).toBeGreaterThan(30);
    expect(x).toBeLessThan(70);
    expect(y).toBeGreaterThan(30);
    expect(y).toBeLessThan(70);
    expect(pointInPolygon(x, y, sq)).toBe(true);
  });

  test('interiorCandidates — داخلی‌ترین نقطه اول؛ همه درون مضلع؛ ترتیب نزولی فاصله', () => {
    const sq: Array<[number, number]> = [[0, 0], [100, 0], [100, 100], [0, 100]];
    const cands = interiorCandidates(sq, 10);
    expect(cands.length).toBeGreaterThan(10);
    const [x, y, d] = cands[0]!;
    expect(pointInPolygon(x!, y!, sq)).toBe(true);
    expect(d!).toBeGreaterThanOrEqual(cands[cands.length - 1]![2]!); // نزولی
    for (let i = 1; i < cands.length; i++) expect(cands[i]![2]!).toBeLessThanOrEqual(cands[i - 1]![2]! + 1e-9);
  });

  test('چینش: هر جعبه کاملاً درون استان خودش (گوشه‌ها + مرکز) و درون بوم', () => {
    const caps = placeCapitalLabels();
    const placed = placeProvinceNameLabels(estWidthOf, caps);
    expect(placed.length).toBeGreaterThanOrEqual(10); // «تا جای ممکن» — اکثر استان‌ها
    for (const p of placed) {
      const lineH = Math.round(p.size * 1.35);
      const h = p.lines.length * lineH;
      const polys = POLYS_OF.get(p.name)!;
      const pts: Array<[number, number]> = [
        [p.x - p.w / 2, p.y - h / 2], [p.x + p.w / 2, p.y - h / 2],
        [p.x - p.w / 2, p.y + h / 2], [p.x + p.w / 2, p.y + h / 2], [p.x, p.y],
      ];
      expect(p.x - p.w / 2).toBeGreaterThanOrEqual(4);
      expect(p.x + p.w / 2).toBeLessThanOrEqual(MAP_W - 4);
      expect(p.y - h / 2).toBeGreaterThanOrEqual(4);
      expect(p.y + h / 2).toBeLessThanOrEqual(MAP_H - 4);
      expect(polys.some((poly) => pts.every(([px, py]) => pointInPolygon(px, py, poly)))).toBe(true);
    }
  });

  test('چینش: هیچ نام استانی با برچسب مرکز استان یا با هم برخورد ندارد', () => {
    const caps = placeCapitalLabels();
    const placed = placeProvinceNameLabels(estWidthOf, caps);
    const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 3 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 3;
    const boxOf = (p: (typeof placed)[number]) => {
      const h = p.lines.length * Math.round(p.size * 1.35);
      return { x: p.x, y: p.y, w: p.w, h };
    };
    for (let i = 0; i < placed.length; i++) {
      const a = boxOf(placed[i]!);
      for (let j = i + 1; j < placed.length; j++) expect(hit(a, boxOf(placed[j]!))).toBe(false);
      for (const c of caps) expect(hit(a, { x: c.x, y: c.y, w: c.w, h: 22 })).toBe(false);
    }
  });

  test('استان‌های هم‌نامِ مرکزشان تکرار نمی‌شوند؛ استان‌های پهناور حاضرند', () => {
    const caps = placeCapitalLabels();
    const placed = placeProvinceNameLabels(estWidthOf, caps);
    const names = new Set(placed.map((p) => p.name));
    // قم/تهران/یزد مرکزِ خودشان‌اند — نام استان دوباره نمی‌آید
    expect(names.has('قم')).toBe(false);
    expect(names.has('تهران')).toBe(false);
    expect(names.has('یزد')).toBe(false);
    // پهناورها که مرکزشان نامِ دیگری دارد حتماً حاضرند
    for (const big of ['فارس', 'خوزستان', 'خراسان رضوی', 'سیستان و بلوچستان']) expect(names.has(big)).toBe(true);
    // البرز ریز است — «تا جای ممکن» حذف می‌شود
    expect(names.has('البرز')).toBe(false);
  });

  test('دولایه بودن نام‌های کشیده — توان دوخطی موجود؛ نقشهٔ پهن‌تر (۲ ژانویه) تک‌خطی جا می‌دهد', () => {
    // توان دوخطی خالص — نام‌های مرکب همیشه قابل شکستن‌اند (وقتی استان تنگ است)
    expect(splitNameLines('آذربایجان شرقی')).toContainEqual(['آذربایجان', 'شرقی']);
    const placed = placeProvinceNameLabels(estWidthOf, placeCapitalLabels());
    // ۲ ژانویهٔ ۲۰۲۷ — نقشه پهن‌تر شد (پوشش کامل خلیج فارس و دریای عمان)؛ نام‌های مرکبِ
    // بلند دیگر مجبور به دوخطی نیستند — تک‌خطی جا می‌شوند (خواناتر). دولایه فقط در
    // تنگی واقعی برمی‌گردد؛ اگر برگشت، شکست درست است.
    for (const p of placed) expect(p.lines.every((l) => l.length > 0)).toBe(true);
    const az = placed.find((p) => p.name === 'آذربایجان شرقی');
    if (az && az.lines.length === 2) expect(az.lines).toEqual(['آذربایجان', 'شرقی']);
    else expect(az?.lines).toEqual(['آذربایجان شرقی']); // نقشهٔ پهن: تک‌خطی
  });

  test('رندر: هر خط نام خودش را دارد؛ نام استان در SVG حاضر است', () => {
    const caps = placeCapitalLabels();
    const placed = placeProvinceNameLabels(estWidthOf, caps);
    const svg = provinceNamesSvg(placed);
    expect(svg).toContain('فارس');
    expect(svg).toContain('سیستان و بلوچستان');
    const az = placed.find((p) => p.lines.length === 2);
    if (az) {
      for (const line of az.lines) expect(svg).toContain(line); // هر دو خط جدا رندر می‌شوند
    }
    // همهٔ اندازه‌ها از پله‌های مجاز
    for (const p of placed) expect(PROVINCE_NAME_SIZES).toContain(p.size as 15 | 13 | 12);
  });

  test('اندازهٔ یکنواخت مقدم — هرچه در ۱۵ جا شد در ۱۵ می‌ماند (فقط تنگ‌ترها کوچک می‌شوند)', () => {
    const placed = placeProvinceNameLabels(estWidthOf, placeCapitalLabels());
    const at15 = placed.filter((p) => p.size === 15).length;
    // حداکثر ۴ استانِ کشیده/تنگ به ۱۳/۱۲ می‌روند (گلستان، مازندران، خراسان شمالی، آذربایجان شرقی) — بقیه همگی ۱۵
    expect(at15).toBeGreaterThanOrEqual(placed.length - 4);
    expect(at15).toBeGreaterThanOrEqual(10);
  });
});
