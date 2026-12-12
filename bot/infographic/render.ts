/**
 * 🖨 رندر PNG — سوراخ اتصال «موتور تولید تصویر» (بند ۳ قوانین: «تولید تصویر باید از طریق
 * ابزار واقعی Image Generation یا موتور طراحی گرافیکی متصل به سامانه انجام شود»).
 * موتور فعال: SVG برداری → librsvg (sharp) با فونت واقعی فارسی — همان خط تولید اثبات‌شدهٔ
 * همهٔ کارت‌های رصدبان؛ متن فارسی را موتور تایپوگرافی می‌نویسد نه مدل تصویرساز (بند ۶).
 * جابه‌جایی موتور (مثلاً ساتوری/رزوگ/کانواس) فقط همین فایل را عوض می‌کند.
 *
 * همه-یا-هیچ: شکست/خالی‌بودن هر صفحه → [] و فراخواننده به لایهٔ متنی برمی‌گردد (بند ۹.۸:
 * «در صورت بروز خطای تولید تصویر، سیستم باید تلاش مجدد انجام دهد و وضعیت را گزارش کند» —
 * اسلات علامت نمی‌خورد و چرخهٔ بعد دوباره می‌سازد).
 */
import type { InfographicSpec } from './spec';
import type { CardPng } from '../news-card';
import { BALE_DIM_SUM_MAX, renderDensityFor } from '../render-scale';
import { paginateSpecSvg } from './svg';

/** سقف صفحات هر گزارش — جلد + ۴ صفحه تحولات + ۱ موضوعات + داده + چشم‌انداز */
export const IG_MAX_PAGES = 9;

function svgDimsOf(svg: string): { w: number; h: number } | null {
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : null;
}

/** رندر همهٔ صفحات یک گزارش — عمودی ۴:۵ (۱۰۸۰×۱۳۵۰ → تراکم ۳× = ۳۲۴۰×۴۰۵۰).
 *  همه یا هیچ: خالی/شکست → []. */
export async function renderInfographicPages(spec: InfographicSpec): Promise<CardPng[]> {
  try {
    if (!spec || !spec.masthead) return [];
    let svgs = paginateSpecSvg(spec);
    if (svgs.length === 0 || svgs.length > IG_MAX_PAGES) return [];
    const sharp = (await import('sharp')).default;
    const out: CardPng[] = [];
    for (const svg of svgs) {
      if (!svg) return [];
      const d = svgDimsOf(svg);
      if (!d || d.w + d.h > BALE_DIM_SUM_MAX) return [];
      const png = await sharp(Buffer.from(svg), { density: renderDensityFor(d.w, d.h) }).png().toBuffer();
      const meta = await sharp(png).metadata();
      if (!meta.width || !meta.height || png.length < 5000) return [];
      out.push({ png, width: meta.width, height: meta.height });
    }
    return out;
  } catch (err) {
    console.error(`❌ رندر اینفوگرافیک شکست خورد: ${(err as Error)?.message || err}`);
    return [];
  }
}
