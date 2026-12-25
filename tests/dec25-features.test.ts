/**
 * خواستهٔ کاربر ۲۵ دسامبر ۲۰۲۶ — ممیزی رادار هواشناسی (گیف پیش‌بینی ۲۴ساعته):
 *  ۱) «۲۴ ساعت آتی خودش رو نشون بده … پیش‌بینی هوای ساعت ۲۲:۰۰ رو تا ۲۴ ساعت بعدش به
 *     شکل انیمیشن» — ۲۵ فریم ساعتی از ساعت جاری تا +۲۴ ساعت، ساعتِ هر فریم به وقت تهران.
 *  ۲) «ساعت رو هم بزرگ‌تر نشون بده» — فونت ۵۸.
 *  ۳) «کنار نقشه یه راهنمایی — سبز بارندگی، آبی برفه، سبز کم‌رنگ بارندگی کمتر، سفید ابر
 *     و… یه نمودار تصویری برای راهنمای نقشه» — پنل عمودی «راهنمای نقشه» کنار نقشه
 *     (LEGEND_W) با چیپ‌های سه‌پله‌ای برف/بارش + ابر/آفتابی + میلهٔ گرادیان شدت.
 * همهٔ تست‌ها خالص‌اند — بدون شبکه.
 */
import { describe, expect, test } from 'bun:test';
import {
  LEGEND_W, FRAME_W, legendPanelSvg, makeForecastFrameSvg,
  FORECAST_STEPS, stepLabelFa, frameClockFromTimes,
} from '../bot/forecast-gif';
import { MAP_W } from '../bot/iran-map-base';
import { radarColor } from '../bot/iran-radar';
import type { RadarCell } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-25', 'Asia/Tehran', 'umalqura');

// ---------- (۱) ۲۴ ساعت آتی — ۲۵ فریم ساعتی با ساعتِ واقعی ----------

describe('پیش‌بینی ۲۴ ساعت آتی — از ساعت جاری تا +۲۴ ساعت (خواستهٔ ۲۵ دسامبر)', () => {
  test('۲۵ گام ساعتی: فریم صفر = «همین حالا» و فریم آخر = +۲۴ ساعت', () => {
    expect(FORECAST_STEPS.length).toBe(25);
    expect(FORECAST_STEPS[0]).toBe(0);
    expect(FORECAST_STEPS[24]).toBe(24);
    expect(stepLabelFa(0)).toBe('همین حالا');
    expect(stepLabelFa(24)).toContain('۲۴');
  });

  test('ساعتِ هر فریم از ستون ساعتی به وقت تهران — رقم فارسی؛ نبود داده = خالی صادقانه', () => {
    // شبِ ۲۲:۰۰ — فریم صفر ۲۲:۰۰ و فریم دوم ۰۰:۰۰ (نیمه‌شبِ فردا): «پیش‌بینی هوای ساعت ۲۲:۰۰ تا ۲۴ ساعت بعدش»
    const times = Array.from({ length: 25 }, (_, i) => {
      const h = (22 + i) % 24;
      const day = 22 + i >= 24 ? '26' : '25';
      return `2026-12-${day}T${String(h).padStart(2, '0')}:00`;
    });
    expect(frameClockFromTimes(times, 0)).toBe('۲۲:۰۰');
    expect(frameClockFromTimes(times, 2)).toContain('۰۰:۰۰');
    expect(frameClockFromTimes(undefined, 3)).toBe('');
    expect(frameClockFromTimes(['x'], 5)).toBe('');
  });
});

// ---------- (۲) ساعت درشت‌تر — ۲۵ دسامبر بعدازظهر: فونت ۷۲ و سمت راست ----------

describe('ساعت فریم — درشت‌تر و سمت راست (خواستهٔ ۲۵ دسامبر بعدازظهر)', () => {
  const cells: RadarCell[] = [
    { lat: 35.7, lon: 51.4, cur: { precipitation: 2, rain: 2, snowfall: 0 }, fc: null },
  ];
  test('فونت ساعت ۷۲ است — از ۵۸ پیشین درشت‌تر؛ سمت راستِ سربرگ (لبهٔ فریم)', () => {
    const svg = makeForecastFrameSvg(DATE, cells, '۲۲:۰۰', stepLabelFa(0));
    expect(svg).toMatch(/font-size="72" font-weight="700" fill="#8ef0c0"/);
    expect(svg).toMatch(new RegExp(`<text x="${FRAME_W - 24}"[^>]*font-size="72"[^>]*text-anchor="end">`));
    expect(svg).toContain('ساعت ۲۲:۰۰');
    // عنوان و تاریخ به سمت چپ رفته‌اند — جابه‌جایی دو طرفِ سربرگ
    expect(svg).toMatch(/<text x="24" y="58"[^>]*font-size="40"[^>]*text-anchor="start">/);
  });
});

