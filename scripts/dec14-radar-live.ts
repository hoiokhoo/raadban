/** آزمون زندهٔ رادار — همان مسیر تولید: کاشی‌های آخرین فریم را واکشی،
 * ترکیب کن و یک فریم کامل (SVG ربات) رندر کن تا ببینیم کاربر چه می‌بیند. */
import { fetchRadarGif } from '../bot/radar-gif';
import { tripleDateOf } from '../bot/calendar';
import { writeFileSync } from 'node:fs';

async function main() {
  const now = Date.now();
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', dateStyle: 'short' }).format(new Date(now)); // YYYY-MM-DD
  const triple = tripleDateOf(p, 'Asia/Tehran', 'umalqura');
  const t0 = Date.now();
  const gif = await fetchRadarGif(triple, 20_000);
  if (!gif) {
    console.log('fetchRadarGif → null (شکست صادقانه)');
    return;
  }
  console.log(`GIF: ${gif.gif.length} bytes ${gif.width}x${gif.height} در ${Date.now() - t0}ms`);
  writeFileSync('/tmp/radar-live.gif', gif.gif);
  console.log('نوشته شد: /tmp/radar-live.gif');
}
main();
