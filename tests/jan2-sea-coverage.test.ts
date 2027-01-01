/**
 * پوشش کامل آب‌های جنوب + نام آب‌ها — خواستهٔ ۲ ژانویهٔ ۲۰۲۷:
 * «پوشش کامل نیست خصوصا سمت خلیج فارس و دریای عمان قطع شده تصویر؛ میخوام کلمه خلیج
 * فارس روی بخش آبی جنوب نقش ببنده».
 *
 * الف) جعبهٔ نقشه تا رأس الحد (۲۲°) و دماغهٔ کراچی (۶۷٫۴۸°) گسترش یافت — آب‌ها با حاشیه
 *     از لبهٔ قاب جدا می‌شوند، نه اینکه روی لبه قطع شوند.
 * ب) پهنهٔ کامل آب‌ها: خلیج فارس با شبه‌جزیرهٔ قطر و سواحل امارات، دریای عمان از هرمز تا
 *     کراچی و از رأس الحد تا مسندم — عضویت نقاط آب/خشکی آزموده می‌شود.
 * ج) برچسب‌های «خلیج فارس» (درشت‌تر — خواستهٔ صریح) + «دریای عمان» و «دریای خزر» روی
 *     آب‌ها، هم‌راستا با محور هر آب.
 * د) هزینهٔ کاشی z=6 تغییر نکرد (x ۳۹–۴۳ / y ۲۳–۲۷) — گیف رادار/ماهواره گران‌تر نمی‌شود.
 */

import { describe, expect, test } from 'bun:test';
import {
  MAP_W, MAP_H, MARGIN, MERC_BBOX, mercProject,
  seasSvg, seaLabelsSvg, SEA_LABELS, graticuleSvg,
} from '../bot/iran-map-base';
import { IRAN_SEAS, pointInIran } from '../bot/iran-radar';
import { iranTileRange, lonToTileX, latToTileY } from '../bot/radar-gif';
import { makeForecastFrameSvg } from '../bot/forecast-gif';
import { makeRadarFrameSvg } from '../bot/radar-gif';
import { tripleDateOf } from '../bot/calendar';
import type { RadarCell } from '../bot/iran-radar';

const DATE = tripleDateOf('2027-01-02', 'Asia/Tehran', 'sun');