// ---------- (۳) پنل «راهنمای نقشه» — نمودار تصویری کنار نقشه ----------

describe('پنل «راهنمای نقشه» کنار نقشه (خواستهٔ ۲۵ دسامبر)', () => {
  test('هندسهٔ فریم — نقشه + ستون راهنما؛ نقشه با LEGEND_W جابه‌جا می‌شود', () => {
    expect(LEGEND_W).toBe(180);
    expect(FRAME_W).toBe(MAP_W + LEGEND_W);
    const cells: RadarCell[] = [
      { lat: 35.7, lon: 51.4, cur: { precipitation: 2, rain: 2, snowfall: 0 }, fc: null },
    ];
    const svg = makeForecastFrameSvg(DATE, cells, '۲۲:۰۰', stepLabelFa(0));
    expect(svg).toMatch(new RegExp(`width="${FRAME_W}"`));
    expect(svg).toContain(`transform="translate(${LEGEND_W}, 200)"`); // نقشه سمت راستِ پنل
    expect(svg).toContain('راهنمای نقشه'); // عنوان پنل
  });

  test('زبان رنگ نقشه = زبان راهنما — سبز بارش، سبز کم‌رنگ بارش کم، آبی برف، سفید ابر', () => {
    const panel = legendPanelSvg(LEGEND_W, 1063);
    expect(panel).toContain('راهنمای نقشه'); // عنوان
    expect(panel).toContain('برف سبک');
    expect(panel).toContain('برف شدید');
    expect(panel).toContain('بارش کم');
    expect(panel).toContain('بارش شدید');
    expect(panel).toContain('ابر');
    expect(panel).toContain('آفتابی');
    // چیپ‌های راهنما همان رنگ‌های نقشه‌اند
    expect(panel).toContain(radarColor('snow', 1)); // #3b82f6
    expect(panel).toContain(radarColor('rain', 0)); // #86efac — سبز کم‌رنگ
    expect(panel).toContain(radarColor('rain', 1)); // #22c55e — سبز
    expect(panel).toContain(radarColor('rain', 2)); // #15803d — سبز پررنگ
    expect(panel).toContain(radarColor('cloud', 0)); // #e8f1f8 — سفید ابر
  });

  test('میلهٔ گرادیان شدت — نمودار تصویری با «زیاد/کم» و گرادیان سبز', () => {
    const panel = legendPanelSvg(LEGEND_W, 1063);
    expect(panel).toContain('linearGradient'); // گرادیان میله
    expect(panel).toContain('شدت بارش');
    expect(panel).toContain('زیاد');
    expect(panel).toContain('کم');
    // گرادیان از سبز کم‌رنگ (پایین) تا سبز پررنگ (بالا)
    expect(panel).toMatch(/<stop offset="0" stop-color="#15803d"/);
    expect(panel).toMatch(/<stop offset="1" stop-color="#86efac"/);
  });

  test('ارتفاع کوتاه — گرادیان حذف می‌شود اما چیپ‌ها می‌مانند', () => {
    const short = legendPanelSvg(LEGEND_W, 300);
    expect(short).not.toContain('linearGradient');
    expect(short).toContain('بارش کم');
    expect(short).toContain('آفتابی');
  });

  test('آفتابی خط‌چین است (بی‌رنگ) و ابر نیمه‌شفاف سفید — «سفید ابر»', () => {
    const panel = legendPanelSvg(LEGEND_W, 1063);
    expect(panel).toMatch(/<rect [^>]*fill="none"[^>]*stroke="#9fc3e8"[^>]*stroke-dasharray="5,4"/); // آفتابی
    expect(panel).toMatch(/<rect [^>]*fill="#e8f1f8"[^>]*fill-opacity="0.38"/); // ابر محو
  });
});
