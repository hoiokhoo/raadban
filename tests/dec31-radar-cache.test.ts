/**
 * آزمونهای ۳۱ دسامبر ۲۰۲۶ + ۱ ژانویه ۲۰۲۷ — بازگشت رادار اصلیِ پیش‌بینی: کش پیش‌واکشی
 *
 * یافتهٔ چک رادار (۳۰ دسامبر): سهمیهٔ Open-Meteo به‌ازای IP است و در ۲۱:۳۰ تهران
 * (۱۸:۰۰ UTC) روی IP مشترکِ رانرها تمام است — هر تلاشِ شبانه ۴۲۹. راه‌حل نخست:
 * کشِ پنجرهٔ صبحگاهی؛ ممیزی ۳۱ دسامبر نشان داد آن پنجرهٔ ثابت هم هرگز موفق نمیشود —
 * سهمیهٔ Open-Meteo پنجرهٔ غلتانِ ۲۴ساعته دارد (X-RateLimit-Window: 86400) و استخر IP
 * رانرها پیوسته تخلیه میشود (کاوش ۰۴:۰۱ تهران هم باقی‌مانده ۰ دید). راه‌حل نهایی
 * (۱ ژانویه): پیش‌واکشی فرصت‌طلبانهٔ همه‌روزه — هر چرخه یک کاوش تک‌درخواستی؛ پیش از
 * اسلات برای اسلات امروز، پس از اسلات برای اسلات فردا (سقف تازگی کش ۲۵ ساعت).
 *
 * پوشش این فایل:
 *  ۱) برش از ساعت اسلات — ۴۸ فریم صبح → ۲۵ فریم از ۲۱:۰۰ همان روز.
 *  ۲) فشرده‌سازی/بازگشایی کش — مقادیر و بارانِ بازسازی‌شده محفوظ.
 *  ۳) خواندن/نوشتن فایل کش — روز دیگر/کهنه (>۲۵h)/خراب → null.
 *  ۴) parseForecastFrames با steps پارامتری — ۴۸ گام.
 *  ۵) radarPrefetchTargetKey — امروز/فردا، مرز ماه/سال، ورودی نامعتبر.
 *  ۶) سیم‌کشی: کش اول در مسیر رادار + پیش‌واکشی فرصت‌طلبانه + بارگذاری/ثبت در workflow.
 */
import { describe, test, expect, beforeAll } from 'bun:test';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import {
  parseForecastFrames, sliceFramesFromSlot, compactRadarCache, expandRadarCache,
  readRadarCache, writeRadarCache, radarCachePathFor, radarPrefetchTargetKey,
  type ForecastFramesData, type RadarCacheData,
} from '../bot/forecast-gif';
import type { RadarCell } from '../bot/iran-radar';

const SRC_BOT = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
const SRC_FC = readFileSync(resolve(import.meta.dir, '../bot/forecast-gif.ts'), 'utf8');
const YML = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

/** دادهٔ آزمون: ۴۸ فریم از ۰۵:۰۰ روز ۳۰ دسامبر + ۲۵ نقطهٔ گرید (کمینهٔ کش ≥۲۰ نقطه) */
function fakeData(): ForecastFramesData {
  const grid = Array.from({ length: 25 }, (_, i) => ({ lat: 24 + i * 0.5, lon: 43 + i * 0.5 }));
  const times: string[] = [];
  let day = 30; let hour = 5;
  for (let i = 0; i < 48; i++) {
    times.push(`2026-12-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00`);
    hour++; if (hour === 24) { hour = 0; day++; }
  }
  const frames = Array.from({ length: 48 }, (_, f) => grid.map((g, i): RadarCell => ({
    lat: g.lat, lon: g.lon,
    cur: { precipitation: f * 0.1 + i * 0.01, rain: f * 0.1 + i * 0.01, snowfall: i * 0.02, cloudCover: (f * 10 + i) % 101 },
    fc: null,
  })));
  return { frames, times, gridStep: 0.25 };
}

// ── ۱ — برش از ساعت اسلات ───────────────────────────────────────────

