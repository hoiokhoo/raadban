/**
 * پیش‌نمایش بصری ویژگی‌های ۱ دسامبر (نوبت دوم):
 * ۱) کارت خبر خاص نارنجی سه‌موردی (آلارم نارنجی گردان) — PNG
 * ۲) گیف چراغ گردان نارنجی مستقل «خاص»
 */
import { writeFileSync } from 'node:fs';
import { renderSpecialBatchCardPng, breakingBatchCardHeight } from '../bot/news-card';
import { renderSpecialGif, makeSpecialGifFrameSvg } from '../bot/breaking';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-01', 'Asia/Tehran', 'umalqura');

const ITEMS = [
  { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی کشور موشک دشمن را در آسمان استان هرمزگان منهدم کرد؛ بقایای آن در حاشیهٔ شهرک ساحلی یافت شد و مقامات از آماده‌باش کامل خبر دادند.' },
  { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شده و منابع امنیتی از انهدام یک پهپاد مسلح در نزدیکی مرز خبر می‌دهند.' },
  { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در حال رصد حرکت جنگنده‌ها و تردد در تنگه هرمز هستند و هر تهدید پاسخ خواهد یافت.' },
];

const card = await renderSpecialBatchCardPng({ items: ITEMS, date: DATE });
if (!card) { console.error('رندر کارت خاص ناموفق'); process.exit(1); }
writeFileSync('scripts/preview-dec1-special-card.png', card.png);
console.log(`کارت خاص: ${card.width}×${card.height}px — ارتفاع منطقی ${breakingBatchCardHeight(ITEMS)}px — ${card.png.length} بایت`);

const gif = await renderSpecialGif();
if (!gif) { console.error('رندر گیف خاص ناموفق'); process.exit(1); }
writeFileSync('scripts/preview-dec1-special-beacon.gif', gif.gif);
console.log(`گیف چراغ نارنجی: ${gif.width}×${gif.height}px — ${gif.gif.length} بایت`);

// یک فریم هم به‌صورت PNG برای بازبینی پیکسلی
const sharp = (await import('sharp')).default;
const f0 = await sharp(Buffer.from(makeSpecialGifFrameSvg(0))).png().toBuffer();
writeFileSync('scripts/preview-dec1-special-frame.png', f0);
console.log(`فریم نمونه: ${f0.length} بایت — «خاص» در عنوان: ${makeSpecialGifFrameSvg(0).includes('خاص')}`);
