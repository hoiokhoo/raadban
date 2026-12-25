/** شبیه‌سازی مونتاژ گیف با گرید ریز ۰٫۲۵° — بی‌خطر برای سهمیه:
 *  همان مسیر encodeAt (نردبان تراکم ۱٫۵× → ۱×) با دادهٔ سینتیکی روی ~۲٬۵۰۰ نقطه × ۲۵ فریم.
 *  پاسخ به: آیا پیکسل‌های ریزتر گیف را سنگین/کندِ خارج از سقف می‌کنند؟ */
import { makeForecastFrameSvg, stepLabelFa, FORECAST_STEPS, FORECAST_FRAME_DELAY_MS, FORECAST_LAST_DELAY_MS } from '../bot/forecast-gif';
import { placeCapitalLabelsMeasured, capitalsSvg, provinceNamesSvgMeasured } from '../bot/iran-map-base';
import { buildIranGrid } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';
import type { RadarCell } from '../bot/iran-radar';
import { writeFileSync } from 'node:fs';

const date = tripleDateOf('2026-12-25', 'Asia/Tehran', 'umalqura');
const GRID = 0.25;
const grid = buildIranGrid(GRID);
console.log(`گرید ${GRID}°: ${grid.length} نقطه`);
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
const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
const capsPlaced = await placeCapitalLabelsMeasured().catch(() => placeCapitalLabels());
const capsBlock = capitalsSvg(capsPlaced);
const provBlock = await provinceNamesSvgMeasured(capsPlaced).catch(() => '');

const t0 = Date.now();
const frameSvgs: string[] = [];
for (let i = 0; i < FORECAST_STEPS.length; i++) {
  const cells = frames[i]!;
  const t = FORECAST_STEPS[i]!;
  frameSvgs.push(makeForecastFrameSvg(date, cells, `${String((22 + t) % 24).padStart(2, '0')}:00`, stepLabelFa(t), capsBlock, provBlock, GRID));
}
console.log(`SVG فریم‌ها: ${frameSvgs.length} — ${(Date.now() - t0) / 1000}s — بزرگ‌ترین: ${(Math.max(...frameSvgs.map((s) => s.length)) / 1024).toFixed(0)}KB`);

const encodeAt = async (density: number) => {
  const t1 = Date.now();
  const encoder = GIFEncoder();
  let lastW = 0, lastH = 0;
  for (let i = 0; i < frameSvgs.length; i++) {
    const { data, info } = await sharp(Buffer.from(frameSvgs[i]!), { density }).raw().toBuffer({ resolveWithObject: true });
    lastW = info.width; lastH = info.height;
    const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const palette = quantize(u8, 256);
    const index = applyPalette(u8, palette);
    encoder.writeFrame(index, info.width, info.height, { palette, delay: i === frameSvgs.length - 1 ? FORECAST_LAST_DELAY_MS : FORECAST_FRAME_DELAY_MS });
  }
  encoder.finish();
  const gif = Buffer.from(encoder.bytes());
  console.log(`تراکم ${density}: ${gif.length / 1e6}MB — ${(Date.now() - t1) / 1000}s — ${lastW}×${lastH}`);
  return gif;
};
const g15 = await encodeAt(108);
if (g15.length > 8_000_000) {
  console.log('بالای سقف ۸MB → همان نردبان ۱×');
  const g1 = await encodeAt(72);
  writeFileSync('download/dec25pm-simulated-forecast-025.gif', g1);
} else {
  writeFileSync('download/dec25pm-simulated-forecast-025.gif', g15);
}
console.log(`مجموع: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
