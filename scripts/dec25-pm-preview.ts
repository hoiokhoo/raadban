/** بازبینی چشمی ۲۵ دسامبر (بعدازظهر) — «ساعت رو بزرگتر کن و ببرش سمت اون ور» +
 *  «پیکسل های رادار رو هم ریز تر کن تا کیفیت پیشبینی جزییات بیشتری داشته باشه»:
 *  دو فریم PNG — گام ۰٫۲۵° (ریزِ جدید) در برابر ۰٫۴° (پیشین) برای مقایسهٔ جزئیات. */
import { writeFileSync } from 'node:fs';
import { makeForecastFrameSvg, stepLabelFa, FORECAST_STEPS, FRAME_W } from '../bot/forecast-gif';
import { capitalsSvgMeasured, capitalsSvg } from '../bot/iran-map-base';
import { buildIranGrid } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';
import type { RadarCell } from '../bot/iran-radar';

const date = tripleDateOf('2026-12-25', 'Asia/Tehran', 'umalqura');

/** ساخت دادهٔ سینتیکیِ سامانهٔ بارش روی گرید داده‌شده (قطرهٔ شمال‌غرب + میدان ابر) */
const buildFrames = (stepDeg: number): RadarCell[][] => {
  const grid = buildIranGrid(stepDeg);
  return FORECAST_STEPS.map((t) =>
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
};

const sharp = (await import('sharp')).default;
const capsBlock = await capitalsSvgMeasured().catch(() => capitalsSvg());

// فریم t=0 (۲۲:۰۰) و t=12 (۱۰:۰۰ فردا) — در هر دو گام گرید برای مقایسه
for (const stepDeg of [0.25, 0.4]) {
  const frames = buildFrames(stepDeg);
  for (const t of [0, 12]) {
    const clock = `${String((22 + t) % 24).padStart(2, '0')}:00`;
    const svg = makeForecastFrameSvg(date, frames[t]!, clock, stepLabelFa(t), capsBlock, undefined, stepDeg);
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const tag = String(stepDeg).replace('.', '-');
    writeFileSync(`download/dec25pm-preview-step${tag}-t${t}.png`, png);
    console.log(`step=${stepDeg} t=${t}: ${png.length} bytes — clock=${clock}`);
  }
}
console.log('FRAME_W =', FRAME_W);
