/**
 * پیش‌نمایش واقعی چهار چارت روزانه بازار — همان مسیرِ ربات:
 * واکشی واقعی تاریخچه (tgju/CoinGecko/stooq/Yahoo/tsetmc) → رندر PNG.
 * استثنا: tsetmc از محیط آزمایشی در دسترس نیست → چارت هم‌وزن با «دادهٔ نمونهٔ
 * برچسب‌خورده» رندر می‌شود تا چیدمان دیده شود؛ در ربات واقعی از بورس تهران می‌آید.
 * خروجی: download/preview/chart-*.png
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fetchDollarSeries, fetchBtcSeries, fetchBrentSeries, renderMarketCharts, cleanSeries, type ChartSeries, type DayPoint } from '../bot/market-chart';

// ---------- واکشی واقعی ----------
const usd = await fetchDollarSeries();
console.log(`دلار: ${usd ? `${usd.points.length} روز از ${usd.source} — آخر: ${usd.points[usd.points.length - 1].v} تومان (${usd.points[usd.points.length - 1].d})` : 'ناموفق'}`);

const btc = await fetchBtcSeries();
console.log(`بیت‌کوین: ${btc ? `${btc.points.length} روز از ${btc.source} — آخر: ${btc.points[btc.points.length - 1].v} دلار` : 'ناموفق'}`);

const oil = await fetchBrentSeries();
console.log(`برنت: ${oil ? `${oil.points.length} روز از ${oil.source} — آخر: ${oil.points[oil.points.length - 1].v} دلار` : 'ناموفق'}`);

console.log('هم‌وزن: tsetmc از محیط آزمایشی در دسترس نیست — چارت با دادهٔ نمونهٔ برچسب‌خورده رندر می‌شود (در ربات: بورس تهران)');

// ---------- نمونهٔ برچسب‌خوردهٔ هم‌وزن — ۳۰ روز کاری اخیر، مقدارهای محتمل حول ۱٫۲۲ میلیون ----------
const hamvaznSample: DayPoint[] = [];
{
  const d = new Date(Date.UTC(2026, 10, 12)); // ۱۲ نوامبر ۲۰۲۶ — جلو به عقب، فقط روزهای کاری
  let v = 1218400;
  while (hamvaznSample.length < 30) {
    const wd = d.getUTCDay();
    if (wd !== 5 && wd !== 6) {
      const i = hamvaznSample.length;
      v += Math.round(Math.sin(i / 3.2) * 4200 + ((i * 37) % 23 - 11) * 90);
      hamvaznSample.unshift({ d: d.toISOString().slice(0, 10), v: Math.max(1_180_000, v) });
    }
    d.setUTCDate(d.getUTCDate() - 1);
  }
}
const hamvazn: ChartSeries = { points: cleanSeries(hamvaznSample)!, source: 'نمونهٔ چیدمان — در ربات: بورس تهران' };

const charts = await renderMarketCharts([
  { key: 'usd', title: 'دلار', unitLabel: 'تومان', color: '#0f766e', series: usd },
  { key: 'btc', title: 'بیت‌کوین', unitLabel: 'دلار', color: '#d97706', series: btc },
  { key: 'oil', title: 'نفت برنت', unitLabel: 'دلار', color: '#1d4ed8', series: oil },
  { key: 'hamvazn', title: 'شاخص هم‌وزن بورس', unitLabel: 'شاخص', color: '#7c3aed', series: hamvazn },
]);

mkdirSync('/home/z/my-project/download/preview', { recursive: true });
for (const ch of charts) {
  const out = `/home/z/my-project/download/preview/chart-${ch.key}.png`;
  writeFileSync(out, ch.png);
  console.log(`→ ${out} — ${ch.width}x${ch.height} — ${(ch.png.length / 1024).toFixed(0)}KB | ${ch.title}`);
}
console.log(`رندر شد: ${charts.length}/۴`);
