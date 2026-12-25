/** بازبینی چشمی ۲۵ دسامبر — دو فریم گیف پیش‌بینی (۲۰:۰۰ شب و ۱۰:۰۰ فردا) با طراحی جدید
 *  (ساعت درشت + پنل «راهنمای نقشه» کنار نقشه + رنگ‌های سبز/آبی/سفید) — PNG برای نگاه. */
import { writeFileSync } from 'node:fs';
import { makeForecastFrameSvg, stepLabelFa, FORECAST_STEPS, FRAME_W } from '../bot/forecast-gif';
import { capitalsSvgMeasured, capitalsSvg } from '../bot/iran-map-base';
import { buildIranGrid } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';
import type { RadarCell } from '../bot/iran-radar';

const date = tripleDateOf('2026-12-25', 'Asia/Tehran', 'umalqura');
const grid = buildIranGrid(0.7);
const frames: RadarCell[][] = FORECAST_STEPS.map((t) =>
  grid.map((g) => {
    const drift = t * 0.35;
    const d = Math.abs(g.lon - (49 + drift)) + Math.abs(g.lat - 36.5) * 1.6;
    if (d < 2.6) {
      const heavy = d < 1.1;
      return { lat: g.lat, lon: g.lon, cur: { precipitation: heavy ? 6.5 : 2.2, rain: heavy ? 6.5 : 2.2, snowfall: g.lat > 36.4 ? (heavy ? 1.6 : 0.5) : 0 }, fc: null };
    }
    if (d < 4.6) return { lat: g.lat, lon: g.lon, cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 85 }, fc: null };
    return { lat: g.lat, lon: g.lon, cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 15 }, fc: null };
  }),
);

const sharp = (await import('sharp')).default;
const capsBlock = await capitalsSvgMeasured().catch(() => capitalsSvg());
for (const [i, t] of [[0, 0], [12, 12]] as const) {
  const clock = `${String((22 + t) % 24).padStart(2, '0')}:00`;
  const svg = makeForecastFrameSvg(date, frames[i]!, clock, stepLabelFa(t), capsBlock);
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  writeFileSync(`download/dec25-preview-frame-t${t}.png`, png);
  console.log(`frame t=${t}: ${png.length} bytes — clock=${clock}`);
}
console.log('FRAME_W =', FRAME_W);
