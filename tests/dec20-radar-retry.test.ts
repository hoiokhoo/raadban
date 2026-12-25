/**
 * آزمونهای ۲۰ دسامبر ۲۰۲۶ — «رادار بارشی هیچی نمایش نمیده!»
 *
 * ریشهٔ یافته‌شده: Open-Meteo درخواست چندنقطه‌ای را به‌ازای هر نقطه می‌شمارد
 * (وزن ≈ max(vars/10, …) × locations → گرید ۰٫۴° = ~۳۹۰ فراخوانی) و روی IP مشترکِ
 * رانر در میانهٔ روز UTC «Daily API request limit exceeded» (۴۲۹) می‌شود؛ گیف اصلی
 * بی‌صدا می‌افتد، رادار پشتیبانِ RainViewer (بدون پوشش زمینی ایران = خالی) می‌رود و
 * اسلات را «انجام‌شده» علامت می‌زد → کل شب نقشهٔ خالی.
 *
 * پوشش این فایل:
 *  ۱) نردبان تفکیک FORECAST_GRID_LADDER: پله‌ها نزولی؛ شمار نقاط و «وزن سهمیه» هر
 *     پله آن‌قدر کوچک می‌شود که از سهمیهٔ باقی‌ماندهٔ IPهای فرسوده می‌گذرد.
 *  ۲) gridSpacingPx + makeForecastCellsSvg: ضلع لکه ≥ فاصلهٔ گرید → پوشش پیوسته
 *     در هر تفکیکی (درشت‌تر از نردبان هم).
 *  ۳) forecastMapAction (bot.ts): پشتیبان فقط «یک‌بار» در شب؛ اسلات فقط با موفقیتِ
 *     پیش‌بینی عددی بسته می‌شود؛ چرخه‌های بعدی دوباره تلاش می‌کنند.
 */
import { describe, test, expect } from 'bun:test';
import {
  FORECAST_GRID_LADDER, gridSpacingPx, makeForecastCellsSvg, blobRadius, blobScaleFor, blurStdDevFor,
} from '../bot/forecast-gif';
import { buildIranGrid, classifyRadarSample, type RadarCell } from '../bot/iran-radar';
import { forecastMapAction } from '../bot/bot';

// ── ۱ — نردبان تفکیک ─────────────────────────────────────────────────

describe('۲۰ دسامبر — نردبان تفکیک در برابر سهمیهٔ Open-Meteo', () => {
  test('پله‌ها: نزولیِ معقول (ریز → متوسط → درشت) — پلهٔ ریز ۰٫۲۵ در صدر (۲۵ دسامبر)', () => {
    expect(FORECAST_GRID_LADDER.length).toBeGreaterThanOrEqual(3);
    expect(FORECAST_GRID_LADDER).toEqual([...FORECAST_GRID_LADDER].sort((a, b) => a - b));
    expect(FORECAST_GRID_LADDER[0]).toBe(0.25); // «پیکسل های رادار رو هم ریز تر کن»
    expect(FORECAST_GRID_LADDER).toContain(0.4); // کیفیتِ خواستهٔ ۴ دسامبر محفوظ (پلهٔ دوم)
    expect(FORECAST_GRID_LADDER![FORECAST_GRID_LADDER.length - 1]).toBeLessThanOrEqual(1.2);
  });

  test('شمار نقاط و وزنِ سهمیه پله‌به‌پله کوچک می‌شود (۴۲۹ → پلهٔ سبک‌تر)', () => {
    const weights: number[] = [];
    const counts: number[] = [];
    for (const step of FORECAST_GRID_LADDER) {
      const n = buildIranGrid(step).length;
      counts.push(n);
      // همان فرمول رسمی: weight = max(vars/10, vars/10 × days/7) × locations
      weights.push(Math.max(4 / 10, (4 / 10) * (25 / 24) / 7) * n);
    }
    for (let i = 1; i < counts.length; i++) {
      expect(counts[i]).toBeLessThan(counts[i - 1]!); // درشت‌تر = کمتر نقطه
      expect(weights[i]).toBeLessThan(weights[i - 1]!); // و فراخوانیِ سبک‌تر
    }
    // پلهٔ آخر هم‌قدِ درخواست‌های تک‌شهری است که همان شب روی IP فرسوده جواب می‌گیرند
    expect(weights[weights.length - 1]).toBeLessThan(60);
    // و پلهٔ اول گرید ریزِ ۲۵ دسامبر است — ~۲٬۴۰۰ نقطه (۰٫۴° ~۹۷۴ به‌عنوان پلهٔ دوم)
    expect(counts[0]).toBeGreaterThan(2000);
    expect(counts[1]).toBeGreaterThan(900);
  });

  test('۲۵ دسامبر — پیکسل‌های ریزتر: مقیاس لکه/تاری با گام گرید کوچک می‌شود', () => {
    // مقیاس: ۱ در ۰٫۴° و بالاتر (رفتار پیشین)، ۰٫۶۲۵ در ۰٫۲۵°
    expect(blobScaleFor(0.4)).toBe(1);
    expect(blobScaleFor(0.8)).toBe(1);
    expect(blobScaleFor(1.2)).toBe(1);
    expect(blobScaleFor(0.25)).toBeCloseTo(0.625, 5);
    // تاری متناسب: ۶ در ۰٫۴°، ۳٫۷۵ در ۰٫۲۵° — جزئیات ریز دیده می‌شود
    expect(blurStdDevFor(0.4)).toBe(6);
    expect(blurStdDevFor(0.25)).toBeCloseTo(3.75, 5);
    // لکهٔ ۰٫۲۵° ریزتر از لکهٔ ۰٫۴° است و همچنان ≥ فاصلهٔ گرید (پوشش پیوسته)
    const cell = {
      lat: 35.7, lon: 51.4,
      cur: { precipitation: 0.4, rain: 0.4, snowfall: 0, cloudCover: 10 },
      fc: null,
    } as RadarCell;
    const w = (s: string) => Number(s.match(/width="(\d+(?:\.\d+)?)" height/)![1]);
    const w025 = w(makeForecastCellsSvg([cell], 0.25));
    const w04 = w(makeForecastCellsSvg([cell], 0.4));
    expect(w025).toBeLessThan(w04); // پیکسل ریزتر
    expect(w025).toBeGreaterThanOrEqual(gridSpacingPx(0.25) - 0.5); // اما پیوسته
  });
});

