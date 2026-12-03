/** پیش‌نمایش بازطراحی ۴ دسامبر — سه خواستهٔ رادار/نقشهٔ هواشناسی:
 *  ۱) «هر پیکسل رو کوچیک‌تر کن تا نقشهٔ هواشناسی نرم‌تر بشه» — گرید ۰٫۷°→۰٫۴° + لکه‌های ریزتر
 *  ۲) «ساعت رو بزرگ‌تر کن و بیار سمت چپ» — ساعت فونت ۴۰ در سمت چپ سربرگ
 *  ۳) «اسم هر استان رو تا جای ممکن بنداز داخل محدودهٔ استان» — لایهٔ نام استان‌ها
 *  دادهٔ ساختگیِ توسعه؛ هیچ‌وقت به کانال نمی‌رود — فقط بازبینی چشمی. */
import { writeFileSync } from 'node:fs';
import { makeForecastFrameSvg, stepLabelFa, blobRadius, FORECAST_STEPS } from '../bot/forecast-gif';
import {
  capitalsSvg, placeCapitalLabels, placeCapitalLabelsMeasured, placeProvinceNameLabels,
  provinceNamesSvg, provinceNamesSvgMeasured, estLabelWidth,
} from '../bot/iran-map-base';
import { buildIranGrid } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';
import type { RadarCell } from '../bot/iran-radar';

const date = tripleDateOf('2026-12-04', 'Asia/Tehran', 'umalqura');
const grid = buildIranGrid(0.4);
console.log('گرید ۰٫۴°:', grid.length, 'نقطه (پیشین ۰٫۷°: ~۳۱۶)');
console.log('لکه‌ها (سطح ۰/۱/۲):', blobRadius(0), blobRadius(1), blobRadius(2), 'px — پیشین ۴۶/۵۴/۶۲');

// میدان ساختگی: نوار بارانی شمال‌غرب + برف زاگرس + ابری جنوب‌شرق + باران خزر
const cells: RadarCell[] = grid.map((g) => {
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
});

const sharp = (await import('sharp')).default;
// چینش‌ها — اندازه‌گیری واقعی + لایهٔ نام استان‌ها (خواستهٔ ۴ دسامبر)
const capsPlaced = await placeCapitalLabelsMeasured().catch(() => placeCapitalLabels());
const capsBlock = capitalsSvg(capsPlaced);
const provBlock = await provinceNamesSvgMeasured(capsPlaced).catch(() => '');
const est = placeProvinceNameLabels((n, size) => estLabelWidth(n) * (size / 17));
console.log('نام استان‌های جاافتاده (تخمینی):', est.length, 'از ۳۱ —', est.map((p) => p.name).join('، '));

for (const t of [0, 7, 15]) {
  const clock = `${String((18 + t) % 24).padStart(2, '0')}:00`;
  const svg = makeForecastFrameSvg(date, cells, clock, stepLabelFa(t), capsBlock, provBlock);
  const png = await sharp(Buffer.from(svg), { density: 108 }).png().toBuffer();
  writeFileSync(`download/preview-dec4-radar-t${t}.png`, png);
  console.log(`فریم t+${t}:`, png.length, 'بایت');
}

// ── گیف کامل ۲۵فریمی (همان خط تولید: گرید ۰٫۴° + آلفای گروهی + نام استان‌ها) ──
// اثبات اینکه حجم گیف واقعی هنوز در سقف ۸MB می‌ماند (مسیر انکود تطبیقی ۱٫۵×→۱×)
const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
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
for (const density of [108, 72]) {
  const encoder = GIFEncoder();
  for (let i = 0; i < FORECAST_STEPS.length; i++) {
    const t = FORECAST_STEPS[i]!;
    const clock = `${String((18 + t) % 24).padStart(2, '0')}:00`;
    const svg = makeForecastFrameSvg(date, frames[i]!, clock, stepLabelFa(t), capsBlock, provBlock);
    const { data, info } = await sharp(Buffer.from(svg), { density }).raw().toBuffer({ resolveWithObject: true });
    const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const palette = quantize(u8, 256);
    const index = applyPalette(u8, palette);
    encoder.writeFrame(index, info.width, info.height, { palette, delay: 550 });
  }
  encoder.finish();
  const gif = Buffer.from(encoder.bytes());
  writeFileSync(`download/preview-dec4-forecast-24h-d${density}.gif`, gif);
  console.log(`گیف کامل ۲۵فریمی در تراکم ${density}:`, (gif.length / 1024 / 1024).toFixed(2), 'MB');
}