describe('۳۱ دسامبر — برش فریم‌ها از ساعت اسلات', () => {
  test('۴۸ فریم صبح → ۲۵ فریم از ۲۱:۰۰ همین امروز', () => {
    const s = sliceFramesFromSlot(fakeData(), '2026-12-30', '21:30');
    expect(s).not.toBeNull();
    expect(s!.times.length).toBe(25);
    expect(s!.times[0]).toBe('2026-12-30T21:00');
    expect(s!.times[24]).toBe('2026-12-31T21:00'); // ۲۴ ساعت بعد
    expect(s!.frames.length).toBe(25);
    expect(s!.gridStep).toBe(0.25);
    // دادهٔ همان فریمِ ۲۱:۰۰ (اندیس ۱۶ در دادهٔ ۴۸فریمی) حفظ شده
    expect(s!.frames[0]![0]!.cur.precipitation).toBeCloseTo(1.6, 5);
  });

  test('نبود ساعتِ اسلات در داده → null صادقانه', () => {
    const d = fakeData();
    const onlyMorning = { frames: d.frames.slice(0, 5), times: d.times.slice(0, 5), gridStep: d.gridStep };
    expect(sliceFramesFromSlot(onlyMorning, '2026-12-30', '21:30')).toBeNull();
    expect(sliceFramesFromSlot(d, '2026-12-29', '21:30')).toBeNull(); // روزِ دیگر
    expect(sliceFramesFromSlot(d, '2026-12-30', 'xx:xx')).toBeNull(); // ساعت خراب
  });
});

// ── ۲ — فشرده‌سازی/بازگشایی ────────────────────────────────────────

describe('۳۱ دسامبر — کش فشرده و بازگشایی', () => {
  test('round-trip: نقاط، بارش/برف/ابر و زمان‌ها محفوظ؛ باران از «بارش − برف»', () => {
    const sliced = sliceFramesFromSlot(fakeData(), '2026-12-30', '21:30')!;
    const cache = compactRadarCache(sliced, '2026-12-30', 1_703_000_000_000);
    expect(cache).not.toBeNull();
    expect(cache!.v).toBe(1);
    expect(cache!.dateKey).toBe('2026-12-30');
    expect(cache!.pts.length).toBe(25);
    expect(cache!.samples.length).toBe(25);
    const back = expandRadarCache(cache!);
    expect(back.frames.length).toBe(25);
    expect(back.times[0]).toBe('2026-12-30T21:00');
    expect(back.gridStep).toBe(0.25);
    const c0 = back.frames[0]![0]!.cur;
    expect(c0.precipitation).toBeCloseTo(1.6, 5);
    expect(c0.rain).toBeCloseTo(Math.max(0, 1.6 - 0), 5); // برفِ نقطهٔ صفر = 0
    expect(c0.cloudCover).toBe(Math.round((16 * 10 + 0) % 101));
    // نقطهٔ دوم برف دارد → باران = بارش − برف
    const c1 = back.frames[0]![1]!.cur;
    expect(c1.rain).toBeCloseTo(c1.precipitation - c1.snowfall, 5);
  });

  test('دادهٔ کم‌نقطه → null (کشِ ناقص نوشته نمی‌شود)', () => {
    const d = fakeData();
    const tiny = { frames: [d.frames[0]!.slice(0, 2)], times: d.times.slice(0, 1), gridStep: d.gridStep };
    expect(compactRadarCache(tiny, '2026-12-30')).toBeNull();
  });
});

// ── ۳ — خواندن/نوشتن فایل ───────────────────────────────────────────

describe('۳۱ دسامبر — فایل کش', () => {
  let dir = '';
  beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'raadban-radar-')); });
  test('radarCachePathFor — کنار state', () => {
    expect(radarCachePathFor('bot/state.json')).toBe('bot/radar-cache.json');
    expect(radarCachePathFor('state.json')).toBe('radar-cache.json');
  });
  test('نوشتن → خواندنِ همان روز؛ روز دیگر/کهنه/خراب → null', () => {
    const statePath = join(dir, 'state.json');
    const now = 1_703_000_000_000;
    const sliced = sliceFramesFromSlot(fakeData(), '2026-12-30', '21:30')!;
    const cache = compactRadarCache(sliced, '2026-12-30', now)!;
    expect(writeRadarCache(statePath, cache)).toBe(true);
    const got = readRadarCache(statePath, '2026-12-30', now + 3600_000);
    expect(got).not.toBeNull();
    expect(got!.frames.length).toBe(25);
    expect(readRadarCache(statePath, '2026-12-29', now + 3600_000)).toBeNull(); // روز دیگر
    expect(readRadarCache(statePath, '2026-12-30', now + 23 * 3600_000)).not.toBeNull(); // ۲۳h — کشِ عصرگاهیِ فردا (سقف ۲۵h)
    expect(readRadarCache(statePath, '2026-12-30', now + 26 * 3600_000)).toBeNull(); // کهنه (>۲۵h)
    writeFileSync(radarCachePathFor(statePath), '{خراب', 'utf8');
    expect(readRadarCache(statePath, '2026-12-30', now)).toBeNull(); // JSON خراب
  });
});

// ── ۴ — parseForecastFrames با steps ────────────────────────────────

