/**
 * 🚨 کارت فوری با «عکسِ توییت‌زننده + علامت هشدار روی عکس» — خواستهٔ کاربر ۱۰ دسامبر ۲۰۲۶ (دوم):
 * «توییتهای فوری رو با عکسی از توییت زننده و با یک علامت هشدار روی عکس و متن کامل
 *  به شکل نوشتاری در زیرش منتشر کن».
 *
 * یعنی پست فوری = عکسِ نوَر با:
 *  • تصویر پروفایل (آواتار) توییت‌زننده — دایره‌ای، از pbs.twimg.com (واکشی حین ارسال)؛
 *  • «علامت هشدار» — نشانِ قرمزِ «!» پین‌شده روی گوشهٔ آواتار + درفش قرمز «فوری»؛
 *  • و «متن کامل» به شکل نوشتاری «زیر عکس» — یعنی کپشنِ پیام عکس (فراخواننده: splitPhotoCaption).
 *
 * چندموردی (خواستهٔ ۱ دسامبر: «همرو تو یه پیام بفرست»): همهٔ فوری‌های چرخه در «یک» کارت —
 * سربرگ «فوری — N پیام مهم» + ردیفِ هر مورد (آواتار + نشان هشدار + نام)؛ متن کامل همهٔ موارد
 * در کپشن همان یک پیام می‌آید.
 *
 * پله‌های بازگشت فراخواننده (bot.ts): این کارت → کارت متن‌دار پیشین (renderBreakingCardPng)
 * → آلارم قرمز ثابت → پیام متنی. شکست هر پله صادقانه لاگ می‌شود — هیچ فوری‌ای گم نمی‌شود.
 * معماری عین بقیهٔ کارت‌ها: SVG خالص و تست‌پذیر → PNG با sharp در تراکم ۳×.
 */
import { renderDensityFor, BALE_DIM_SUM_MAX } from './render-scale';
import { FONT_FA } from './card-font';
import { type TripleDate } from './calendar';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

export interface UrgentTweetBannerItem {
  /** منبع نمایشی — «𝕏 Donald Trump» یا «Donald Trump — تروث‌سوشال» */
  source: string;
  /** نام فارسی + مسئولیت — خط عنوان ردیف */
  faName?: string;
  /** آواتار به‌صورت data URI (image/png|jpeg;base64) — نبود → نگهدارندهٔ آژیر قرمز */
  avatarDataUri?: string;
}

export interface UrgentTweetBannerInput {
  items: UrgentTweetBannerItem[];
  date?: TripleDate;
}

// ---------- هندسه ----------

const W = 1080;
const HERO_H = 320; // سربرگ تک‌موردی — آواتار بزرگ
const ROW_H = 132; // ردیف هر مورد در کارت چندموردی
const HEADER_H = 150; // سربرگ چندموردی
const FOOTER_H = 70;
const PAD = 36;

/** ارتفاع کارت — تک‌موردی = سربرگ بزرگ؛ چندموردی = سربرگ + ردیف‌ها. خالص و تست‌پذیر. */
export function urgentTweetBannerHeight(count: number): number {
  const n = Math.max(1, count);
  if (n === 1) return HERO_H + FOOTER_H;
  return HEADER_H + n * ROW_H + 12 + FOOTER_H;
}

/** نشان هشدار قرمز — دایرهٔ سرخ با «!» سفید (علامت هشدار خواستهٔ کاربر، همیشه روی عکس). */
function warningBadgeSvg(cx: number, cy: number, r: number): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r * 1.28}" fill="#ffffff"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e5484d"/>`
    + `<rect x="${cx - r * 0.13}" y="${cy - r * 0.62}" width="${r * 0.26}" height="${r * 0.85}" rx="${r * 0.13}" fill="#ffffff"/>`
    + `<circle cx="${cx}" cy="${cy + r * 0.48}" r="${r * 0.14}" fill="#ffffff"/>`;
}

/** آواتار دایره‌ای + نشان هشدار — data URI نبود → آژیر قرمز برداری. خالص. */
function avatarWithBadgeSvg(cx: number, cy: number, r: number, dataUri?: string, clipId?: string): string {
  const badgeR = Math.max(14, r * 0.3);
  const bx = cx - r * 0.72;
  const by = cy - r * 0.72;
  const inner = dataUri
    ? `<image x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" href="${esc(dataUri)}" xlink:href="${esc(dataUri)}" clip-path="url(#${clipId})"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#7a0e18"/>`
      + `<ellipse cx="${cx}" cy="${cy + r * 0.34}" rx="${r * 0.62}" ry="${r * 0.10}" fill="#f3d2cc"/>`
      + `<rect x="${cx - r * 0.52}" y="${cy + r * 0.18}" width="${r * 1.04}" height="${r * 0.22}" rx="${r * 0.09}" fill="#f3d2cc" stroke="#d0968d" stroke-width="2"/>`
      + `<circle cx="${cx}" cy="${cy - r * 0.10}" r="${r * 0.42}" fill="#ff3b30" stroke="#a01015" stroke-width="3"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="${r * 1.06}" fill="#ffffff" opacity="0.92"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff"/>`
    + inner
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e5484d" stroke-width="4"/>`
    + warningBadgeSvg(bx, by, badgeR);
}

