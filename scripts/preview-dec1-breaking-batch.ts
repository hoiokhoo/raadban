/**
 * پیش‌نمایش بصری بستهٔ فوری چندموردی — خواستهٔ ۱ دسامبر ۲۰۲۶:
 * «همرو تو یه پیام بفرست» — رندر PNG کارت فوریِ ۳تایی و ذخیره برای بازبینی چشمی.
 */
import { writeFileSync } from 'node:fs';
import { renderBreakingBatchCardPng, breakingBatchCardHeight } from '../bot/news-card';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-01', 'Asia/Tehran', 'umalqura');

const ITEMS = [
  { source: '🅣 Donald Trump (تروث‌سوشال)', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', text: 'ایران هرگز نباید به سلاح هسته‌ای دست یابد — ما همیشه کنار اسرائیل خواهیم بود و این حق را محفوظ نگه می‌داریم که در برابر هر تهدید از همهٔ ابزارها استفاده کنیم و این را به همهٔ متحدانمان اعلام کرده‌ایم.' },
  { source: '𝕏 Benjamin Netanyahu', faName: 'بنیامین نتانیاهو (نخست‌وزیر رژیم صهیونیستی)', text: 'ارتش ما آمادهٔ هر سناریویی در برابر ایران است؛ عملیات دفاعی ادامه خواهد یافت تا تهدید موشکی به طور کامل از بین برود.' },
  { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در منطقه در پاسخ به تهدیدهای نیروهای ایران در وضعیت آماده‌باش کامل هستند و هر اقدام تهاجمی پاسخ قاطع خواهد داشت.' },
];

const card = await renderBreakingBatchCardPng({ items: ITEMS, date: DATE });
if (!card) {
  console.error('رندر ناموفق');
  process.exit(1);
}
writeFileSync('scripts/preview-dec1-breaking-batch.png', card.png);
console.log(`کارت: ${card.width}×${card.height}px — ارتفاع منطقی: ${breakingBatchCardHeight(ITEMS)}px — ${card.png.length} بایت`);
