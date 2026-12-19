/**
 * دیاگ ۲۰ دسامبر — چرا گیف «پیش‌بینی ساعتی بارش» (نقشهٔ رادار) روی رانر خالی می‌ماند؟
 * بازتولید دقیق همان درخواستِ fetchForecastGif: گرید ۰٫۴°، تکه‌های ۳۵۰نقطه‌ای.
 */
import { buildIranGrid } from '../bot/iran-radar';
import { buildOpenMeteoHourlyUrl, parseForecastFrames, parseHourlyAt } from '../bot/forecast-gif';

const grid = buildIranGrid(0.4);
console.log(`grid points: ${grid.length}`);
const perChunk = 350;
const parts: Array<Array<{ lat: number; lon: number }>> = [];
for (let off = 0; off < grid.length; off += perChunk) parts.push(grid.slice(off, off + perChunk));
console.log(`chunks: ${parts.length} (sizes: ${parts.map((p) => p.length).join(', ')})`);

for (let i = 0; i < parts.length; i++) {
  const part = parts[i]!;
  const url = buildOpenMeteoHourlyUrl(part.map((g) => g.lat), part.map((g) => g.lon));
  console.log(`\n--- chunk ${i + 1 }: ${part.length} pts, url len=${url.length}`);
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36' },
      signal: AbortSignal.timeout(25_000),
    });
    console.log(`status: ${res.status} (${(Date.now() - t0) / 1000}s)`);
    const text = await res.text();
    console.log(`body length: ${text.length}`);
    if (!res.ok) {
      console.log(`body head: ${text.slice(0, 400)}`);
      continue;
    }
    const json = JSON.parse(text);
    const list = Array.isArray(json) ? json : [json];
    console.log(`json entries: ${list.length}`);
    const first = list[0] as { hourly?: { time?: string[]; precipitation?: number[] } };
    console.log(`hourly.time: ${first?.hourly?.time?.slice(0, 2).join(' .. ')} (${first?.hourly?.time?.length ?? 0})`);
    // چند نقطه با بارش؟
    let wet = 0;
    for (const p of list) {
      const s = parseHourlyAt(p, 0);
      if (s && s.precipitation > 0) wet++;
    }
    console.log(`points with precipitation>0 at t=0: ${wet}/${list.length}`);
    await new Promise((r) => setTimeout(r, 250));
  } catch (e) {
    console.log(`FAILED after ${(Date.now() - t0) / 1000}s: ${String(e)}`);
  }
}

// و در پایان: کل فریم‌ها
const all: unknown[] = [];
for (const part of parts) {
  const url = buildOpenMeteoHourlyUrl(part.map((g) => g.lat), part.map((g) => g.lon));
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) { console.log(`\nrefetch fail: ${res.status}`); process.exit(1); }
  const json = await res.json();
  all.push(...(Array.isArray(json) ? json : [json]));
}
const frames = parseForecastFrames(all, grid);
console.log(`\nframes parsed: ${frames.length}`);
const wetCells = frames[0]?.filter((c) => c.cur.precipitation > 0).length ?? 0;
console.log(`wet cells at t=0: ${wetCells} / ${frames[0]?.length ?? 0}`);
