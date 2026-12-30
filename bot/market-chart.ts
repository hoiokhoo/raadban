/**
 * چارت‌های خطی روزانه زیر گزارش بازار — خواستهٔ کاربر (۱۳ نوامبر ۲۰۲۶):
 * «زیر قیمت‌ها چهار عکس از چارت خطی و روزانهٔ قیمت بیت‌کوین، دلار، نفت و هم‌وزن بورس».
 *
 * معماری (همان صراحتِ بقیهٔ بات):
 *  - پارسرها خالص و تست‌پذیرند؛ هر دادهٔ نامعتبر حذف می‌شود؛ سری کمتر از ۵ روز → null (هیچ چارت ساختگی).
 *  - منابع (به ترتیب پشتیبانی):
 *      دلار:  tgju summary-table-data (price_dollar_rl — ریال → تومان)
 *      بیت‌کوین: CoinGecko (دلار) → پشتیبان Binance klines (دلار)
 *      نفت برنت: tgju (oil_brent) → پشتیبان stooq CSV → پشتیبان Yahoo (BZ=F)
 *      هم‌وزن بورس: tsetmc — کد شاخص از فهرست شاخص‌ها (GetIndexB1LastAll) با نام
 *        «شاخص کل هم‌وزن» پیدا می‌شود (هیچ کد هاردکد) و تاریخچه از GetIndexB2History می‌آید.
 *  - رندر: SVG برداری با فونت وزیرمتن → PNG با resvg (همان موتور کارت هواشناسی)؛
 *    هر شکست → null صادقانه و آن چارت ارسال نمی‌شود.
 *  - چارت‌ها «زیر» پیام قیمت‌ها می‌آیند (بعد از پیام متن بازار، عکس به‌عکس).
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { faToEnDigits, faGroup } from './market';

// ---------- سری روزانه ----------

export interface DayPoint {
  /** تاریخ ISO «2026-11-12» */
  d: string;
  /** مقدار بسته شدن روز */
  v: number;
}

export interface ChartSeries {
  points: DayPoint[];
  /** منبع واقعی داده — زیر چارت می‌آید (tgju | CoinGecko | Binance | stooq | Yahoo | بورس تهران) */
  source: string;
}

export interface ChartSpec {
  title: string;
  /** برچسب واحد — «تومان» | «دلار» | «شاخص» */
  unitLabel: string;
  color: string;
  series: ChartSeries;
}

/** پاک‌سازی سری: حذف نامعتبر/غیرمثبت، مرتب‌سازی، حذف تاریخ تکراری، برش ۳۰ روز آخر.
 *  کمتر از ۵ نقطهٔ معتبر → null (چارت ناقص هرگز ساخته نمی‌شود). تابع خالص. */
export function cleanSeries(points: DayPoint[], maxDays = 30, minDays = 5): DayPoint[] | null {
  const seen = new Map<string, number>();
  for (const p of points || []) {
    if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.d || ''))) continue;
    const v = Number(p.v);
    if (!Number.isFinite(v) || v <= 0) continue;
    seen.set(p.d, v); // تاریخ تکراری → آخرین مقدار
  }
  const sorted = [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ d, v }));
  const trimmed = sorted.slice(Math.max(0, sorted.length - maxDays));
  return trimmed.length >= minDays ? trimmed : null;
}

// ---------- پارسرها — تابع خالص تست‌پذیر ----------

function isoOfDashed(s: string): string | null {
  const m = faToEnDigits(String(s || '')).trim().match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

/** جدول تاریخچهٔ tgju (summary-table-data) — سطر: [close, open, high, low, حجم, تغییر, تاریخ میلادی, …]
 *  نو به کهن می‌آید → خروجی کهن به نو. toToman=true → قیمت ریال ÷۱۰. */
export function parseTgjuDailyTable(json: unknown, toToman = false): DayPoint[] | null {
  try {
    const rows = (json as { data?: unknown[] })?.data;
    if (!Array.isArray(rows)) return null;
    const out: DayPoint[] = [];
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const v = Number(faToEnDigits(String(row[0] ?? '')).replace(/,/g, ''));
      const d = isoOfDashed(String(row[6] ?? ''));
      if (!d || !Number.isFinite(v) || v <= 0) continue;
      out.push({ d, v: toToman ? v / 10 : v });
    }
    return out.length ? out.reverse() : null; // کهن به نو
  } catch {
    return null;
  }
}

