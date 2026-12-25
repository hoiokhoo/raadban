/** تست زندهٔ سرتاسری — گیف پیش‌بینی با نردبان جدید (۰٫۲۵° اول): آیا سهمیه جواب می‌دهد؟
 *  چه گامی برنده شد؟ چند نقطه؟ سایز/فریم‌های گیف؟ (بدون ارسال تلگرام) */
import { fetchForecastGif } from '../bot/forecast-gif';
import { buildIranGrid } from '../bot/iran-radar';
import { tripleDateOf } from '../bot/calendar';
import { writeFileSync } from 'node:fs';

for (const step of [0.25, 0.4]) {
  const n = buildIranGrid(step).length;
  console.log(`گرید ${step}°: ${n} نقطه — وزن سهمیه ≈ ${(0.4 * n).toFixed(0)}`);
}

const date = tripleDateOf(new Date().toISOString().slice(0, 10), 'Asia/Tehran', 'umalqura');
const t0 = Date.now();
const fc = await fetchForecastGif(date).catch((e) => {
  console.log('ERR', e);
  return null;
});
const dt = (Date.now() - t0) / 1000;
if (!fc) {
  console.log(`❌ گیف ساخته نشد (${dt.toFixed(1)}s)`);
} else {
  console.log(`✅ گیف ${fc.width}×${fc.height} — ${(fc.gif.length / 1e6).toFixed(2)}MB — ${dt.toFixed(1)}s — گام گرید برنده: ${fc.gridStep}°`);
  writeFileSync('download/dec25pm-live-forecast.gif', fc.gif);
  // شمار فریم‌ها از بلوک‌های header GIF
  let frames = 0;
  for (let i = 6; i < fc.gif.length - 1; i++) if (fc.gif[i] === 0x21 && fc.gif[i + 1] === 0xf9) frames++;
  console.log(`فریم‌ها: ${frames}`);
}