/** آیا نقطه داخل «هیچ‌کدام» از حلقه‌های آب است؟ (ray-casting) */
function inAnySea(lon: number, lat: number): boolean {
  let inside = false;
  for (const ring of IRAN_SEAS) {
    inside = false;
    const n = ring.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [xi, yi] = ring[i]! as [number, number];
      const [xj, yj] = ring[j]! as [number, number];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

describe('جعبهٔ نقشه — آب‌های جنوب کامل داخل قاب (۲ ژانویه)', () => {
  test('کرانهٔ جنوب تا ۲۲° و شرق تا ۶۷٫۴۸° — رأس الحد عمان و دماغهٔ کراچی داخل قاب‌اند', () => {
    expect(MERC_BBOX.minLat).toBeLessThanOrEqual(22.05); // پایین‌تر از رأس الحد (۲۲٫۵)
    expect(MERC_BBOX.maxLon).toBeGreaterThanOrEqual(67.3); // بالاتر از دماغهٔ کراچی (۶۷٫۲۵)
    expect(MERC_BBOX.maxLat).toBe(41);
    expect(MERC_BBOX.minLon).toBe(43);
  });

  test('آب‌ها با حاشیهٔ امن از لبهٔ قاب جدا می‌شوند — روی لبه قطع نمی‌شوند', () => {
    // جنوبی‌ترین آب (لبهٔ دریای عمان ~۲۲٫۴۵) و شرقی‌ترین (دماغهٔ کراچی ~۶۷٫۲۵)
    const [, southY] = mercProject(60.5, 22.45);
    const [eastX] = mercProject(67.25, 24.7);
    expect(MAP_H - MARGIN - southY).toBeGreaterThanOrEqual(15); // ≥۱۵px حاشیهٔ پایین
    expect(MAP_W - MARGIN - eastX).toBeGreaterThanOrEqual(8); // ≥۸px حاشیهٔ راست
  });

  test('نقاط مرزی جعبه همه داخل بوم پروجکشن می‌مانند', () => {
    for (const [lon, lat] of [[43.05, 30], [67.4, 30], [50, 40.9], [50, 22.05]] as Array<[number, number]>) {
      const [x, y] = mercProject(lon, lat);
      expect(x).toBeGreaterThanOrEqual(MARGIN);
      expect(x).toBeLessThanOrEqual(MAP_W - MARGIN);
      expect(y).toBeGreaterThanOrEqual(MARGIN);
      expect(y).toBeLessThanOrEqual(MAP_H - MARGIN);
    }
  });

  test('هزینهٔ کاشی z=6 دست‌نخورده — بازهٔ x ۳۹–۴۳ و y ۲۳–۲۷ (واکشی رادار گران نشد)', () => {
    const r = iranTileRange(6);
    expect(r.x0).toBe(39);
    expect(r.x1).toBe(43);
    expect(r.y0).toBe(23);
    expect(r.y1).toBe(27);
    expect(lonToTileX(MERC_BBOX.maxLon, 6)).toBe(43);
    expect(latToTileY(MERC_BBOX.minLat, 6)).toBe(27);
  });

  test('خطوط راهنما به عرض جعبهٔ گسترش‌یافته کشیده می‌شوند (شبکهٔ ۲۴ تا ۶۴ درجه)', () => {
    const g = graticuleSvg();
    expect(g).toContain('y2="1139"'); // خط طولی تا پایین بوم
    expect((g.match(/<line/g) || []).length).toBeGreaterThanOrEqual(10); // ۴ خط عرض + ۶ خط طول
  });
});

describe('پهنهٔ کامل آب‌های جنوب — خلیج فارس با قطر و دریای عمان تا کراچی', () => {
  test('خلیج فارس — آب مرکز، آب امارات، آب کویت و آب غرب قطر', () => {
    expect(inAnySea(52.9, 26.4)).toBe(true); // بدنهٔ اصلی
    expect(inAnySea(53.5, 24.8)).toBe(true); // آب شمال سواحل امارات (نیمهٔ جنوبی خلیج)
    expect(inAnySea(48.9, 29.3)).toBe(true); // شمال‌غرب (آب کویت)
    expect(inAnySea(50.9, 25.4)).toBe(true); // غرب شبه‌جزیرهٔ قطر
  });

  test('شبه‌جزیرهٔ قطر خشکی می‌ماند — آب دورش، خودش نه', () => {
    expect(inAnySea(51.4, 25.4)).toBe(false); // داخل قطر
    expect(inAnySea(51.6, 25.9)).toBe(false); // شمال قطر (نزدیک نوک)
  });

  test('دریای عمان — آب مرکز، آب پاکستان، آب جنوبی و آب شرق کراچی', () => {
    expect(inAnySea(61.5, 24.3)).toBe(true); // بدنهٔ اصلی
    expect(inAnySea(65.5, 24.6)).toBe(true); // آب کرانهٔ پاکستان
    expect(inAnySea(60.5, 22.6)).toBe(true); // آب جنوبی (لبهٔ دریای عرب)
    expect(inAnySea(67.0, 24.5)).toBe(true); // آب شرق دماغهٔ کراچی
  });

  test('خشکی‌های اطراف دریای عمان آب نمی‌مانند — مکران پاکستان، مسقط عمان، کراچی', () => {
    expect(inAnySea(63.0, 25.45)).toBe(false); // خشکی مکران پاکستان (شمال کرانه)
    expect(inAnySea(58.6, 23.3)).toBe(false); // خشکی عمان (مسقط)
    expect(inAnySea(67.0, 24.9)).toBe(false); // خشکی کراچی (شمال دماغه)
  });

  test('خزر همچنان آب است و قشم خشکی ایران روی آب می‌نشیند', () => {
    expect(inAnySea(51.3, 38.6)).toBe(true); // دریای خزر
    expect(pointInIran(56.35, 26.86)).toBe(true); // جزیرهٔ قشم — خشکی
  });

  test('سه حلقه آب — خلیج فارس، دریای عمان، دریای خزر', () => {
    expect(IRAN_SEAS.length).toBe(3);
  });
});

describe('برچسب نام آب‌ها — «کلمه خلیج فارس روی بخش آبی جنوب نقش ببنده»', () => {
  test('سه نام: خلیج فارس (درشت‌تر)، دریای عمان، دریای خزر — همه روی آب می‌نشینند', () => {
    expect(SEA_LABELS.length).toBe(3);
    for (const l of SEA_LABELS) {
      expect(inAnySea(l.lon, l.lat)).toBe(true); // مرکز برچسب داخل همان آب
    }
    const gulf = SEA_LABELS.find((l) => l.name === 'خلیج فارس')!;
    expect(gulf.size).toBeGreaterThanOrEqual(26); // خواستهٔ صریح کاربر: درشت
  });

  test('خلیج فارس هم‌راستای محور خلیج (شمال‌غربی→جنوب‌شرقی) چرخیده است', () => {
    const gulf = SEA_LABELS.find((l) => l.name === 'خلیج فارس')!;
    expect(gulf.rotate).toBeGreaterThanOrEqual(20);
    expect(gulf.rotate).toBeLessThanOrEqual(40);
  });

  test('seaLabelsSvg — متن روشن با هالهٔ تیره، چرخش روی هر برچسب', () => {
    const svg = seaLabelsSvg();
    expect(svg).toContain('خلیج فارس');
    expect(svg).toContain('دریای عمان');
    expect(svg).toContain('دریای خزر');
    expect((svg.match(/transform="rotate\(/g) || []).length).toBeGreaterThanOrEqual(6); // هر برچسب دو لایه
    expect(svg).toContain('text-anchor="middle"');
  });

  test('فریم پیش‌بینی ۲۴ساعته — لایهٔ نام آب‌ها روی نقشه هست (بالای لایهٔ داده)', () => {
    const cells: RadarCell[] = [
      { lat: 35.7, lon: 51.4, cur: { precipitation: 2, rain: 2, snowfall: 0 }, fc: null },
    ];
    const svg = makeForecastFrameSvg(DATE, cells, '۱۸:۰۰', '+۳ ساعت');
    expect(svg).toContain('خلیج فارس');
    expect(svg).toContain('دریای عمان');
    expect(svg).toContain('دریای خزر');
    // لایهٔ نام آب‌ها پس از برچسب مراکز استان می‌آید (روی داده رندر می‌شود)
    const capsIdx = svg.indexOf('تهران');
    const seaIdx = svg.indexOf('خلیج فارس');
    expect(seaIdx).toBeGreaterThan(capsIdx);
  });

  test('فریم رادار (پشتیبان RainViewer) هم نام آب‌ها را دارد', () => {
    const svg = makeRadarFrameSvg(DATE, 'data:image/png;base64,AAAA', '۱۸:۰۰', '');
    expect(svg).toContain('خلیج فارس');
    expect(svg).toContain('دریای عمان');
    expect(svg).toContain('دریای خزر');
  });

  test('seasSvg — پرنگ آب روی همهٔ حلقه‌ها با خط ساحلی', () => {
    const svg = seasSvg();
    expect((svg.match(/<path d="M/g) || []).length).toBe(3);
    expect(svg).toContain('fill="#0f3a5c"');
  });
});
