/**
 * آزمونهای ۲۳ دسامبر ۲۰۲۶ — «رادار چیزی نشون نمیده، خودت ببین و شکلش رو برطرف کن
 * به هر شکل ممکن».
 *
 * ریشهٔ یافته‌شده (تکرار ۲۰ دسامبر): سهمیهٔ روزانهٔ Open-Meteo روی IP مشترک رانر در
 * میانهٔ روز UTC تمام می‌شود (۴۲۹) و گیف پیش‌بینی می‌افتد؛ پشتیبان RainViewer روی خاک
 * ایران پوشش راداری تقریباً هیچ دارد → نقشهٔ خالی می‌رود و کاربر «رادار هیچی نمایش
 * نمی‌دهد» می‌بیند. راه‌حل: پشتیبانِ «ماهواره‌ای» GIBS/GPM IMERG (پوشش کامل خاک، بدون
 * کلید/سهمیه) به‌عنوان پشتیبان اول، و RainViewer به‌عنوان پشتیبان آخر.
 *
 * پوشش این فایل (توابع خالص):
 *  ۱) sat-radar — نشانی کاشی GIBS، شبکهٔ زمانی نیم‌ساعته (رُند/کاندیدها/ISO)، یادداشت تأخیر
 *  ۲) makeRadarFrameSvg — گزینه‌های نمایش (scanLabel/titleLabel/creditLabel) با پیش‌فرض
 *     بدون تغییر (سازگاری قالب RainViewer)
 *  ۳) radarFallbackCaption — چهار کپشن صادقانهٔ دو پشتیبان (ماهواره‌ای/RainViewer × بارش/صاف)
 *  ۴) forecastMapAction — ماشین حالت اسلات همچنان سالم (یک پشتیبان در شب + اسلات باز)
 */
import { describe, expect, test } from 'bun:test';
import {
  GIBS_LAYER,
  GIBS_TMS,
  GIBS_TILE,
  GIBS_ZOOM,
  gibsTileUrl,
  alignToHalfHour,
  gibsCandidateTimes,
  halfHourIso,
  satRadarDelayNote,
} from '../bot/sat-radar';
import { makeRadarFrameSvg } from '../bot/radar-gif';
import { radarFallbackCaption, forecastMapAction } from '../bot/bot';
import { type TripleDate } from '../bot/calendar';

const D: TripleDate = {
  dateKey: '2026-12-23',
  shamsi: '۲ دی ۱۴۰۵',
  miladi: '۲۳ دسامبر ۲۰۲۶',
  weekdayFa: 'چهارشنبه',
  qamari: '۱۴ ربیع‌الآخر ۱۴۴۸',
  qamariBasis: 'umalqura',
} as unknown as TripleDate;

// ── ۱ — هندسهٔ زمانی و نشانی کاشی GIBS ───────────────────────────────────

