/**
 * 🎨 نظام طراحی اینفوگرافیک رصدبان — هویت بصری ثابت رسانه (بند ۸ پرامپت استاد:
 * «برای تمام خروجی‌ها یک Design System اختصاصی بساز… اینفوگرافیک صبح، ظهر، عصر و شب
 * باید متعلق به یک رسانه واحد به نظر برسند»).
 *
 * ثابت‌ها (جابه‌جاییِ هر کدام بدون بازنویسی هسته ممکن است):
 *  • نسبت عمودی ۴:۵ برای پیام‌رسان — ۱۰۸۰×۱۳۵۰ (بند ۳: «نسبت تصویر عمودی ۴:۵»)
 *  • پالت: سرمهٔ رصدبان + طلایی هویت + رنگ اختصاصی هر دسته
 *  • لوگو/برند سربرگ، جایگاه تاریخ/شناسه، سبک کادرها و پانوشت
 *  • صحنه‌های برداری اختصاصی هر دستهٔ خبری (بند ۵: تصویرسازی اختصاصی — «اگر تصویر واقعی
 *    در دسترس نیست، تصویرسازی مفهومی تولید کن و آن را به‌عنوان عکس مستند معرفی نکن»؛
 *    صریح‌تر: هیچ عکس مستندی ادعا نمی‌شود — پانوشت موضوعات صحنه‌ها را «تصویرسازی
 *    مفهومی» معرفی می‌کند)
 * سوراخ اتصال موتور رندر: svg.ts قالب‌ها را از همین ثابت‌ها می‌چیند و render.ts فقط
 * SVG→PNG می‌کند — تعویض موتور رندر (مثلاً ساتوری/رزوگ/کانواس) هسته را نمی‌لغزد.
 */
import { CAT_COLORS } from '../digest-infographic';
import type { CatKey } from '../categories';

// ---------- هندسه (۴:۵ عمودی — ۱۰۸۰×۱۳۵۰؛ رندر ۳× = ۳۲۴۰×۴۰۵۰ = مجموع ۷۲۹۰ ≤ سقف بله) ----------

export const IG_W = 1080;
export const IG_PAGE_H = 1350;
export const IG_PAD = 42;
/** سربرگ کامل — جلد */
export const IG_MAST_H = 240;
/** سربرگ نازک — صفحات داخلی */
export const IG_MAST_SLIM_H = 128;
/** پانوشت همهٔ صفحات — برند + شناسه + شمارهٔ صفحه */
export const IG_FOOTER_H = 58;

// ---------- پالت هویت ----------

export const IG_BRAND = {
  name: 'رصدبان',
  gold: '#f7d788',
  goldDeep: '#8a6a12',
  ink: '#101a3d',
  paper: '#f6f8ff',
  paperAlt: '#eef1fb',
  textLight: '#f7f0d9',
  textDim: '#aab6e8',
  textFaint: '#8f9bd0',
  textDark: '#242c55',
  metaDark: '#6b76a8',
  panelDark: '#0d1740',
  panelLine: '#2b3a7a',
} as const;

/** رنگ دسته — از پالت مشترک کارت‌ها (CAT_COLORS) */
export function catColor(cat: CatKey): string {
  return CAT_COLORS[cat] || '#8e9bc0';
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

// ---------- قاب صفحه ----------

/** قاب SVG عمودی — پس‌زمینهٔ سرمه‌ای + نقش‌نما؛ مشترک همهٔ صفحات. خالص. */
export function svgFrameV(inner: string, h: number, fontFa: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${IG_W}" height="${h}" viewBox="0 0 ${IG_W} ${h}" font-family="${fontFa}">
  <defs>
    <linearGradient id="mast" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101c4a"/><stop offset="1" stop-color="#4356b8"/>
    </linearGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a1128"/><stop offset="1" stop-color="#16204d"/>
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.6" fill="#ffffff" opacity="0.05"/>
    </pattern>
  </defs>
  <rect width="${IG_W}" height="${h}" fill="url(#bg)"/>
  <rect width="${IG_W}" height="${h}" fill="url(#dots)"/>
  ${inner}
</svg>`;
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