describe('۳۱ دسامبر — parseForecastFrames با steps پارامتری', () => {
  test('۴۸ گام → ۴۸ فریم؛ پیش‌فرض ۲۵ فریم (رفتار پیشین)', () => {
    const grid = [{ lat: 35.7, lon: 51.4 }, { lat: 32.6, lon: 51.7 }];
    const hourly = { precipitation: Array(48).fill(0.4), snowfall: Array(48).fill(0), cloud_cover: Array(48).fill(10) };
    const json = [{ hourly }, { hourly }];
    const f48 = parseForecastFrames(json, grid, Array.from({ length: 48 }, (_, i) => i));
    expect(f48.length).toBe(48);
    const f25 = parseForecastFrames(json, grid);
    expect(f25.length).toBe(25);
  });
});

// ── ۶ — هدف پیش‌واکشی فرصت‌طلبانه (۱ ژانویه) ─────────────────────

describe('۱ ژانویه ۲۰۲۷ — radarPrefetchTargetKey (ممیزی ۳۱ دسامبر: پنجرهٔ غلتان سهمیه)', () => {
  test('پیش از اسلات → همین امروز؛ پس از اسلات → فردا', () => {
    expect(radarPrefetchTargetKey('2026-12-31', '04:01', '21:30')).toBe('2026-12-31');
    expect(radarPrefetchTargetKey('2026-12-31', '12:00', '21:30')).toBe('2026-12-31');
    expect(radarPrefetchTargetKey('2026-12-31', '21:29', '21:30')).toBe('2026-12-31');
    expect(radarPrefetchTargetKey('2026-12-31', '21:30', '21:30')).toBe('2027-01-01');
    expect(radarPrefetchTargetKey('2026-12-31', '23:59', '21:30')).toBe('2027-01-01');
    expect(radarPrefetchTargetKey('2026-12-31', '00:00', '21:30')).toBe('2026-12-31');
  });
  test('مرز ماه/سال و ورودی نامعتبر', () => {
    expect(radarPrefetchTargetKey('2026-12-31', '22:00', '21:30')).toBe('2027-01-01');
    expect(radarPrefetchTargetKey('2027-02-28', '23:00', '21:30')).toBe('2027-03-01');
    expect(radarPrefetchTargetKey('bad-date', '12:00', '21:30')).toBeNull();
    expect(radarPrefetchTargetKey('2026-12-31', 'ساعت', '21:30')).toBeNull();
    expect(radarPrefetchTargetKey('2026-12-31', '12:00', '')).toBeNull();
  });
});

// ── ۵ — سیم‌کشی ─────────────────────────────────────────────────────

describe('۳۱ دسامبر — سیم‌کشی کش در ربات و workflow', () => {
  test('radar block: کش اول، بعد مسیر زنده', () => {
    expect(SRC_BOT).toContain('const cachedRadar = readRadarCache(CFG.stateFile, pNow.dateKey, Date.now());');
    expect(SRC_BOT).toContain('fc = await renderForecastGif(rainDate, cachedRadar)');
    expect(SRC_BOT).toContain('if (!fc) {\n        fc = await fetchForecastGif(rainDate)');
  });
  test('پیش‌واکشی فرصت‌طلبانه — هدفِ امروز/فردا با radarPrefetchTargetKey + ۴۸ ساعت', () => {
    // ۱ ژانویه ۲۰۲۷ — پنجرهٔ ثابت صبحگاهی برداشته شد (سهمیهٔ غلتان ۲۴ساعته؛ کاوش ۰۴:۰۱ هم صفر دید)
    expect(SRC_BOT).not.toContain("pNow.hhmm >= '04:00' && pNow.hhmm <= '06:30'");
    expect(SRC_BOT).toContain('radarPrefetchTargetKey(pNow.dateKey, pNow.hhmm, dSettings.weatherHour)');
    expect(SRC_BOT).toContain('daily.lastRadarPrefetchKey !== radarTargetKey');
    expect(SRC_BOT).toContain('fetchForecastFramesData(rainDate0, 25_000, 48)');
    expect(SRC_BOT).toContain('sliceFramesFromSlot(data, radarTargetKey, dSettings.weatherHour)');
    expect(SRC_BOT).toContain('writeRadarCache(CFG.stateFile, cache)');
    expect(SRC_BOT).toContain('lastRadarPrefetchKey?: string;');
  });
  test('forecast-gif: جدا شدن واکشی از رندر', () => {
    expect(SRC_FC).toContain('export async function fetchForecastFramesData(');
    expect(SRC_FC).toContain('export async function renderForecastGif(');
    expect(SRC_FC).toContain('export async function fetchForecastGif(');
  });
  test('workflow: بارگذاری و ثبت radar-cache.json روی bot-state', () => {
    expect(YML).toContain('git show FETCH_HEAD:bot/radar-cache.json > bot/radar-cache.json');
    expect(YML).toContain('BLOB_RADAR=$(git hash-object -w bot/radar-cache.json)');
    expect(YML).toContain("printf '100644 blob %s\\tradar-cache.json\\n' \"$BLOB_RADAR\"");
  });
});
