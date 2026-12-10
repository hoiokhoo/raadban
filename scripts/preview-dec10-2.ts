// پیش‌نمایش رندر کارت‌های جدید — کارت تحلیل (دو صفحه) + کارت فوری آواتار‌دار (تک‌موردی با آواتار و بدون آواتار + چندموردی)
// خروجی: scripts/preview-analysis-card.png و scripts/preview-urgent-banner*.png — برای بازبینی بصری کاربر
import { writeFileSync } from 'node:fs';
import { parseAnalysisSections, makeAnalysisCardSvg, renderAnalysisCardPages } from '../bot/analysis-card';
import { makeUrgentTweetBannerSvg } from '../bot/urgent-tweet-card';
import { tripleDateOf } from '../bot/calendar';
import { renderDensityFor } from '../bot/render-scale';

async function svgToPng(svg: string, outFile: string): Promise<void> {
  const sharp = (await import('sharp')).default;
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  const density = m ? renderDensityFor(Number(m[1]), Number(m[2])) : 72;
  const png = await sharp(Buffer.from(svg), { density }).png().toBuffer();
  writeFileSync(outFile, png);
  console.log(`✓ ${outFile} — ${Math.round(png.length / 1024)}KB`);
}

const GEO_SAMPLE = `🧭 محور مذاکرات و فشار تحریمی بر ایران در کانون توجه دو طیف

🔍 تحلیل
• گشایش مجدد پای مذاکره‌کنندگان در وین با میانجی‌گری اروپا نشانهٔ بازگشت مسیر دیپلماسی است؛ هر دو طیف این را «تنفس دیپلماتیک» می‌خوانند اما از پیامد آن با خوش‌بینی متفاوت می‌گویند و رصد واکنش واشنگتن را کلید روزهای آینده می‌دانند.
• فشار تحریمی جدید بر شبکهٔ صادرات نفت ایران در رسانه‌های همسو «آزمون اقتدار» و در رسانه‌های مخالف «اثبات کارایی فشار» توصیف شده است؛ تضاد روایت‌ها بر سر اثر واقعی همین تحریم‌ها است.
• تحرکات نظامی در تنگهٔ هرمز نسبت به بازهٔ قبل آرام‌تر است؛ هر دو روایت بر پرهیز از درگیری مستقیم متمرکزند و پروازهای شناسایی را کاهش‌یافته گزارش کرده‌اند.

🔮 چشم‌انداز بازهٔ بعد
• واکنش اروپا به پاسخ تهران باید رصد شود؛ احتمال نشست فوری شورای امنیت در صورت شکست گفت‌وگوها جدی است.
• ادامهٔ ارسال‌های ناوگروه آمریکایی به خلیج فارس می‌تواند در بازهٔ بعد محور خبری دو طیف بماند.`;

const date = tripleDateOf(new Date().toISOString().slice(0, 10), 'Asia/Tehran', 'umalqura');

// ۱) کارت تحلیل — صفحه‌بندی کامل
const parsed = parseAnalysisSections(GEO_SAMPLE);
const cardSvg = makeAnalysisCardSvg({
  headline: 'تحلیل جامع صبحگاهی رصدبان',
  date,
  analysisTitle: parsed.title,
  banner: '📖 در جریان: مذاکرات هسته‌ای وین (قسمت ۳)',
  sections: parsed.sections.map((s) => ({ header: s.header, icon: s.icon, items: s.items.map((t, i) => ({ text: t, num: s.items.length > 1 ? String(i + 1) : undefined })) })),
}, 8);
await svgToPng(cardSvg, 'scripts/preview-analysis-card.png');

// ۲) کارت فوری — تک‌موردی با آواتار واقعی‌نما (داده‌URI کوچک ساخته‌شده با sharp)
const sharp = (await import('sharp')).default;
const tinyJpeg = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#1c3f94"/><circle cx="120" cy="96" r="52" fill="#f0d7b6"/><path d="M40 240 Q120 150 200 240 Z" fill="#e8e8e8"/></svg>`)).jpeg().toBuffer();
const avatarDataUri = `data:image/jpeg;base64,${tinyJpeg.toString('base64')}`;
const bannerSingle = makeUrgentTweetBannerSvg({
  items: [{ source: '𝕏 Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', avatarDataUri }],
  date,
});
await svgToPng(bannerSingle, 'scripts/preview-urgent-single.png');

// ۳) کارت فوری — چندموردی (سه توییت‌زننده؛ دومی بدون آواتار)
const bannerMulti = makeUrgentTweetBannerSvg({
  items: [
    { source: '𝕏 Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', avatarDataUri },
    { source: '𝕏 Benjamin Netanyahu', faName: 'بنیامین نتانیاهو (نخست‌وزیر رژیم صهیونیستی)' },
    { source: '𝕏 Khamenei.ir', faName: 'بیانیه‌های رهبر انقلاب اسلامی', avatarDataUri },
  ],
  date,
});
await svgToPng(bannerMulti, 'scripts/preview-urgent-multi.png');

// ۴) رندر واقعی چندصفحه‌ای renderAnalysisCardPages (sharp واقعی)
const pages = await renderAnalysisCardPages({
  headline: 'تحلیل جامع صبحگاهی رصدبان',
  date,
  analysisTitle: parsed.title,
  sections: parsed.sections.map((s) => ({ header: s.header, icon: s.icon, items: s.items.map((t, i) => ({ text: t, num: s.items.length > 1 ? String(i + 1) : undefined })) })),
}, { maxLinesPerItem: 8 });
console.log(`renderAnalysisCardPages → ${pages.length} صفحه` + pages.map((p, i) => ` [${i}: ${p.width}×${p.height}]`).join(''));
process.exit(0);
