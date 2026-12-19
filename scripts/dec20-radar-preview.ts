/** پیش‌نمایش ۲۰ دسامبر — نردبان تفکیک روی میدان ساختگیِ همان preview-dec4:
 *  سه پلهٔ ۰٫۴° / ۰٫۸° / ۱٫۲° با همان فیلد بارش تا بازبینی چشمی اینکه پله‌های درشت
 *  (برای روزهای سهمیهٔ IP) هنوز پوشش پیوسته و خوانا دارند. هیچ ارسالی — فقط تصویر. */
import { writeFileSync } from 'node:fs';
import { makeForecastFrameSvg, stepLabelFa, gridSpacingPx } from '../bot/forecast-gif';
import { capitalsSvg, placeCapitalLabels, placeCapitalLabelsMeasured, provinceNamesSvgMeasured } from '../bot/iran-map-base';
import { buildIranGrid } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';
import type { RadarCell } from '../bot/iran-radar';

const date = tripleDateOf('2026-12-20', 'Asia/Tehran', 'umalqura');
const sharp = (await import('sharp')).default;
const capsPlaced = await placeCapitalLabelsMeasured().catch(() => placeCapitalLabels());
const capsBlock = capitalsSvg(capsPlaced);
const provBlock = await provinceNamesSvgMeasured(capsPlaced).catch(() => '');

// همان فیلد ساختگی preview-dec4 (نوار بارانی شمال‌غرب + برف زاگرس + ابری جنوب‌شرق)
function field(g: { lat: number; lon: number }): RadarCell {
  const d = Math.abs(g.lon - 49) + Math.abs(g.lat - 36.5) * 1.6;
  if (d < 2.6) {
    const heavy = d < 1.1;
    return { lat: g.lat, lon: g.lon, cur: { precipitation: heavy ? 6.5 : 2.2, rain: heavy ? 6.5 : 2.2, snowfall: g.lat > 36.4 ? (heavy ? 1.6 : 0.5) : 0 }, fc: null };
  }
  const zagros = Math.abs(g.lon - 51.5) + Math.abs(g.lat - 31.5) * 1.4;
  if (zagros < 2.2) return { lat: g.lat, lon: g.lon, cur: { precipitation: 1.2, rain: 0, snowfall: 1.2 }, fc: null };
  const casp = Math.abs(g.lat - 37.2) < 0.8 && g.lon > 50 && g.lon < 55;
  if (casp) return { lat: g.lat, lon: g.lon, cur: { precipitation: 0.8, rain: 0.8, snowfall: 0 }, fc: null };
  const se = g.lat < 29 && g.lon > 58;
  if (se) return { lat: g.lat, lon: g.lon, cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 88 }, fc: null };
  return { lat: g.lat, lon: g.lon, cur: { precipitation: 0, rain: 0, snowfall: 0, cloudCover: 12 }, fc: null };
}

for (const step of [0.4, 0.8, 1.2]) {
  const grid = buildIranGrid(step);
  const cells = grid.map(field);
  const svg = makeForecastFrameSvg(date, cells, '18:00', stepLabelFa(0), capsBlock, provBlock, step);
  const png = await sharp(Buffer.from(svg), { density: 108 }).png().toBuffer();
  const tag = String(step).replace('.', '_');
  writeFileSync(`download/dec20-grid-${tag}.png`, png);
  console.log(`گرید ${step}°: ${grid.length} نقطه، فاصله ${gridSpacingPx(step)}px، فریم ${png.length} بایت → download/dec20-grid-${tag}.png`);
}