// ── ۲ — فاصلهٔ گرید و مقیاس لکه‌ها ────────────────────────────────────

describe('۲۰ دسامبر — پوشش پیوسته در هر تفکیک', () => {
  test('gridSpacingPx: با درشت‌شدن گرید فاصله بزرگ می‌شود؛ محدودهٔ منطقی', () => {
    const s04 = gridSpacingPx(0.4);
    const s08 = gridSpacingPx(0.8);
    const s12 = gridSpacingPx(1.2);
    expect(s08).toBeGreaterThan(s04);
    expect(s12).toBeGreaterThan(s08);
    // همان بازه‌ای که طراحی ۴ دسامبر قول داد: ۰٫۴° ≈ ۲۱–۲۷px (مرکاتورِ شمالی کمی بیشتر)
    expect(s04).toBeGreaterThanOrEqual(20);
    expect(s04).toBeLessThanOrEqual(29);
    expect(s12).toBeLessThanOrEqual(85); // درشت‌ترین پله هنوز کوچک‌تر از دو برابر لکهٔ شدید
  });

  test('makeForecastCellsSvg: ضلع لکه ≥ فاصلهٔ گرید — تفکیک درشت گپ نمی‌گذارد', () => {
    const cell = {
      lat: 35.7, lon: 51.4,
      cur: { precipitation: 0.4, rain: 0.4, snowfall: 0, cloudCover: 10 },
      fc: null,
    } as RadarCell;
    const level = classifyRadarSample(cell.cur).level; // ۰٫۴mm/h = سبک
    for (const step of [0.25, 0.4, 0.8, 1.2]) {
      const svg = makeForecastCellsSvg([cell], step);
      const m = svg.match(/width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/);
      expect(m).toBeTruthy();
      const side = Number(m![1]);
      const want = Math.max(blobRadius(level) * blobScaleFor(step), gridSpacingPx(step));
      expect(side).toBeGreaterThanOrEqual(want - 0.5);
      expect(side).toBeLessThanOrEqual(want + 0.5);
    }
  });

  test('makeForecastCellsSvg: لایهٔ ابر هم با فاصلهٔ گرید مقیاس می‌شود', () => {
    const cell = {
      lat: 35.7, lon: 51.4,
      cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 90 },
      fc: null,
    } as RadarCell;
    const fine = makeForecastCellsSvg([cell], 0.4);
    const coarse = makeForecastCellsSvg([cell], 1.2);
    const w = (s: string) => Number(s.match(/width="(\d+(?:\.\d+)?)" height/)![1]);
    expect(w(coarse)).toBeGreaterThan(w(fine)); // ابرِ درشت‌گرید پهن‌تر — پیوسته می‌پوشاند
  });
});

// ── ۳ — ماشین حالت اسلات ──────────────────────────────────────────────

describe('۲۰ دسامبر — یک پشتیبان در شب + اسلاتِ باز (forecastMapAction)', () => {
  const K = '2026-12-20T21:00';
  test('اسلات نرسیده → none (رفتار پیشین دست‌نخورده)', () => {
    expect(forecastMapAction(null, false, undefined)).toBe('none');
  });
  test('پیش‌بینی عددی آمده → primary (ارسال + بستن اسلات)', () => {
    expect(forecastMapAction(K, true, undefined)).toBe('primary');
    expect(forecastMapAction(K, true, K)).toBe('primary'); // حتی اگر پشتیبان قبلاً رفته
  });
  test('شبِ سهمیهٔ تمام: اول fallback (یک‌بار)، بعد skip-fallback — نه اسپم', () => {
    expect(forecastMapAction(K, false, undefined)).toBe('fallback'); // اولین چرخه
    expect(forecastMapAction(K, false, K)).toBe('skip-fallback'); // چرخه‌های بعد همان شب
    expect(forecastMapAction(K, false, '2026-12-19T21:00')).toBe('fallback'); // شب بعدی جدا
  });
});
