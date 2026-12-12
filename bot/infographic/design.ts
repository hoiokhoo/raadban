/**
 * 🎨 نظام طراحی اینفوگرافیک رصدبان — بازطراحی ۱۳ دسامبر ۲۰۲۶ به سبک مرجع کاربر
 * («به سبک این عکس»: پوستر تحریریه‌ای تصویرسازی‌شده — سربرگ سرمهای، نوار «در جریان»،
 * بنر تحلیل آبی، پنلهای کرم با نوار رنگ دسته و تصویرسازی، نوار «چشمانداز»).
 *
 * ثابت‌ها (جابه‌جاییِ هر کدام بدون بازنویسی هسته ممکن است):
 *  • نسبت عمودی ۴:۵ — ۱۰۸۰×۱۳۵۰ (رندر ۳× = ۳۲۴۰×۴۰۵۰)
 *  • پالت: سرمهٔ رصدبان + طلایی هویت + کرم تحریریه + رنگ اختصاصی هر دسته
 *  • تایپوگرافی: وزیرمتن (Black برای تیترها، Bold برای برچسب‌ها) — نه نازنین نازک؛
 *    سبک مرجع تیترهای سنگین دارد
 *  • لوگو/قطب‌نما، خط آسمان شهر، نوارهای دسته، پانوشت ثابت
 * سوراخ اتصال موتور رندر: svg.ts قالب‌ها را از همین ثابت‌ها می‌چیند و render.ts فقط
 * SVG→PNG می‌کند — تعویض موتور رندر هسته را نمی‌لغزد.
 */
import { CAT_COLORS } from '../digest-infographic';
import type { CatKey } from '../categories';

// ---------- هندسه (۴:۵ عمودی — ۱۰۸۰×۱۳۵۰؛ رندر ۳× = ۳۲۴۰×۴۰۵۰) ----------

export const IG_W = 1080;
export const IG_PAGE_H = 1350;
export const IG_PAD = 40;
/** سربرگ کامل — جلد */
export const IG_MAST_H = 250;
/** سربرگ نازک — صفحات داخلی */
export const IG_MAST_SLIM_H = 118;
/** پانوشت همهٔ صفحات — آسمان‌خط + برند + شناسه + شمارهٔ صفحه */
export const IG_FOOTER_H = 92;
/** نوار «در جریان» جلد */
export const IG_STRIP_H = 86;
/** بنر موضوع تحلیل جلد */
export const IG_ANALYSIS_H = 166;
/** نوار «چشمانداز» جلد */
export const IG_OUTLOOK_H = 168;

// ---------- پالت هویت ----------

export const IG_BRAND = {
  name: 'رصدبان',
  gold: '#f7d788',
  goldDeep: '#8a6a12',
  ink: '#0f1a3d',
  paper: '#faf5e8',
  paperAlt: '#f1e8d4',
  paperLine: '#e3d7ba',
  textLight: '#f7f0d9',
  textDim: '#aab6e8',
  textFaint: '#8f9bd0',
  textDark: '#1b2340',
  textMuted: '#6d7288',
  panelDark: '#0d1740',
  panelLine: '#2b3a7a',
  cream: '#faf5e8',
  navy: '#0f1a3d',
  red: '#c8393c',
  blue: '#2b47ad',
  indigo: '#4b3f8f',
  shadow: '#060b1c',
} as const;

/** رنگ دسته — از پالت مشترک کارت‌ها (CAT_COLORS) */
export function catColor(cat: CatKey): string {
  return CAT_COLORS[cat] || '#8e9bc0';
}