/** ساخت SVG کارت فوری با آواتار — خالص و تست‌پذیر (بدون sharp). */
export function makeUrgentTweetBannerSvg(input: UrgentTweetBannerInput): string {
  const items = (input.items || []).filter((i) => i.source || i.faName);
  if (items.length === 0) return '';
  const count = items.length;
  const H = urgentTweetBannerHeight(count);
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';

  const clipDefs: string[] = [];
  let body = '';

  if (count === 1) {
    const it = items[0]!;
    const cx = W - PAD - 120;
    const cy = HERO_H / 2 + 4;
    const r = 118;
    clipDefs.push(`<clipPath id="av1"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`);
    const nameLine = (it.faName || '').trim() || (it.source || '').trim();
    const subLine = it.faName ? (it.source || '').trim() : '';
    body += `
  ${avatarWithBadgeSvg(cx, cy, r, it.avatarDataUri, 'av1')}
  <rect x="${PAD}" y="34" width="150" height="52" rx="26" fill="#e5484d"/>
  <text x="${PAD + 75}" y="70" font-size="30" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('فوری')}</text>
  <text x="${cx - r - 34}" y="120" font-size="34" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(nameLine.slice(0, 46)))}</text>
  ${subLine ? `<text x="${cx - r - 34}" y="166" font-size="25" fill="#ffd9d5" text-anchor="end">${rtl(esc(subLine.slice(0, 52)))}</text>` : ''}
  ${dateLine ? `<text x="${cx - r - 34}" y="212" font-size="23" fill="#f3c1bc" text-anchor="end">${rtl(esc(dateLine))}</text>` : ''}
  <text x="${cx - r - 34}" y="${HERO_H - 36}" font-size="24" fill="#ffe3e0" text-anchor="end">${rtl('متن کامل در ادامهٔ پیام')}</text>`;
  } else {
    body += `
  <rect x="${PAD}" y="34" width="64" height="52" rx="26" fill="#e5484d"/>
  <text x="${PAD + 32}" y="70" font-size="30" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('!')}</text>
  <text x="${PAD + 100}" y="72" font-size="32" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('فوری — متن کامل در ادامهٔ پیام')}</text>
  ${dateLine ? `<text x="${W - PAD}" y="118" font-size="23" fill="#f3c1bc" text-anchor="end">${rtl(esc(dateLine))}</text>` : ''}`;
    let y = HEADER_H + 8;
    items.forEach((it, i) => {
      const cy = y + ROW_H / 2 - 6;
      const r = 50;
      const cx = W - PAD - r - 6;
      const cid = `avm${i}`;
      clipDefs.push(`<clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`);
      const nameLine = (it.faName || '').trim() || (it.source || '').trim();
      const subLine = it.faName ? (it.source || '').trim() : '';
      body += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${ROW_H - 12}" rx="14" fill="#fff5f4" stroke="#f0d5d2" stroke-width="1"/>
  ${avatarWithBadgeSvg(cx, cy, r, it.avatarDataUri, cid)}
  <text x="${cx - r - 26}" y="${cy - 2}" font-size="27" font-weight="700" fill="#571416" text-anchor="end">${rtl(esc(nameLine.slice(0, 44)))}</text>
  ${subLine ? `<text x="${cx - r - 26}" y="${cy + 34}" font-size="22" fill="#a75d55" text-anchor="end">${rtl(esc(subLine.slice(0, 50)))}</text>` : ''}`;
      y += ROW_H;
    });
  }

  const footerY = H - 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f1420"/><stop offset="1" stop-color="#c62b3a"/>
    </linearGradient>
    ${clipDefs.join('')}
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf1f0"/>
  <rect width="${W}" height="${count === 1 ? HERO_H : HEADER_H}" fill="url(#hdr)"/>
  ${body}
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#8a5148" text-anchor="end">${rtl('رصدبان • علامت هشدار روی عکس توییت‌زننده')}</text>
</svg>`;
}

// ---------- رندر PNG ----------

function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** رندر کارت فوری آواتار — شکست → null (فراخواننده به پلهٔ بعد می‌رود) */
export async function renderUrgentTweetBannerPng(input: UrgentTweetBannerInput): Promise<{ png: Uint8Array; width: number; height: number } | null> {
  try {
    const svg = makeUrgentTweetBannerSvg(input);
    if (!svg) return null;
    const d = svgDimsOf(svg);
    if (d && d.w + d.h > BALE_DIM_SUM_MAX) return null;
    const sharp = (await import('sharp')).default;
    const png = await sharp(Buffer.from(svg), { density: d ? renderDensityFor(d.w, d.h) : 72 }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}

// ---------- واکشی آواتار → data URI ----------

/** دانلود آواتار و تبدیل به data URI مربعی ۲۴۰×۲۴۰ (JPEG کیفیت ۸۰ — ~۱۰-۳۰KB).
 *  شکست هر مرحله → null صادقانه؛ کارت به‌جایش آژیر برداری می‌گذارد (هیچ فوری‌ای گم نمی‌شود). */
export async function fetchAvatarDataUri(url: string, timeoutMs = 12_000): Promise<string | null> {
  try {
    if (!/^https?:\/\//i.test(url || '')) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let buf: ArrayBuffer;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RaadbanBot/1.0)' },
        signal: controller.signal,
        redirect: 'follow',
      });
      if (!res.ok) return null;
      const len = Number(res.headers.get('content-length') || '0');
      if (len > 2 * 1024 * 1024) return null;
      buf = await res.arrayBuffer();
      if (buf.byteLength > 2 * 1024 * 1024 || buf.byteLength < 500) return null;
    } finally {
      clearTimeout(timer);
    }
    const sharp = (await import('sharp')).default;
    const jpg = await sharp(Buffer.from(buf)).resize(240, 240, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();
    if (jpg.length < 500) return null;
    return `data:image/jpeg;base64,${jpg.toString('base64')}`;
  } catch {
    return null;
  }
}
