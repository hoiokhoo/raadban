/**
 * 🖼 تصویرسازی‌های تحریریه‌ای اینفوگرافیک — خواستهٔ ۱۳ دسامبر ۲۰۲۶: «به سبک این عکس»
 * (پنل‌های تصویرسازی‌شدهٔ تحریریه‌ای، نه متن خشک).
 *
 * یازده صحنهٔ ثابت — یکی برای هر دستهٔ خبری — به‌صورت JPEG در bot/assets/ig-art؛
 * همه «تصویرسازی مفهومی»اند و نه عکس مستند (بند ۵ پرامپت استاد). متن‌ها با موتور
 * تایپوگرافی واقعی روی صفحه می‌نشینند؛ تصویرها هیچ متنی ندارند و هیچ شخص واقعی‌ای
 * در آن‌ها نیست. اگر فایلی غایب باشد، صفحه به صحنهٔ برداری (sceneSvg) برمی‌گردد —
 * رندر هرگز شکست نمی‌خورد.
 *
 * جاسازی با data-URI — نه لینک بیرونی؛ رندر در Actions بدون شبکه هم یکسان است.
 * (یافتهٔ ۱۳ دسامبر: MIME باید image/jpeg باشد — فایل‌های خروجی مولد تصویر JPEGاند.)
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CatKey } from '../categories';

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ART_DIR = join(PROJECT_ROOT, 'bot/assets/ig-art');
const cache = new Map<CatKey, string>();
let clipSeq = 0;

/** دادهٔ URI تصویر دسته — با کش؛ غایب → رشتهٔ خالی. */
export function artDataUri(cat: CatKey): string {
  const hit = cache.get(cat);
  if (hit !== undefined) return hit;
  try {
    const buf = readFileSync(join(ART_DIR, `${cat}.jpg`));
    const uri = `data:image/jpeg;base64,${buf.toString('base64')}`;
    cache.set(cat, uri);
    return uri;
  } catch {
    cache.set(cat, '');
    return '';
  }
}

/** آیا تصویر این دسته موجود است؟ */
export function hasArt(cat: CatKey): boolean {
  return artDataUri(cat).length > 0;
}

/** تصویر گردگوشه در SVG — clipPath یکتا؛ ذوق: preserveAspectRatio slice. */
export function artImageSvg(x: number, y: number, w: number, h: number, cat: CatKey, rx = 14): string {
  const uri = artDataUri(cat);
  if (!uri) return '';
  const id = `igart${++clipSeq}`;
  return `<clipPath id="${id}"><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${rx}" ry="${rx}"/></clipPath>
  <image x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})" href="${uri}"/>`;
}
