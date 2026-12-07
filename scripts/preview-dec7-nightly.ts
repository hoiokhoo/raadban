/**
 * پیش‌نمایش ۷ دسامبر — کارت و آلارم «اخبار فوری شبانگاهی» (قرمز ثابت، بدون آلارم متحرک).
 * خروجی: scripts/preview-dec7-card.png + scripts/preview-dec7-alarm.png
 */
import { writeFileSync } from 'node:fs';
import { renderWarBatchCardPng } from '../bot/news-card';
import { renderWarAlarmPng } from '../bot/breaking';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-07', 'Asia/Tehran', 'umalqura');

const ITEMS = [
  {
    source: 'خبرگزاری تسنیم',
    text: 'پدافند هوایی کشور موشک مهاجم را در آسمان غربی منهدم کرد؛ بقایای آن در حاشیهٔ شهر یافت شد و مقامات از آماده‌بودن کامل سامانه‌ها خبر دادند.',
  },
  {
    source: 'Al Arabiya',
    faName: 'العربیه',
    text: 'منابع منطقه‌ای از تبادل آتش میان یک ناو آمریکایی و قایق‌های تندرو در تنگهٔ هرمز گزارش می‌دهند.',
  },
  {
    source: 'IGeophysics',
    text: 'زمین‌لرزهٔ ۵/۱ ریشتری در عمق ۸ کیلومتری جنوب استان هرمزگان ثبت شد؛ تا این لحظه خسارتی گزارش نشده است.',
  },
];

async function main() {
  const card = await renderWarBatchCardPng({ items: ITEMS, date: DATE });
  if (card) {
    writeFileSync('scripts/preview-dec7-card.png', card.png);
    console.log('CARD OK', card.width, 'x', card.height, card.png.length, 'bytes');
  } else console.log('CARD NULL');

  const alarm = await renderWarAlarmPng();
  if (alarm) {
    writeFileSync('scripts/preview-dec7-alarm.png', alarm.png);
    console.log('ALARM OK', alarm.width, 'x', alarm.height, alarm.png.length, 'bytes');
  } else console.log('ALARM NULL');
}

void main();
