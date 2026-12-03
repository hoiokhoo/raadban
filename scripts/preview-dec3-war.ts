/**
 * پیش‌نمایش بصری «اخبار جنگ» — ۳ دسامبر ۲۰۲۶ (خواستهٔ کاربر):
 * «عنوان خبر خاص رو عوض کن بزار اخبار جنگ … بدون آلارم متحرک و به شکل آلارم قرمر ثابت با
 *  پس زمینه قرمز کمرنگ» — رندر واقعی کارت چندموردی قرمز ثابت + آلارم قرمز ثابت مستقل
 *  و بازبینی پیکسلی (سهم رنگ سربرگ/زمینه — بدون هیچ نسخهٔ متحرک).
 */
import { writeFileSync } from 'node:fs';
import { renderWarBatchCardPng, breakingBatchCardHeight } from '../bot/news-card';
import { renderWarAlarmPng, makeWarAlarmSvg } from '../bot/breaking';
import { tripleDateOf } from '../bot/calendar';

const DATE = tripleDateOf('2026-12-03', 'Asia/Tehran', 'umalqura');

const ITEMS = [
  { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی کشور موشک دشمن را در آسمان استان هرمزگان منهدم کرد؛ بقایای آن در حاشیهٔ شهرک ساحلی یافت شد و مقامات از آماده‌باش کامل خبر دادند.' },
  { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شده و منابع امنیتی از انهدام یک پهپاد مسلح در نزدیکی مرز خبر می‌دهند.' },
  { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در حال رصد حرکت جنگنده‌ها و تردد در تنگه هرمز هستند و هر تهدید پاسخ خواهد یافت.' },
];

const card = await renderWarBatchCardPng({ items: ITEMS, date: DATE });
if (!card) { console.error('رندر کارت اخبار جنگ ناموفق'); process.exit(1); }
writeFileSync('scripts/preview-dec3-war-card.png', card.png);
console.log(`کارت اخبار جنگ: ${card.width}×${card.height}px — ارتفاع منطقی ${breakingBatchCardHeight(ITEMS)}px — ${card.png.length} بایت`);

const alarm = await renderWarAlarmPng();
if (!alarm) { console.error('رندر آلارم قرمز ثابت ناموفق'); process.exit(1); }
writeFileSync('scripts/preview-dec3-war-alarm.png', alarm.png);
console.log(`آلارم قرمز ثابت: ${alarm.width}×${alarm.height}px — ${alarm.png.length} بایت`);

// بازبینی پیکسلی — سربرگ قرمز تیره + زمینهٔ قرمز کم‌رنگ + گنبد قرمز؛ بدون تحریک نوری متحرک
const sharp = (await import('sharp')).default;
// نکتهٔ sharp: stats() روی «ورودی خام» است و extract را نادیده می‌گیرد — میانگین از پیکسل‌های raw
const meanOf = async (png: Buffer, x0: number, y0: number, w: number, h: number): Promise<[number, number, number]> => {
  const { data, info } = await sharp(png).extract({ left: x0, top: y0, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0;
  const px = info.width * info.height;
  for (let i = 0; i < data.length; i += info.channels) { r += data[i]!; g += data[i + 1]!; b += data[i + 2]!; }
  return [Math.round(r / px), Math.round(g / px), Math.round(b / px)];
};
const hdrH = Math.round(card.height * 0.08); // داخل سربرگ قرمز تیره
const hdr = await meanOf(card.png, 0, 0, card.width, hdrH);
const body = await meanOf(card.png, 0, Math.round(card.height * 0.5), card.width, Math.round(card.height * 0.25)); // بدنهٔ زمینه
const alarmMean = await meanOf(alarm.png, 0, 0, alarm.width, Math.round(alarm.height * 0.08)); // گوشهٔ زمینهٔ آلارم
console.log('سربرگ کارت RGB:', hdr.join('/'));
console.log('بدنهٔ کارت RGB:', body.join('/'));
console.log('زمینهٔ آلارم RGB:', alarmMean.join('/'));
const isRedHeader = hdr[0]! > 110 && hdr[0]! > hdr[1]! * 1.6 && hdr[2]! < 90;
const isLightRedBody = body[0]! > 235 && body[1]! > 215 && body[1]! < body[0]! && body[2]! < 230;
const isLightRedAlarmBg = alarmMean[0]! > 245 && alarmMean[1]! > 225 && alarmMean[2]! > 220 && alarmMean[2]! < alarmMean[0]!;
console.log(`سربرگ قرمز تیره: ${isRedHeader} — زمینهٔ بدنه قرمز کم‌رنگ روشن: ${isLightRedBody} — زمینهٔ آلارم قرمز کم‌رنگ: ${isLightRedAlarmBg}`);
console.log(`آلارم SVG شامل عنوان «جنگ»: ${makeWarAlarmSvg().includes('جنگ')} — بدون پرتو چرخان: ${!makeWarAlarmSvg().includes('beam')}`);
if (!isRedHeader || !isLightRedBody || !isLightRedAlarmBg) { console.error('!! بازبینی پیکسلی ناموفق — پالت قرمز درست نیست'); process.exit(1); }
console.log('بازبینی پیکسلی موفق — کارت/آلارم قرمز ثابت با پس‌زمینهٔ قرمز کم‌رنگ');