/** رنگ تیرهٔ دسته — برای گرادیان نوار پنل */
export function catDeep(cat: CatKey): string {
  const c = CAT_COLORS[cat] || '#8e9bc0';
  const n = parseInt(c.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * 0.62);
  const g = Math.round(((n >> 8) & 255) * 0.62);
  const b = Math.round((n & 255) * 0.62);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// ---------- نشان برند (لوگو — ثابت در همهٔ نوبت‌ها) ----------

/** نشان رصدبان — دایرهٔ رادار + نشان طلایی؛ هم‌سبک کارت تحلیل. خالص. */
export function brandMarkSvg(cx: number, cy: number, r: number): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.66}" fill="none" stroke="#ffffff" stroke-width="1.5" opacity="0.22"/>
  <path d="M ${cx} ${cy - r * 0.62} L ${cx + r * 0.38} ${cy - r * 0.08} L ${cx} ${cy - r * 0.2} L ${cx - r * 0.38} ${cy - r * 0.08} Z" fill="${IG_BRAND.gold}"/>
  <path d="M ${cx} ${cy + r * 0.62} L ${cx + r * 0.38} ${cy + r * 0.08} L ${cx} ${cy + r * 0.2} L ${cx - r * 0.38} ${cy + r * 0.08} Z" fill="#ffffff" opacity="0.85"/>
  <circle cx="${cx + r * 0.52}" cy="${cy - r * 0.52}" r="${r * 0.1}" fill="${IG_BRAND.gold}"/>`;
}

/** قطب‌نمای هشت‌پر — نشان تحریریه‌ای؛ هم‌سبک مرجع. خالص. */
export function compassRoseSvg(cx: number, cy: number, r: number, color = '#ffffff'): string {
  const R = r;
  const r2 = r * 0.32;
  const pts = (angle: number, rad: number) => `${(cx + rad * Math.sin(angle)).toFixed(1)} ${(cy - rad * Math.cos(angle)).toFixed(1)}`;
  let star = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const a1 = a - Math.PI / 8;
    const a2 = a + Math.PI / 8;
    star += `<path d="M ${pts(a, R)} L ${pts(a1, r2)} L ${pts(a2, r2)} Z" fill="${color}" opacity="${i % 2 === 0 ? 0.95 : 0.55}"/>`;
  }
  return `<g>${star}
  <circle cx="${cx}" cy="${cy}" r="${(r * 0.2).toFixed(1)}" fill="${color}" opacity="0.9"/>
  <circle cx="${cx}" cy="${cy}" r="${(r * 0.08).toFixed(1)}" fill="${IG_BRAND.gold}"/></g>`;
}

// ---------- قاب صفحه ----------

/** قاب SVG عمودی — پس‌زمینهٔ سرمه‌ای + نقش‌نما + خطوط مورب کم‌رنگ. خالص. */
export function svgFrameV(inner: string, h: number, fontFa: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${IG_W}" height="${h}" viewBox="0 0 ${IG_W} ${h}" font-family="${fontFa}">
  <defs>
    <linearGradient id="mast" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101c4a"/><stop offset="0.55" stop-color="#1e2f6e"/><stop offset="1" stop-color="#4356b8"/>
    </linearGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a1128"/><stop offset="1" stop-color="#16204d"/>
    </linearGradient>
    <linearGradient id="band" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2b47ad"/><stop offset="1" stop-color="#162a72"/>
    </linearGradient>
    <linearGradient id="indigo" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5a4aa8"/><stop offset="1" stop-color="#2a1f63"/>
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill="#ffffff" opacity="0.05"/>
    </pattern>
    <pattern id="stripes" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="18" stroke="#ffffff" stroke-width="7" opacity="0.05"/>
    </pattern>
  </defs>
  <rect width="${IG_W}" height="${h}" fill="url(#bg)"/>
  <rect width="${IG_W}" height="${h}" fill="url(#dots)"/>
  ${inner}
</svg>`;
}

/** سایهٔ پنل — مستطیل تیره با آفست؛ پشت کارت کرم. */
export function cardShadow(x: number, y: number, w: number, h: number, r = 18): string {
  return `<rect x="${(x + 5).toFixed(1)}" y="${(y + 7).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" ry="${r}" fill="${IG_BRAND.shadow}" opacity="0.38"/>`;
}

/** نوار عنوان پنل — گوشه‌های بالا گرد، پایین صاف؛ متن سفید/آیکون. */
export function ribbonSvg(
  x: number, y: number, w: number, h: number, color: string,
  label: string, icon: string, opts: { align?: 'right' | 'left'; labelInset?: number } = {},
): string {
  const r = 18;
  const right = opts.align !== 'left';
  const inset = opts.labelInset ?? 18;
  const tx = right ? x + w - inset : x + inset;
  const anchor = right ? 'end' : 'start';
  return `<path d="M ${x.toFixed(1)} ${(y + h).toFixed(1)} V ${(y + r).toFixed(1)} Q ${x.toFixed(1)} ${y.toFixed(1)} ${(x + r).toFixed(1)} ${y.toFixed(1)} H ${(x + w - r).toFixed(1)} Q ${(x + w).toFixed(1)} ${y.toFixed(1)} ${(x + w).toFixed(1)} ${(y + r).toFixed(1)} V ${(y + h).toFixed(1)} Z" fill="${color}"/>
  <path d="M ${x.toFixed(1)} ${(y + h).toFixed(1)} V ${(y + r).toFixed(1)} Q ${x.toFixed(1)} ${y.toFixed(1)} ${(x + r).toFixed(1)} ${y.toFixed(1)} H ${(x + w - r).toFixed(1)} Q ${(x + w).toFixed(1)} ${y.toFixed(1)} ${(x + w).toFixed(1)} ${(y + r).toFixed(1)} V ${(y + h).toFixed(1)} Z" fill="url(#stripes)" opacity="0.5"/>
  <text x="${tx.toFixed(1)}" y="${(y + h / 2 + 9).toFixed(1)}" font-size="27" font-weight="800" fill="#ffffff" text-anchor="${anchor}" letter-spacing="0.2">${'\u202B'}${label}${'\u202C'}</text>
  ${right ? icon : icon}`;
}

