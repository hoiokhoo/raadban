// ساخت لوگوی نهایی کانال «رصدبان» — ترکیب نماد تولیدشده (کرهٔ طلایی/سرمه‌ای) با تایپوگرافی فارسی
// پروژه (B Nazanin/Vazirmatn از fontconfig پروژه) — خواستهٔ کاربر ۱۰ دسامبر ۲۰۲۶ ششما:
// «یه لوگوی بسیار حرفه‌ای بساز در قالب عکس بزارم برای کانال».
// خروجی در download/: لوگوی اصلی مربعی + نسخهٔ آواتار دایره‌ای + نماد خام.
// اجرا: FONTCONFIG_FILE=$PWD/.fontconfig.conf bun scripts/make-logo.ts
import { readFileSync, writeFileSync } from 'node:fs';

const EMBLEM = '/home/z/my-project/download/raadban-logo-emblem.png';
// نماد برای جاسازی در SVG به مربع ۶۰۰×۶۰۰ JPEG کوچک می‌شود — data URI سنگینِ PNG بزرگ
// librsvg را بی‌صدا خالی می‌گذارد (یافتهٔ رندر همین اسکریپت)؛ ~۵۰KB امن رندر می‌شود.
// پس‌زمینهٔ سفیدِ نماد شفاف می‌شود (آستانه‌گذاری نرم) تا روی زمینهٔ سرمه‌ایِ خودمان بنشیند.
const emblemBuf = await (async () => {
  const sharp = (await import('sharp')).default;
  const { data, info } = await sharp(EMBLEM)
    .resize(600, 600, { fit: 'cover' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const bright = (r + g + b) / 3;
    const colorSpread = Math.max(r, g, b) - Math.min(r, g, b);
    // سفیدِ خالص/نزدیک‌سفید (بدون رنگ‌پراکگی) → شفاف؛ نوار نرم ۲۲۵..۲۴۵ برای لبهٔ بدون اره
    if (colorSpread < 22 && bright > 245) data[i + 3] = 0;
    else if (colorSpread < 22 && bright > 225) data[i + 3] = Math.round(255 * ((245 - bright) / 20));
  }
  return sharp(Buffer.from(data), { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
})();
const b64 = emblemBuf.toString('base64');
const dataUri = `data:image/png;base64,${b64}`;

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** نماد دایره‌ای برش‌خورده با حلقهٔ طلایی — خالص. */
function emblemSvg(cx: number, cy: number, r: number, clipId: string): string {
  return `
  <clipPath id="${clipId}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
  <image x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" href="${dataUri}" clip-path="url(#${clipId})"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#d9a441" stroke-width="${Math.max(6, r * 0.045)}"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 1.045}" fill="none" stroke="#d9a441" stroke-width="${Math.max(2, r * 0.014)}" opacity="0.55"/>`;
}

function starburstSvg(cx: number, cy: number, r: number): string {
  // رگه‌های رادار دور نماد — حس «رصد»
  const rays: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const x1 = cx + Math.cos(a) * (r + 26);
    const y1 = cy + Math.sin(a) * (r + 26);
    const x2 = cx + Math.cos(a) * (r + 26 + (i % 2 === 0 ? 34 : 18));
    const y2 = cy + Math.sin(a) * (r + 26 + (i % 2 === 0 ? 34 : 18));
    rays.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#d9a441" stroke-width="${i % 2 === 0 ? 4 : 2}" opacity="${i % 2 === 0 ? 0.85 : 0.45}" stroke-linecap="round"/>`);
  }
  return rays.join('');
}

const S = 1024;

// ── نسخهٔ اصلی (مربعی) ──
const mainSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.36" r="0.85">
      <stop offset="0" stop-color="#14215a"/><stop offset="0.62" stop-color="#0d1739"/><stop offset="1" stop-color="#080e24"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e8c268"/><stop offset="0.5" stop-color="#d9a441"/><stop offset="1" stop-color="#b9872e"/>
    </linearGradient>
  </defs>
  <rect width="${S}" height="${S}" fill="url(#bg)"/>
  <rect x="14" y="14" width="${S - 28}" height="${S - 28}" rx="44" fill="none" stroke="#d9a441" stroke-width="3" opacity="0.5"/>
  ${emblemSvg(512, 366, 292, 'em1')}
  ${starburstSvg(512, 366, 292)}
  <rect x="${512 - 190}" y="700" width="380" height="4" rx="2" fill="url(#gold)"/>
  <text x="512" y="832" font-family="'B Nazanin', Vazirmatn, sans-serif" font-size="128" font-weight="700" fill="url(#gold)" text-anchor="middle">${esc('رصدبان')}</text>
  <text x="512" y="906" font-family="Vazirmatn, sans-serif" font-size="34" fill="#cfd6ee" text-anchor="middle">${esc('رصد خبرهای ایران و جهان')}</text>
</svg>`;

// ── نسخهٔ آواتار (دایره‌ای — برش کامل داخل دایره) ──
const avatarSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>
    <radialGradient id="bg2" cx="0.5" cy="0.36" r="0.85">
      <stop offset="0" stop-color="#14215a"/><stop offset="0.62" stop-color="#0d1739"/><stop offset="1" stop-color="#080e24"/>
    </radialGradient>
    <linearGradient id="gold2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e8c268"/><stop offset="0.5" stop-color="#d9a441"/><stop offset="1" stop-color="#b9872e"/>
    </linearGradient>
    <clipPath id="circleCrop"><circle cx="512" cy="512" r="512"/></clipPath>
  </defs>
  <g clip-path="url(#circleCrop)">
    <rect width="${S}" height="${S}" fill="url(#bg2)"/>
    ${emblemSvg(512, 398, 236, 'em2')}
    <rect x="${512 - 130}" y="668" width="260" height="3" rx="1.5" fill="url(#gold2)"/>
    <text x="512" y="780" font-family="'B Nazanin', Vazirmatn, sans-serif" font-size="98" font-weight="700" fill="url(#gold2)" text-anchor="middle">${esc('رصدبان')}</text>
    <text x="512" y="842" font-family="Vazirmatn, sans-serif" font-size="27" fill="#cfd6ee" text-anchor="middle">${esc('رصد خبرهای ایران و جهان')}</text>
  </g>
  <circle cx="512" cy="512" r="508" fill="none" stroke="#d9a441" stroke-width="8"/>
</svg>`;

async function render(svg: string, out: string): Promise<void> {
  const sharp = (await import('sharp')).default;
  const png = await sharp(Buffer.from(svg), { density: 216 }).png().toBuffer();
  writeFileSync(out, png);
  console.log(`✓ ${out} — ${Math.round(png.length / 1024)}KB`);
}

await render(mainSvg, '/home/z/my-project/download/raadban-logo.png');
await render(avatarSvg, '/home/z/my-project/download/raadban-logo-avatar.png');
// نسخهٔ کوچک برای بازبینی
const sharp = (await import('sharp')).default;
for (const f of ['raadban-logo', 'raadban-logo-avatar']) {
  await sharp(`/home/z/my-project/download/${f}.png`).resize({ width: 560 }).jpeg({ quality: 78 }).toFile(`/tmp/${f}-small.jpg`);
}
console.log('previews ready');
process.exit(0);
