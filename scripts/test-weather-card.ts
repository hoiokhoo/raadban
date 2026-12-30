/**
 * آزمون دیداری کارت هواشناسی — خروجی: /tmp/card-test.png (اسکریپت یک‌بارمصرف)
 */
import { writeFileSync } from 'node:fs';
import { weatherCardSvg, renderWeatherCardPng } from '../bot/weather-card';
import { parseHourlyForecast } from '../bot/weather';
import { tripleDateOf } from '../bot/calendar';

function openMeteoFixture(): Record<string, unknown> {
  const time: string[] = [];
  const temperature_2m: number[] = [];
  const apparent_temperature: number[] = [];
  const precipitation_probability: Array<number | null> = [];
  const weather_code: number[] = [];
  const wind_speed_10m: number[] = [];
  const codes = [0, 0, 1, 2, 3, 3, 61, 61, 80, 3, 2, 45, 0, 0, 95, 95, 71, 73, 2, 1, 0, 0, 3, 2];
  for (let day = 13; day <= 15; day++) {
    for (let h = 0; h < 24; h++) {
      time.push(`2026-11-${day}T${String(h).padStart(2, '0')}:00`);
      const t = 3 + Math.round(12 * Math.sin(((h - 4) / 24) * Math.PI * 2) + 6);
      temperature_2m.push(t);
      apparent_temperature.push(t - 1);
      precipitation_probability.push([13, 14, 15].includes(day) && (h === 14 || h === 15) ? 65 : h % 6 === 0 ? null : 5);
      weather_code.push(codes[h]);
      wind_speed_10m.push(6 + (h % 9));
    }
  }
  return { hourly: { time, temperature_2m, apparent_temperature, precipitation_probability, weather_code, wind_speed_10m } };
}

const hours = parseHourlyForecast(openMeteoFixture(), '2026-11-14')!;
const tomorrow = tripleDateOf('2026-11-14', 'Asia/Tehran', 'umalqura');
writeFileSync('/tmp/card-test.svg', weatherCardSvg({ city: 'تهران', tomorrow, weatherHour: '21:00', hours }), 'utf8');
const card = await renderWeatherCardPng({ city: 'تهران', tomorrow, weatherHour: '21:00', hours });
if (!card) { console.error('رندر ناموفق'); process.exit(1); }
writeFileSync('/tmp/card-test.png', card.png);
console.log(`SVG: ${hours.length} ساعت | PNG: ${card.width}x${card.height} — ${(card.png.length / 1024).toFixed(0)}KB`);
