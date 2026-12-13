/**
 * 🚨 پوستر فوری مربعی با «عکسِ توییت‌زننده + علامت هشدار روی عکس» — خواسته‌های کاربر:
 *  • ۱۰ دسامبر ۲۰۲۶ (دوم): «توییتهای فوری رو با عکسی از توییت زننده و با یک علامت هشدار
 *    روی عکس و متن کامل به شکل نوشتاری در زیرش منتشر کن».
 *  • ۱ دسامبر: «همرو تو یه پیام بفرست» — همهٔ فوری‌های چرخه در «یک» کارت.
 *  • ۱۱ دسامبر: «ابعاد عکسها … تا حد ممکن مربعی باشه که بدون باز کردن هم محتواش معلوم
 *    باشد» — کارتِ پهن ۱۰۸۰×۳۹۰ در کادر پیش‌نمایش بله/تلگرام به نوار کوچک له می‌شد و
 *    «عکس توییت‌زننده» عملاً دیده نمی‌شد؛ حالا هر کارت دقیقاً ۱۰۸۰×۱۰۸۰ است:
 *    • تک‌موردی: پوستر — سربرگ خطر (نوار هاشور + نشان !) + آواتار بزرگ مرکزی با
 *      حلقه‌های هشدار + نام + روبان «متن کامل در ادامهٔ پیام».
 *    • چندموردی: سربرگ جمعی + ردیف هر مورد (آواتار + نشان هشدار + نام) — فاصلهٔ
 *      ردیف‌ها کش می‌آید تا دقیقاً مربع پر شود؛ ردیف‌های زیاد → فشردهٔ عادلانه.
 *
 * «متن کامل به شکل نوشتاری زیر عکس» = کپشن پیام عکس (فراخواننده: splitPhotoCaption).
 * پله‌های بازگشت (bot.ts): این کارت → کارت متن‌دار (renderBreakingCardPng) → آلارم
 * ثابت → پیام متنی — هیچ فوری‌ای گم نمی‌شود. SVG راست‌به‌چپ خالص و تست‌پذیر → PNG با sharp.
 */
import { SQUARE, squarePageHeight, SQUARE_GAP, SQUARE_MIN_H } from './square-fit';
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

// ---------- هندسهٔ پوستر مربع (۱۰۸۰×۱۰۸۰) ----------

const W = SQUARE;
/** قد همهٔ کارت‌های فوری — مربعِ دقیق (خواستهٔ ۱۱ دسامبر) */
export const URGENT_TWEET_SQUARE_H = SQUARE;
/** سربرگ پوستر تک‌موردی (عنوان بزرگ + تاریخ + نوار هاشور خطر) */
const MAST_H = 216;
/** سربرگ کارت چندموردی */
const MAST_LITE_H = 148;
const FOOTER_H = 70;
const PAD = 36;
/** قد محتوایی هر ردیف چندموردی (آواتار + دو خط نام) */
const ROW_H = 122;
/** کف قد ردیف هنگام فشردن (موردهای زیاد) */
const ROW_H_MIN = 86;

/** قد کارت فوری — کف ۶۴۰px ضدنوار + قد طبیعی؛ ۱۴ دسامبر: کشش به مربع حذف شد
 *  (فاصله‌های خالی چندصدپیکسلی گزارش شد)؛ ردیف‌ها تا سقف ۲۱۰px رشد می‌کنند تا کف پُر شود.
 *  خالص. */
export const URGENT_TWEET_MIN_H = SQUARE_MIN_H;
/** سقف قد هر ردیف چندموردی هنگام رشد برای پر کردن کف — بزرگ‌تر از این، پوستر-مانند می‌شود. */
const ROW_H_MAX = 210;

export function urgentTweetBannerHeight(count: number): number {
  const n = Math.max(1, count);
  if (n <= 1) return URGENT_TWEET_SQUARE_H;
  const rowH = multiRowH(n);
  return Math.max(URGENT_TWEET_MIN_H, MAST_LITE_H + 24 + SQUARE_GAP + n * rowH + SQUARE_GAP * (n - 1) + SQUARE_GAP + FOOTER_H);
}

/** قد ردیف چندموردی — ۱۴ دسامبر: ~۱۲۲px طبیعی؛ موردهای زیاد فشردهٔ عادلانه (≥۸۶)؛
 *  موردهای کم رشد می‌کنند تا کف ۶۴۰ با ردیف‌های «پُر» پر شود (نه فاصلهٔ خالی). خالص. */