describe('۲۳ دسامبر — نشانی و شبکهٔ زمانی GIBS', () => {
  test('gibsTileUrl: الگوی WMTS دقیق — لایه/زمان/TMS/zoom/سطر-ستون', () => {
    expect(gibsTileUrl('2026-12-22T13:30:00Z', 6, 25, 41))
      .toBe(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${GIBS_LAYER}/default/2026-12-22T13:30:00Z/${GIBS_TMS}/6/25/41.png`);
    expect(GIBS_TILE).toBe(256); // کاشی GIBS ≠ کاشی ۵۱۲px رین‌ویوئر
    expect(GIBS_ZOOM).toBe(6);
  });

  test('alignToHalfHour: رُند به :00 و :30 — نه :15/:45', () => {
    const t = Date.parse('2026-12-22T19:15:43Z');
    expect(new Date(alignToHalfHour(t)).toISOString()).toBe('2026-12-22T19:00:00.000Z');
    const t2 = Date.parse('2026-12-22T19:44:01Z');
    expect(new Date(alignToHalfHour(t2)).toISOString()).toBe('2026-12-22T19:30:00.000Z');
  });

  test('halfHourIso: ISO بدون میلی‌ثانیه روی شبکهٔ نیم‌ساعته', () => {
    expect(halfHourIso(Date.parse('2026-12-22T09:07:12Z'))).toBe('2026-12-22T09:00:00Z');
    expect(halfHourIso(Date.parse('2026-12-22T09:31:12Z'))).toBe('2026-12-22T09:30:00Z');
  });

  test('gibsCandidateTimes: نُه کاندیدِ ۳۰دقیقه‌ایِ نزولی، همهٔ رُند به :00/:30', () => {
    const now = Date.parse('2026-12-22T19:15:00Z');
    const ts = gibsCandidateTimes(now, 9);
    expect(ts).toHaveLength(9);
    expect(ts[0]).toBe('2026-12-22T19:00:00Z'); // تازه‌ترین = رُندِ «الان»
    expect(ts[1]).toBe('2026-12-22T18:30:00Z');
    expect(ts[8]).toBe('2026-12-22T15:00:00Z');
    for (const t of ts) expect(t).toMatch(/:00:00Z$|:30:00Z$/);
    expect(new Set(ts).size).toBe(9); // بی‌تکرار
  });

  test('satRadarDelayNote: ساعتِ تازه‌ترین مشاهده را صادقانه می‌گوید؛ بدون ساعت = خالی', () => {
    expect(satRadarDelayNote('۱۷:۰۰')).toContain('تازه‌ترین مشاهدهٔ ماهواره‌ای: ساعت ۱۷:۰۰');
    expect(satRadarDelayNote(undefined)).toBe('');
  });
});

// ── ۲ — قالب فریم با گزینه‌های نمایش ─────────────────────────────────────

describe('۲۳ دسامبر — makeRadarFrameSvg با برچسب‌های سات‌رادار', () => {
  const DATA = 'data:image/png;base64,AAAA';

  test('پیش‌فرض: همان قالب RainViewer — سازگاری کامل متن‌ها', () => {
    const svg = makeRadarFrameSvg(D, DATA, '۱۴:۱۰', '', undefined, false);
    expect(svg).toContain('رادار بارشی ایران');
    expect(svg).toContain('پویش ۲ ساعت گذشته + پیش‌بینی ۳۰ دقیقه');
    expect(svg).toContain('تصویر رادار: RainViewer');
  });

  test('سات‌رادار: عنوان/پویش/اعتبار سفارشی می‌نشینند و پیش‌فرض‌ها جایگزین نمی‌شوند', () => {
    const svg = makeRadarFrameSvg(D, DATA, '۱۷:۰۰', 'مشاهدهٔ ماهواره‌ای', undefined, false, {
      scanLabel: 'پویش ماهواره‌ای ساعات اخیر — بارش مشاهده‌شدهٔ GPM',
      titleLabel: 'رادار ماهواره‌ای بارش ایران',
      creditLabel: 'تصویر: NASA GPM/IMERG (GIBS)',
    });
    expect(svg).toContain('رادار ماهواره‌ای بارش ایران');
    expect(svg).toContain('پویش ماهواره‌ای ساعات اخیر — بارش مشاهده‌شدهٔ GPM');
    expect(svg).toContain('تصویر: NASA GPM/IMERG (GIBS)');
    expect(svg).not.toContain('پویش ۲ ساعت گذشته');
    expect(svg).not.toContain('تصویر رادار: RainViewer');
    expect(svg).toContain('مشاهدهٔ ماهواره‌ای'); // fcTag
  });

  test('سازگاری صورت‌مسئلهٔ ۱۴ دسامبر: فریم بی‌بارش نشان آسمان صاف صادقانه می‌گیرد', () => {
    const svg = makeRadarFrameSvg(D, DATA, '۱۷:۰۰', 'مشاهدهٔ ماهواره‌ای', undefined, true, {
      scanLabel: 'پویش ماهواره‌ای', titleLabel: 'رادار ماهواره‌ای بارش ایران', creditLabel: 'تصویر: NASA',
    });
    expect(svg).toContain('آسمان صاف — بارشی در محدودهٔ ایران نیست');
  });
});

// ── ۳ — کپشن دو پشتیبان ────────────────────────────────────────────────────

describe('۲۳ دسامبر — کپشن صادقانهٔ دو پشتیبان', () => {
  test('ماهواره‌ای GIBS: پوشش کامل — چه بارش چه صاف، محدودیت پوشش نمی‌گوید', () => {
    const rain = radarFallbackCaption('gibs', false);
    expect(rain).toContain('GPM/IMERG');
    expect(rain).toContain('پوشش کامل');
    expect(rain).not.toContain('RainViewer');
    const clear = radarFallbackCaption('gibs', true);
    expect(clear).toContain('آسمان صاف');
    expect(clear).toContain('مشاهده نشد');
    expect(clear).toContain('پوشش کامل خاک');
  });

  test('RainViewer: پشتیبان آخر — محدودیت پوشش خاک را صادقانه می‌گوید', () => {
    const rain = radarFallbackCaption('rainviewer', false);
    expect(rain).toContain('پشتیبان RainViewer');
    expect(rain).toContain('پوشش راداری خاک ایران در این منبع محدود است');
    const clear = radarFallbackCaption('rainviewer', true);
    expect(clear).toContain('آسمان صاف');
    expect(clear).toContain('دادهٔ زندهٔ رادار');
  });
});

// ── ۴ — ماشین حالت اسلات (سازگاری ۲۰ دسامبر) ──────────────────────────────

describe('۲۳ دسامبر — forecastMapAction همچنان یک پشتیبان در شب + اسلات باز', () => {
  const K = '2026-12-23T21:30';
  test('اسلات نرسیده → none؛ پیش‌بینی عددی → primary', () => {
    expect(forecastMapAction(null, false, undefined)).toBe('none');
    expect(forecastMapAction(K, true, undefined)).toBe('primary');
  });
  test('شبِ سهمیهٔ تمام: اول fallback، بعد skip-fallback؛ شب بعدی جدا', () => {
    expect(forecastMapAction(K, false, undefined)).toBe('fallback');
    expect(forecastMapAction(K, false, K)).toBe('skip-fallback');
    expect(forecastMapAction(K, false, '2026-12-22T21:30')).toBe('fallback');
  });
});
