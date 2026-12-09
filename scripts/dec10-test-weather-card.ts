/**
 * آزمون محلی ۱۰ دسامبر — کارت هواشناسی و کارت اطلاعیهٔ فروش چرا به متن برگشته‌اند؟
 * رندر واقعی + بررسی خطاها (بدون ارسال به بله).
 */
import { renderWeatherCardPng } from '../bot/weather-card';
import { fetchHourlyForecast } from '../bot/weather';
import { tripleDateOf } from '../bot/calendar';
import { shiftDateKey } from '../bot/geo'; // اگر نبود از calendar
import { writeFileSync } from 'node:fs';

async function main() {
  const tz = 'Asia/Tehran';
  const now = new Date();
  const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const tomorrowKey = shift(todayKey);
  console.log('امروز:', todayKey, '— فردا:', tomorrowKey);

  const hours = await fetchHourlyForecast(35.6892, 51.389, tz, tomorrowKey).catch((e) => {
    console.error('❌ fetchHourlyForecast خطا:', e instanceof Error ? e.message : e);
    return null;
  });
  console.log('ساعت‌های معتبر:', hours?.length ?? 0);
  if (hours && hours.length > 0) console.log('نمونه:', JSON.stringify(hours[0]));

  const tomorrow = tripleDateOf(tomorrowKey, tz);
  const card = await renderWeatherCardPng({ city: 'تهران', tomorrow, weatherHour: '21:00', hours: hours || [] });
  if (card) {
    writeFileSync('/home/z/my-project/scripts/dec10-weather-card-test.png', card.png);
    console.log(`✅ کارت رندر شد: ${card.width}×${card.height} — ${card.png.length} بایت`);
  } else {
    console.error('❌ رندر کارت null برگشت!');
  }
}

function shift(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

main().catch((e) => { console.error('خطای مهلک:', e); process.exit(1); });