function multiRowH(n: number): number {
  const availNatural = URGENT_TWEET_MIN_H - MAST_LITE_H - 24 - FOOTER_H - SQUARE_GAP * (n + 1);
  if (availNatural > 0) {
    const grown = Math.floor(availNatural / n);
    if (grown > ROW_H) return ROW_H;
    if (grown > ROW_H_MIN) return Math.min(grown, ROW_H);
  }
  const avail = URGENT_TWEET_SQUARE_H - MAST_LITE_H - 24 - FOOTER_H;
  if (n * ROW_H <= avail) return ROW_H;
  return Math.max(ROW_H_MIN, Math.floor(avail / n));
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

/** حلقه‌های هشدار پشت آواتار بزرگ — حس پوستر (خواستهٔ ۱۱ دسامبر). خالص. */
function alertRingsSvg(cx: number, cy: number, rMax: number): string {
  const out: string[] = [];
  for (let k = 1; k <= 3; k++) {
    out.push(`<circle cx="${cx}" cy="${cy}" r="${(rMax * k) / 3}" fill="none" stroke="#e5484d" stroke-width="2" opacity="${(0.20 - k * 0.05).toFixed(2)}"/>`);
  }
  return out.join('\n  ');
}

/** نوار هاشور خطر — پایین سربرگ؛ زبان بصری «هشدار» حتی در پیش‌نمایش کوچک. خالص. */
function hazardStripeSvg(y: number, h = 12): string {
  const step = 34;
  const out: string[] = [];
  for (let x = -h; x < W + step; x += step) {
    out.push(`<rect x="${x}" y="${y}" width="18" height="${h}" fill="#ffd9d5" opacity="0.85" transform="rotate(-30 ${x} ${y})"/>`);
  }
  return `<rect x="0" y="${y}" width="${W}" height="${h}" fill="#8f1420"/>${out.join('')}`;
}

/** ساخت SVG کارت فوری پوستری مربعی — خالص و تست‌پذیر (بدون sharp). */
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
    const nameLine = (it.faName || '').trim() || (it.source || '').trim();
    const subLine = it.faName ? (it.source || '').trim() : '';
    const cx = W / 2;
    const cy = MAST_H + 268;
    const r = 172;
    clipDefs.push(`<clipPath id="av1"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`);
    body += `
  ${alertRingsSvg(cx, cy, r + 118)}
  ${avatarWithBadgeSvg(cx, cy, r, it.avatarDataUri, 'av1')}
  <text x="${cx}" y="${cy + r + 78}" font-size="42" font-weight="700" fill="#8f1420" text-anchor="middle">${rtl(esc(nameLine.slice(0, 44)))}</text>
  ${subLine ? `<text x="${cx}" y="${cy + r + 128}" font-size="27" fill="#a75d55" text-anchor="middle">${rtl(esc(subLine.slice(0, 56)))}</text>` : ''}
  <rect x="${(W - 620) / 2}" y="${H - FOOTER_H - 96}" width="620" height="68" rx="34" fill="#fdeceb" stroke="#e5484d" stroke-width="2.5"/>
  <text x="${cx}" y="${H - FOOTER_H - 52}" font-size="29" font-weight="700" fill="#8f1420" text-anchor="middle">${rtl('متن کامل در ادامهٔ پیام')}</text>`;
  } else {
    const rowH = multiRowH(count);
    const H = urgentTweetBannerHeight(count);
    const gapExtra = SQUARE_GAP;
    body += `
  <rect x="${PAD}" y="34" width="64" height="52" rx="26" fill="#e5484d"/>
  <text x="${PAD + 32}" y="70" font-size="30" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('!')}</text>
  <text x="${W - PAD}" y="72" font-size="34" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(`فوری — ${count} پیام مهم`)}</text>
  ${dateLine ? `<text x="${W - PAD}" y="116" font-size="23" fill="#ffd9d5" text-anchor="end">${rtl(esc(dateLine))}</text>` : ''}
  <text x="${PAD + 90}" y="116" font-size="23" fill="#ffd9d5" text-anchor="start">${rtl('متن کامل همه در ادامهٔ پیام')}</text>`;
    let y = MAST_LITE_H + 24 + gapExtra;
    items.forEach((it, i) => {
      const cy = y + rowH / 2 - 4;
      const r = Math.min(52, Math.max(34, rowH / 2 - 8));
      const cx = W - PAD - r - 8;
      const cid = `avm${i}`;
      clipDefs.push(`<clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`);
      const nameLine = (it.faName || '').trim() || (it.source || '').trim();
      const subLine = it.faName ? (it.source || '').trim() : '';
      body += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${rowH - 12}" rx="14" fill="#fff5f4" stroke="#f0d5d2" stroke-width="1"/>
  ${avatarWithBadgeSvg(cx, cy, r, it.avatarDataUri, cid)}
  <text x="${cx - r - 26}" y="${cy - 2}" font-size="28" font-weight="700" fill="#571416" text-anchor="end">${rtl(esc(nameLine.slice(0, 42)))}</text>
  ${subLine ? `<text x="${cx - r - 26}" y="${cy + 34}" font-size="22" fill="#a75d55" text-anchor="end">${rtl(esc(subLine.slice(0, 48)))}</text>` : ''}`;
      y += rowH - 12 + 12 + gapExtra;
    });
  }

  const mastH = count === 1 ? MAST_H : MAST_LITE_H;
  const footerY = H - 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f1420"/><stop offset="1" stop-color="#c62b3a"/>
    </linearGradient>
    ${clipDefs.join('')}
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf1f0"/>
  <rect width="${W}" height="${mastH}" fill="url(#hdr)"/>
  ${count === 1 ? `
  ${hazardStripeSvg(mastH - 12)}
  <text x="${W / 2}" y="92" font-size="58" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('فوری')}</text>
  ${dateLine ? `<text x="${W / 2}" y="152" font-size="25" fill="#ffd9d5" text-anchor="middle">${rtl(esc(dateLine))}</text>` : ''}
  ${warningBadgeSvg(PAD + 34, 64, 30)}`
  : ''}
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