/** آیکون دایره‌ای — صحنهٔ خطی سفید روی دایرهٔ رنگی. */
export function iconCircleSvg(cx: number, cy: number, r: number, color: string, scene: string): string {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="0.16"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.5"/>
  <g transform="translate(${(cx - r * 0.62).toFixed(1)} ${(cy - r * 0.44).toFixed(1)}) scale(${(r * 1.24 / 100).toFixed(3)})">${scene}</g>`;
}

/** قرص برچسب — پس‌زمینهٔ رنگی + متن. */
export function pillSvg(x: number, y: number, w: number, h: number, fill: string, text: string, color: string, size = 22): string {
  return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="${h / 2}" ry="${h / 2}" fill="${fill}"/>
  <text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + size * 0.36).toFixed(1)}" font-size="${size}" font-weight="800" fill="${color}" text-anchor="middle">${'\u202B'}${text}${'\u202C'}</text>`;
}

/** آسمان‌خط شهر با گنبد و مناره — پانوشت مرجع‌گونه. خالص. */
export function skylineSvg(baseY: number): string {
  return `<g fill="${IG_BRAND.shadow}">
  <rect x="0" y="${baseY + 34}" width="1080" height="${92}"/>
  <rect x="34" y="${baseY + 44}" width="52" height="60"/>
  <rect x="96" y="${baseY + 26}" width="46" height="78"/>
  <rect x="152" y="${baseY + 50}" width="60" height="54"/>
  <path d="M232 ${baseY + 62} Q262 ${baseY + 10} 292 ${baseY + 62} Z"/>
  <rect x="222" y="${baseY + 42}" width="7" height="52"/>
  <rect x="300" y="${baseY + 30}" width="7" height="64"/>
  <rect x="326" y="${baseY + 48}" width="54" height="56"/>
  <rect x="392" y="${baseY + 20}" width="52" height="84"/>
  <rect x="456" y="${baseY + 40}" width="46" height="60"/>
  <rect x="514" y="${baseY + 54}" width="58" height="46"/>
  <path d="M588 ${baseY + 58} Q620 ${baseY + 6} 652 ${baseY + 58} Z"/>
  <rect x="578" y="${baseY + 38}" width="7" height="56"/>
  <rect x="660" y="${baseY + 34}" width="7" height="60"/>
  <rect x="686" y="${baseY + 46}" width="58" height="54"/>
  <rect x="754" y="${baseY + 24}" width="50" height="76"/>
  <rect x="816" y="${baseY + 50}" width="56" height="50"/>
  <rect x="884" y="${baseY + 30}" width="52" height="70"/>
  <rect x="948" y="${baseY + 48}" width="58" height="52"/>
  <rect x="1016" y="${baseY + 22}" width="44" height="78"/>
</g>`;
}

// ---------- صحنه‌های برداری اختصاصی (بند ۵: تصویرسازی متناسب با ماهیت خبر) ----------
// جعبهٔ نرمال ۱۰۰×۷۰؛ فراخواننده با translate+scale یکنواخت می‌نشاند (stroke کج نمی‌شود).

