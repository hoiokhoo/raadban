/**
 * پیش‌نمایش رندر کارت‌های مربعی ۱۱ دسامبر — خواستهٔ «ابعاد مربعی + اینفوگرافیک پوستری».
 * خروجی: /tmp/prev/*.jpg (کوچک‌شده برای بازبینی سریع) + /tmp/prev/*.png (تمام‌مقیاس).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseAnalysisSections, makeAnalysisCardSvg, renderAnalysisCardPages, paginateAnalysisSections, type AnalysisCardInput } from '../bot/analysis-card';
import { tripleDateOf } from '../bot/calendar';

const OUT = '/tmp/prev';
mkdirSync(OUT, { recursive: true });

const sharp = (await import('sharp')).default;

const DATE = tripleDateOf('2026-12-11', 'Asia/Tehran', 'umalqura');

async function savePng(name: string, png: Buffer) {
  writeFileSync(`${OUT}/${name}.png`, png);
  await sharp(png).resize(560, 560, { fit: 'inside' }).jpeg({ quality: 82 }).toFile(`${OUT}/${name}.jpg`);
  console.log(`✓ ${name} (${png.length} bytes)`);
}

// ---------- نمونهٔ ژئو (تحلیل جامع با بنر داستان) ----------
const SAMPLE_GEO = `🧭 محور مذاکرات و فشار تحریمی بر ایران در کانون توجه دو طیف

🔍 تحلیل
• مذاکرات غیرمستقیم ایران و آمریکا در مسقط با وساطت عمان وارد مرحلهٔ تازه‌ای شده است؛ دو طیف روایت متفاوتی از «توافق نزدیک» دارند و فاصلهٔ ارزیابی آن‌ها زیاد است.
• گشایش مجدد پای مذاکره‌کنندگان در وین با میانجی‌گری اروپا نشانهٔ بازگشت مسیر دیپلماسی است؛ هر دو طیف این را «تنفس دیپلماتیک» می‌خوانند اما از پیامد آن با خوش‌بینی متفاوت می‌گویند.
• فشار تحریمی جدید بر شبکهٔ صادرات نفت ایران در رسانه‌های همسو «آزمون اقتدار» و در رسانه‌های مخالف «اثبات کارایی فشار» توصیف شده؛ تضاد روایت‌ها بر سر اثر واقعی آن است.
• تحرکات نظامی در تنگهٔ هرمز نسبت به بازهٔ قبل آرام‌تر است؛ هر دو روایت بر پرهیز از درگیری مستقیم متمرکزند.

🔮 چشم‌انداز بازهٔ بعد
• واکنش اروپا به پاسخ تهران باید رصد شود؛ احتمال نشست فوری شورای امنیت در صورت شکست گفت‌وگوها جدی است.`;

// ---------- نمونهٔ سحرگاهی (بخش شماره‌دار + منابع) ----------
const SAMPLE_DAWN = `🧭 روزی از مذاکره و موشک

📌 رویدادهای کلیدی
۱. ایران و آمریکا در مسقط گفت‌وگو کردند؛ توافق در دسترس توصیف شد.
۲. حوثی‌ها یک پهپاد رهگیری کردند؛ خسارتی گزارش نشد.
۳. ارتش ایران رزمایش پدافندی را در استان بوشهر آغاز کرد.

🔍 تحلیل و پیامدها
• مسیر مسقط می‌تواند به شروع مذاکرات فنی برگردد؛ فاصلهٔ روایت دو طیف بر سر «توافق نزدیک» است.

🗞 منابع: رویترز، الجزیره، تسنیم، ایرنا`;

async function analysisPreview() {
  const parsedGeo = parseAnalysisSections(SAMPLE_GEO);
  const inputGeo: AnalysisCardInput = {
    headline: 'تحلیل جامع صبحگاهی رصدبان',
    date: DATE,
    analysisTitle: parsedGeo.title,
    banner: 'در جریان: مذاکرات مسقط (قسمت ۳)',
    sections: parsedGeo.sections.map((s) => ({
      header: s.header || 'تحلیل',
      icon: s.icon,
      items: s.items.map((t, i) => ({ text: t, num: s.items.length > 1 ? String(i + 1) : undefined })),
    })),
  };
  const pagesGeo = paginateAnalysisSections(inputGeo, 8);
  console.log(`— ژئو: ${pagesGeo.length} صفحه (سربرگ‌ها: ${pagesGeo.map((p) => p.sections.map((s) => s.header).join(' | ')).join(' // ')})`);
  for (let i = 0; i < pagesGeo.length; i++) {
    const svg = makeAnalysisCardSvg(pagesGeo[i]!, 8);
    const m = svg.match(/width="(\d+)" height="(\d+)"/);
    console.log(`  صفحه ${i + 1}: ${m?.[1]}×${m?.[2]}`);
    const png = await sharp(Buffer.from(svg), { density: 216 }).png().toBuffer();
    await savePng(`analysis-geo-${i + 1}`, png as unknown as Buffer);
  }

  const parsedDawn = parseAnalysisSections(SAMPLE_DAWN);
  const inputDawn: AnalysisCardInput = {
    headline: 'خلاصه اخبار سحرگاهی',
    date: DATE,
    analysisTitle: parsedDawn.title,
    sections: parsedDawn.sections.map((s) => ({
      header: s.header,
      icon: s.icon,
      items: s.items.map((t, i) => ({ text: t, num: s.items.length > 1 ? String(i + 1) : undefined })),
    })),
  };
  const cards = await renderAnalysisCardPages(inputDawn, { maxLinesPerItem: 4 });
  console.log(`— سحرگاهی (مسیر واقعی رندر): ${cards.length} کارت`);
  for (let i = 0; i < cards.length; i++) {
    await savePng(`analysis-dawn-${i + 1}`, cards[i]!.png as unknown as Buffer);
  }
}

await analysisPreview();
console.log('پایان — پیش‌نمایش‌ها در /tmp/prev');