/** CoinGecko market_chart — prices: [[ts(ms), price], …] */
export function parseCoingeckoPrices(json: unknown, tz = 'Asia/Tehran'): DayPoint[] | null {
  try {
    const prices = (json as { prices?: unknown[] })?.prices;
    if (!Array.isArray(prices)) return null;
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    const out: DayPoint[] = [];
    for (const p of prices) {
      if (!Array.isArray(p) || p.length < 2) continue;
      const ts = Number(p[0]);
      const v = Number(p[1]);
      if (!Number.isFinite(ts) || !Number.isFinite(v) || v <= 0) continue;
      out.push({ d: fmt.format(new Date(ts)), v });
    }
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/** Binance klines — سطر: [openTime(ms), open, high, low, close, …] */
export function parseBinanceKlines(json: unknown): DayPoint[] | null {
  try {
    if (!Array.isArray(json)) return null;
    const out: DayPoint[] = [];
    for (const row of json) {
      if (!Array.isArray(row) || row.length < 5) continue;
      const ts = Number(row[0]);
      const v = Number(row[4]);
      if (!Number.isFinite(ts) || !Number.isFinite(v) || v <= 0) continue;
      out.push({ d: new Date(ts).toISOString().slice(0, 10), v });
    }
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/** stooq CSV روزانه — سطر: Date,Open,High,Low,Close,Volume (کهن به نو) */
export function parseStooqDailyCsv(text: string): DayPoint[] | null {
  try {
    const lines = String(text || '').trim().split('\n');
    if (lines.length < 2 || !/^Date,/i.test(lines[0])) return null;
    const out: DayPoint[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      const d = /^\d{4}-\d{2}-\d{2}$/.test(cols[0] || '') ? cols[0] : null;
      const v = Number(cols[4]);
      if (!d || !Number.isFinite(v) || v <= 0) continue;
      out.push({ d, v });
    }
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/** Yahoo chart (BZ=F) — timestamp[] + quote.close[] */
export function parseYahooDailyChart(json: unknown): DayPoint[] | null {
  try {
    const r = (json as { chart?: { result?: Array<{ timestamp?: unknown; indicators?: { quote?: Array<{ close?: unknown[] }> } }> } })?.chart?.result?.[0];
    const ts = r?.timestamp;
    const closes = r?.indicators?.quote?.[0]?.close;
    if (!Array.isArray(ts) || !Array.isArray(closes)) return null;
    const out: DayPoint[] = [];
    for (let i = 0; i < ts.length; i++) {
      const t = Number(ts[i]);
      const v = Number(closes[i]);
      if (!Number.isFinite(t) || !Number.isFinite(v) || v <= 0) continue;
      out.push({ d: new Date(t * 1000).toISOString().slice(0, 10), v });
    }
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/** تاریخچهٔ شاخص tsetmc (GetIndexB2History) — indexB2: [{dEven: yyyymmdd, xNivInuClMresIbs: بسته}, …] */
export function parseTsetmcIndexHistory(json: unknown): DayPoint[] | null {
  try {
    const rows = (json as { indexB2?: Array<{ dEven?: unknown; xNivInuClMresIbs?: unknown }> })?.indexB2;
    if (!Array.isArray(rows)) return null;
    const out: DayPoint[] = [];
    for (const r of rows) {
      const d = faToEnDigits(String(r?.dEven ?? '')).trim();
      const v = Number(r?.xNivInuClMresIbs);
      if (!/^\d{8}$/.test(d)) continue;
      const iso = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
      if (!Number.isFinite(v) || v <= 0) continue;
      out.push({ d: iso, v });
    }
    out.sort((a, b) => a.d.localeCompare(b.d));
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/** یافتن کد «شاخص کل هم‌وزن» از متن پاسخ فهرست شاخص‌های tsetmc (GetIndexB1LastAll) — هیچ کد هاردکد.
 *  نکتهٔ حساس: insCode تست‌مسن ۱۷رقمی است و از Number.MAX_SAFE_INTEGER می‌گذرد — JSON.parse آن را
 *  بی‌سروصدا گرد می‌کند («…۱۱۹» → «…۱۲۰») و URL تاریخچه می‌شکند؛ پس کد مستقیم از متن خام با regex
 *  بیرون کشیده می‌شود. ابتدا تطبیق کامل نام نرمال‌شده؛ نبود → نخستین شاخصِ حاوی «هموزن» و «کل». */
export function pickHamvaznInsCode(rawText: string): string | null {
  try {
    const norm = (s: string) =>
      String(s || '')
        .replace(/[\u200c\s]/g, '')
        .replace(/[يى]/g, 'ی')
        .replace(/ك/g, 'ک');
    const target = norm('شاخص کل هم‌وزن');
    const loose: string[] = [];
    const re = /"insCode"\s*:\s*(\d{10,})/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(rawText)) !== null) {
      const code = m[1];
      // کل شیء همان سطر — از { تا } بسته؛ جفت‌شدن نام سطرِ دیگر ناممکن می‌شود
      const open = rawText.lastIndexOf('{', m.index);
      const close = rawText.indexOf('}', m.index);
      const row = open >= 0 && close > open ? rawText.slice(open, close + 1) : rawText.slice(Math.max(0, m.index - 400), m.index + 600);
      const lm = row.match(/"lVal30"\s*:\s*"([^"]+)"/);
      if (!lm) continue;
      const name = norm(lm[1]);
      if (name === target) return code;
      if (name.includes('هموزن') && name.includes('کل')) loose.push(code);
    }
    return loose[0] || null;
  } catch {
    return null;
  }
}

// ---------- واکشی‌های زنده — هر شکست → null صادقانه ----------

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

async function getRaw(url: string, timeoutMs = 15_000): Promise<{ ok: boolean; text?: string; status?: number }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json,text/html,*/*' }, signal: ctrl.signal, redirect: 'follow' });
    const text = await res.text().catch(() => '');
    return res.ok && text ? { ok: true, text } : { ok: false, status: res.status };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function jsonOf<T>(text: string | undefined): T | null {
  try {
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

const TDJU_TBL = (slug: string, n: number) =>
  `https://api.tgju.org/v1/market/indicator/summary-table-data/${slug}?lang=fa&order_dir=desc&draw=1&start=0&length=${n}`;

/** دلار — tgju (ریال → تومان)؛ شکست → null */
export async function fetchDollarSeries(days = 35): Promise<ChartSeries | null> {
  const r = await getRaw(TDJU_TBL('price_dollar_rl', days));
  const points = parseTgjuDailyTable(jsonOf(r.text || ''), true);
  return points ? { points, source: 'tgju' } : null;
}

/** بیت‌کوین (دلار) — CoinGecko → پشتیبان Binance؛ شکست → null */
export async function fetchBtcSeries(days = 32): Promise<ChartSeries | null> {
  const g = await getRaw(`https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=${days}&interval=daily`, 20_000);
  const gp = parseCoingeckoPrices(jsonOf(g.text || ''));
  if (gp) return { points: gp, source: 'CoinGecko' };
  const b = await getRaw(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=${days}`, 20_000);
  const bp = parseBinanceKlines(jsonOf(b.text || ''));
  return bp ? { points: bp, source: 'Binance' } : null;
}

/** نفت برنت (دلار) — tgju → پشتیبان stooq CSV → پشتیبان Yahoo؛ شکست → null */
export async function fetchBrentSeries(days = 35): Promise<ChartSeries | null> {
  const t = await getRaw(TDJU_TBL('oil_brent', days));
  const tp = parseTgjuDailyTable(jsonOf(t.text || ''));
  if (tp) return { points: tp, source: 'tgju' };
  const s = await getRaw('https://stooq.com/q/d/l/?s=cb.f&i=d', 20_000);
  const sp = parseStooqDailyCsv(s.text || '');
  if (sp) return { points: sp, source: 'stooq' };
  const y = await getRaw('https://query1.finance.yahoo.com/v8/finance/chart/BZ=F?range=3mo&interval=1d', 20_000);
  const yp = parseYahooDailyChart(jsonOf(y.text || ''));
  return yp ? { points: yp, source: 'Yahoo Finance' } : null;
}

/** شاخص هم‌وزن بورس — tsetmc: کد از فهرست شاخص‌ها (متن خام — insCode فراتر از safe-integer است) →
 *  تاریخچهٔ B2؛ شکست → null (هیچ ساختگی) */
export async function fetchHamvaznSeries(days = 35): Promise<ChartSeries | null> {
  const list = await getRaw('https://cdn.tsetmc.com/Index/GetIndexB1LastAll/All/1', 20_000);
  const code = pickHamvaznInsCode(list.text || '');
  if (!code) return null;
  const hist = await getRaw(`https://cdn.tsetmc.com/Index/GetIndexB2History/${code}`, 20_000);
  const points = parseTsetmcIndexHistory(jsonOf(hist.text || ''));
  return points ? { points, source: 'بورس تهران' } : null;
}

// ---------- ساخت SVG چارت — تابع خالص تست‌پذیر ----------

/** برچسب فارسی تاریخ — «۲۰ آبان» (تقویم شمسی با Intl؛ هر شکست → خود ISO) */
export function faDateLabel(iso: string): string {
  try {
    const [y, m, d] = iso.split('-').map(Number);
    const f = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'UTC', day: 'numeric', month: 'long' });
    const s = f.format(new Date(Date.UTC(y, m - 1, d, 12)));
    return s.replace(/\u200c/g, ' ').trim();
  } catch {
    return iso;
  }
}

const W = 720;
const H = 430;
const PLOT = { x0: 26, x1: W - 66, y0: 112, y1: 344 };

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** چارت خطی روزانه — کارت ۷۲۰×۴۳۰ (رندر ۱۰۸۰ پیکسل)؛ سری را cleanSeries می‌پذیرد. */
export function marketChartSvg(spec: ChartSpec, pointsOverride?: DayPoint[]): string {
  const points = pointsOverride || cleanSeries(spec.series.points);
  if (!points || points.length < 2) {
    // تماس‌کننده موظف است پیش از رندر cleanSeries را چک کند — این فقط گارد صادقانه است
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#eef3f9"/></svg>`;
  }
  const n = points.length;
  const first = points[0];
  const last = points[n - 1];
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const p of points) {
    if (p.v < min) min = p.v;
    if (p.v > max) max = p.v;
  }
  const range = max - min || Math.max(1, Math.abs(max) * 0.01);
  const pad = range * 0.12;
  const lo = min - pad;
  const hi = max + pad;
  const span = hi - lo;
  const xOf = (i: number) => PLOT.x0 + ((PLOT.x1 - PLOT.x0) * i) / (n - 1);
  const yOf = (v: number) => PLOT.y1 - ((PLOT.y1 - PLOT.y0) * (v - lo)) / span;
  const pts = points.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.v).toFixed(1)}`).join(' ');
  const area = `M${xOf(0).toFixed(1)},${PLOT.y1} L${pts.split(' ').join(' L')} L${xOf(n - 1).toFixed(1)},${PLOT.y1} Z`;
  const deltaPct = first.v > 0 ? Math.round(((last.v - first.v) / first.v) * 10000) / 100 : 0;
  const up = deltaPct > 0;
  const flat = Math.abs(deltaPct) < 0.05;
  const changeColor = flat ? '#5b7590' : up ? '#15803d' : '#b91c1c';
  const changeText = flat ? 'بدون تغییر' : `${up ? '▲' : '▼'} ${faGroup(Math.abs(deltaPct), 2)}٪`;

  // خطوط شبکه + برچسب محور عمودی (راست — مثل چارت‌های فارسی)
  const gridLines: string[] = [];
  for (let g = 0; g <= 3; g++) {
    const v = lo + (span * g) / 3;
    const y = yOf(v);
    const decimals = v >= 1000 ? 0 : v >= 100 ? 1 : 2;
    gridLines.push(
      `<line x1="${PLOT.x0}" y1="${y.toFixed(1)}" x2="${PLOT.x1}" y2="${y.toFixed(1)}" stroke="#dde6f0" stroke-width="1"/>` +
      `<text x="${W - 12}" y="${(y + 4).toFixed(1)}" font-family="Vazirmatn" font-size="11.5" fill="#5b7590" text-anchor="end" direction="rtl">${faGroup(v, decimals)}</text>`,
    );
  }

  // برچسب‌های محور زمان — ۵ برچسب کهن به نو (چارت مثل نمونه‌های فارسی از چپ به راست جلو می‌رود)
  const xLabels: string[] = [];
  const tickCount = Math.min(5, n);
  for (let t = 0; t < tickCount; t++) {
    const i = Math.round((t * (n - 1)) / (tickCount - 1));
    xLabels.push(
      `<text x="${xOf(i).toFixed(1)}" y="${PLOT.y1 + 24}" font-family="Vazirmatn" font-size="11.5" fill="#5b7590" text-anchor="middle" direction="rtl">${escXml(faDateLabel(points[i].d))}</text>`,
    );
  }

  // نشانگر بیشینه/کمینه — برچسب بیشینه بالای نقطه، کمینه زیر نقطه
  const iMax = points.reduce((a, p, i) => (p.v > points[a].v ? i : a), 0);
  const iMin = points.reduce((a, p, i) => (p.v < points[a].v ? i : a), 0);
  const dec = (x: number) => (x >= 1000 ? 0 : x >= 100 ? 1 : 2);
  const markers: string[] = [];
  if (iMax !== n - 1) {
    markers.push(
      `<circle cx="${xOf(iMax).toFixed(1)}" cy="${yOf(points[iMax].v).toFixed(1)}" r="3" fill="${spec.color}"/>` +
      `<text x="${xOf(iMax).toFixed(1)}" y="${(yOf(points[iMax].v) - 9).toFixed(1)}" font-family="Vazirmatn" font-size="11" font-weight="700" fill="#173a5c" text-anchor="middle" direction="rtl">بیشینه ${faGroup(points[iMax].v, dec(points[iMax].v))}</text>`,
    );
  }
  if (iMin !== n - 1 && iMin !== iMax) {
    markers.push(
      `<circle cx="${xOf(iMin).toFixed(1)}" cy="${yOf(points[iMin].v).toFixed(1)}" r="3" fill="${spec.color}"/>` +
      `<text x="${xOf(iMin).toFixed(1)}" y="${(yOf(points[iMin].v) + 19).toFixed(1)}" font-family="Vazirmatn" font-size="11" font-weight="700" fill="#173a5c" text-anchor="middle" direction="rtl">کمینه ${faGroup(points[iMin].v, dec(points[iMin].v))}</text>`,
    );
  }

  // نقطهٔ آخر — دایرهٔ درشت + برچسب مقدار
  const lastX = xOf(n - 1);
  const lastY = yOf(last.v);
  const lastLabel = faGroup(last.v, dec(last.v));
  const lastLabelY = Math.max(PLOT.y0 + 14, lastY - 12);

  const titleLine = `${escXml(spec.title)} — روند روزانه`;
  const rangeLine = `${escXml(faDateLabel(first.d))} تا ${escXml(faDateLabel(last.d))} • ${faGroup(n, 0)} روز کاری • منبع: ${escXml(spec.series.source)}`;
  const todayLabel = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', day: 'numeric', month: 'long' }).format(new Date());

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${spec.color}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="${spec.color}" stop-opacity="0.02"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" rx="20" fill="#ffffff"/>
  <rect width="${W}" height="${H}" rx="20" fill="none" stroke="#dde6f0" stroke-width="1.5"/>
  <text x="${W - 20}" y="42" font-family="Vazirmatn" font-weight="700" font-size="21" fill="#173a5c" text-anchor="end" direction="rtl">${titleLine}</text>
  <text x="${W - 20}" y="66" font-family="Vazirmatn" font-size="12.5" fill="#5b7590" text-anchor="end" direction="rtl">${rangeLine}</text>
  <text x="${W - 20}" y="98" font-family="Vazirmatn" font-weight="700" font-size="24" fill="${spec.color}" text-anchor="end" direction="rtl">${lastLabel} <tspan font-size="13" font-weight="400" fill="#5b7590">${escXml(spec.unitLabel)}</tspan></text>
  <text x="20" y="96" font-family="Vazirmatn" font-weight="700" font-size="14" fill="${changeColor}" text-anchor="start">${changeText}</text>
  ${gridLines.join('')}
  <path d="${area}" fill="url(#area)"/>
  <polyline points="${pts}" fill="none" stroke="${spec.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  ${markers.join('')}
  <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="4.5" fill="${spec.color}" stroke="#ffffff" stroke-width="1.5"/>
  ${xLabels.join('')}
  <text x="${W - 20}" y="${H - 16}" font-family="Vazirmatn" font-size="12" font-weight="700" fill="#14416e" text-anchor="end" direction="rtl">— رصدبان | چارت روزانه زیر گزارش قیمت‌ها</text>
  <text x="20" y="${H - 16}" font-family="Vazirmatn" font-size="11" fill="#8ba0b5" text-anchor="start" direction="rtl">${escXml(todayLabel)}</text>
</svg>`;
}

// ---------- رندر PNG — همان موتور کارت هواشناسی ----------

let fontCache: string[] | null = null;

function fontFiles(): string[] {
  if (fontCache) return fontCache;
  const dir = join(import.meta.dir, 'assets', 'fonts');
  const files = [join(dir, 'Vazirmatn-Regular.ttf'), join(dir, 'Vazirmatn-Bold.ttf'), join(dir, 'Vazirmatn-Medium.ttf')].filter(existsSync);
  fontCache = files;
  return files;
}

export interface RenderedChart {
  png: Buffer;
  width: number;
  height: number;
  /** کلید نمودار — برای نام فایل ارسال */
  key: 'usd' | 'btc' | 'oil' | 'hamvazn';
  title: string;
  /** کپشن کوتاه عکس — HTML امن (مقدارها از خود داده) */
  caption: string;
}

/** رندر چهار چارت — هر چارت مستقل: شکست داده/رندر آن → حذف صادقانه (بقیه ارسال می‌شوند) */
export async function renderMarketCharts(
  seriesList: Array<{ key: 'usd' | 'btc' | 'oil' | 'hamvazn'; title: string; unitLabel: string; color: string; series: ChartSeries | null }>,
  outWidth = 1080,
): Promise<RenderedChart[]> {
  const files = fontFiles();
  const out: RenderedChart[] = [];
  for (const item of seriesList) {
    if (!item.series) continue;
    const points = cleanSeries(item.series.points);
    if (!points) continue;
    const last = points[points.length - 1];
    const first = points[0];
    const delta = first.v > 0 ? Math.round(((last.v - first.v) / first.v) * 10000) / 100 : 0;
    const flat = Math.abs(delta) < 0.05;
    const change = flat ? 'بدون تغییر' : `${delta > 0 ? '▲' : '▼'} ${faGroup(Math.abs(delta), 2)}٪`;
    try {
      const svg = marketChartSvg({ title: item.title, unitLabel: item.unitLabel, color: item.color, series: item.series }, points);
      if (files.length === 0) {
        console.error('❌ فونت وزیرمتن یافت نشد (bot/assets/fonts) — چارت بازار رندر نمی‌شود');
        return out;
      }
      const { Resvg } = await import('@resvg/resvg-js');
      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: outWidth },
        font: { fontFiles: files, loadSystemFonts: false, defaultFontFamily: 'Vazirmatn' },
        background: 'rgba(255,255,255,0)',
        shapeRendering: 2,
        textRendering: 2,
      });
      const rendered = resvg.render();
      const png = Buffer.from(rendered.asPng());
      if (png.length < 1000 || rendered.width <= 0) continue;
      const capVal = faGroup(last.v, last.v >= 1000 ? 0 : 2);
      out.push({
        png,
        width: rendered.width,
        height: rendered.height,
        key: item.key,
        title: item.title,
        caption: `<b>${item.title} — روند ${faGroup(points.length, 0)} روز کاری</b>\nآخرین قیمت: ${capVal} ${item.unitLabel} (${change})\nمنبع: ${item.series.source}`,
      });
    } catch (e) {
      console.error(`❌ رندر چارت ${item.title} ناموفق: ${e instanceof Error ? e.message : e}`);
    }
  }
  return out;
}