/** یک صحنهٔ مفهومی از دستهٔ خبری — ۱۰۰×۷۰ نرمال. خالص. */
export function sceneSvg(x: number, y: number, w: number, cat: CatKey, color: string, opacity = 1): string {
  const s = w / 100;
  const s0 = `stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const soft = `fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="2.5"`;
  let art = '';
  switch (cat) {
    case 'war': // موشک + سپر + موج انفجار
      art = `
  <path d="M40 58 L40 24 Q40 12 48 10 Q56 12 56 24 L56 58 Z" ${soft}/>
  <path d="M40 30 L33 38 L40 42 M56 30 L63 38 L56 42" ${s0}/>
  <path d="M44 58 L44 64 M52 58 L52 64" ${s0}/>
  <circle cx="77" cy="47" r="9" ${s0}/>
  <path d="M71 44 Q77 40 83 44 M77 39 L77 55" ${s0}/>
  <path d="M18 12 Q26 18 28 26 M10 24 Q16 28 18 34" ${s0}/>`;
      break;
    case 'politics': // گنبد مجلس + ستون‌ها
      art = `
  <path d="M50 8 Q66 18 66 28 L34 28 Q34 18 50 8 Z" ${soft}/>
  <line x1="28" y1="28" x2="72" y2="28" ${s0}/>
  <line x1="36" y1="34" x2="36" y2="54" ${s0}/>
  <line x1="50" y1="32" x2="50" y2="54" ${s0}/>
  <line x1="64" y1="34" x2="64" y2="54" ${s0}/>
  <path d="M24 54 L76 54 L76 62 L24 62 Z" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2.5"/>`;
      break;
    case 'world': // کرهٔ زمین + مدارها
      art = `
  <circle cx="50" cy="36" r="24" ${s0}/>
  <ellipse cx="50" cy="36" rx="10" ry="24" ${s0}/>
  <line x1="26" y1="36" x2="74" y2="36" ${s0}/>
  <path d="M30 24 Q50 16 70 24 M30 48 Q50 56 70 48" ${s0}/>
  <circle cx="14" cy="14" r="4" fill="${color}"/>
  <circle cx="88" cy="58" r="3" fill="${color}"/>`;
      break;
    case 'incidents': // آژیر هشدار
      art = `
  <path d="M38 46 L38 30 Q38 19 50 19 Q62 19 62 30 L62 46 Z" ${soft}/>
  <line x1="30" y1="46" x2="70" y2="46" ${s0}/>
  <line x1="25" y1="52" x2="75" y2="52" ${s0}/>
  <circle cx="50" cy="12" r="3.5" fill="${color}"/>
  <path d="M50 26 L50 40" ${s0}/>`;
      break;
    case 'economy': // سکه‌ها + فلش صعود
      art = `
  <ellipse cx="32" cy="52" rx="15" ry="6" ${soft}/>
  <path d="M17 52 L17 45 Q17 39 32 39 Q47 39 47 45 L47 52" ${s0} opacity="0.75"/>
  <path d="M30 39 L30 32 Q30 26 45 26 Q60 26 60 32" ${s0} opacity="0.45"/>
  <path d="M12 30 L30 21 L44 27 L74 10" ${s0}/>
  <path d="M74 10 L62 11 M74 10 L73 22" ${s0}/>`;
      break;
    case 'tech': // ریزتراشه
      art = `
  <rect x="32" y="18" width="36" height="36" rx="5" ${soft}/>
  <rect x="43" y="29" width="14" height="14" rx="3" ${s0}/>
  <path d="M32 28 H18 M32 44 H18 M68 28 H82 M68 44 H82 M38 18 V8 M62 18 V8 M38 54 V64 M62 54 V64" ${s0}/>
  <circle cx="18" cy="28" r="2.5" fill="${color}"/><circle cx="82" cy="44" r="2.5" fill="${color}"/>`;
      break;
    case 'health': // قلب + صلیب
      art = `
  <path d="M50 58 Q24 46 24 30 Q24 17 36 17 Q45 17 50 26 Q55 17 64 17 Q76 17 76 30 Q76 46 50 58 Z" ${soft}/>
  <path d="M44 32 H56 M50 26 V38" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
      break;
    case 'culture': // کتاب باز + قلم
      art = `
  <path d="M22 26 Q36 19 49 25 Q62 19 78 26 L78 52 Q62 45 49 51 Q36 45 22 52 Z" ${soft}/>
  <line x1="49" y1="25" x2="49" y2="51" ${s0}/>
  <path d="M64 8 L76 20 L59 24 Z" fill="${color}"/>`;
      break;
    case 'sports': // توپ + دروازه
      art = `
  <circle cx="38" cy="42" r="15" ${s0}/>
  <path d="M38 33 L46 39 L43 48 L33 48 L30 39 Z" ${s0}/>
  <path d="M60 16 V52 M60 52 H84 M84 16 V52 M60 34 H84" ${s0}/>`;
      break;
    case 'society': // خانه‌ها + شهروند
      art = `
  <path d="M16 56 V37 L29 26 L42 37 V56 Z" ${soft}/>
  <path d="M38 56 V41 L51 31 L64 41 V56 Z" ${soft}/>
  <circle cx="82" cy="30" r="6" ${s0}/>
  <path d="M82 36 V54 M74 42 L82 36 L90 42 M74 54 L82 47 L90 54" ${s0}/>`;
      break;
    default: // قطب‌نما — سایر
      art = `
  <circle cx="50" cy="34" r="15" ${s0}/>
  <path d="M50 50 L55 66 L50 61 L45 66 Z" fill="${color}"/>
  <path d="M50 25 V43 M41 34 H59" ${s0} opacity="0.55"/>
  <circle cx="50" cy="34" r="3" fill="${color}"/>`;
  }
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})" opacity="${opacity}">${art}</g>`;
}
