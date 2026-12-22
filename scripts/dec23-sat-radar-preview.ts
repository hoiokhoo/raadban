/**
 * پیش‌نمایش ۲۳ دسامبر — رادار ماهواره‌ای GIBS/GPM IMERG روی ایران (خودت ببین):
 * تولید واقعی گیف + بازبینی پیکسلی بارش داخل مرز ایران.
 */
import { fetchSatRadarGif } from '../bot/sat-radar';
import { tripleDateOf } from '../bot/calendar';
import { writeFileSync } from 'node:fs';

const date = tripleDateOf('2026-12-23', 'Asia/Tehran', ' Astronomical');
console.log('📅 date:', date.shamsi);
const t0 = Date.now();
const g = await fetchSatRadarGif(date);
console.log(`⏱ ${(Date.now() - t0) / 1000}s`);
if (!g) { console.log('❌ گیف ساخته نشد'); process.exit(1); }
console.log(`✅ گیف رادار ماهواره‌ای: ${g.width}×${g.height}, ${g.gif.length} bytes, clearSky=${g.clearSky}, latestFrame=${g.latestFrameFa}`);
writeFileSync('/tmp/sat-radar.gif', g.gif);
writeFileSync('/home/z/my-project/download/sat-radar-sample.gif', g.gif);
console.log('نوشته شد: /tmp/sat-radar.gif و download/sat-radar-sample.gif');
