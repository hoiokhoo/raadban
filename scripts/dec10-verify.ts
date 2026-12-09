/**
 * آزمون یکپارچهٔ ۱۰ دسامبر — چهار مسیر زنده:
 * ۱) رندر کارت هواشناسی (PNG ۳×) → ترنسکد JPEG مسیر sendBalePhotoBytes (شبیه‌سازی بدون ارسال)
 * ۲) رندر کارت اطلاعیهٔ فروش (fulltext) + اندازه‌ی نهایی پس از ترنسکد
 * ۳) fetchMarketData زنده — بیت‌کوین جهانی (CoinGecko) + WTI (stooq) + برنت
 * ۴) هرس کهنگی صف با دادهٔ واقعی state زنده (شاخهٔ bot-state)
 */
import { renderWeatherCardPng } from '../bot/weather-card';
import { fetchHourlyForecast } from '../bot/weather';
import { tripleDateOf } from '../bot/calendar';
import { renderFullTextCardPages } from '../bot/fulltext-card';
import { fetchMarketData, formatMarketMessage } from '../bot/market';
import { pruneStaleBundleItems, type BundleItem } from '../bot/bundle';
import { writeFileSync, readFileSync } from 'node:fs';

async function main() {
  // ── ۱) هواشناسی + ترنسکد ──
  const tz = 'Asia/Tehran';
  const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const d = new Date(`${todayKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  const tomorrowKey = d.toISOString().slice(0, 10);
  const hours = await fetchHourlyForecast(35.6892, 51.389, tz, tomorrowKey).catch(() => null);
  console.log('۱) ساعت‌های معتبر پیش‌بینی:', hours?.length ?? 0);
  if (hours && hours.length > 0) {
    const tomorrow = tripleDateOf(tomorrowKey, tz);
    const card = await renderWeatherCardPng({ city: 'تهران', tomorrow, weatherHour: '21:30', hours });
    if (card) {
      const sharp = (await import('sharp')).default;
      const jpeg = await sharp(Buffer.from(card.png)).flatten({ background: '#0a1c30' }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
      writeFileSync('/home/z/my-project/scripts/dec10-weather-after.jpg', jpeg);
      console.log(`   کارت: ${card.width}×${card.height} — PNG ${(card.png.length / 1048576).toFixed(2)}MB → JPEG ${(jpeg.length / 1048576).toFixed(2)}MB (${Math.round((1 - jpeg.length / card.png.length) * 100)}٪ کوچکتر)`);
    } else console.log('   ❌ رندر کارت ناموفق');
  }

  // ── ۲) کارت اطلاعیهٔ فروش ──
  const sample = `اطلاعیهٔ فروش خودروهای تولیدات سال ۱۴۰۵
شرایط فروش اقساطی و نقدی خودروهای سایپا
مدل تیبا ۲ — قیمت فروش کارخانه ۱٬۶۱۰٬۰۰۰٬۰۰۰ ریال
مدل کوییک — قیمت فروش کارخانه ۱٬۸۹۰٬۰۰۰٬۰۰۰ ریال
ثبت‌نام از ساعت ۹ صبح روز یکشنبه در سامانه آغاز می‌شود.
مهلت ثبت‌نام تا پایان وقت اداری چهارشنبه است.`;
  const saleDate = tripleDateOf(todayKey, tz);
  const pages = await renderFullTextCardPages({
    date: saleDate,
    title: 'اطلاعیه فروش خودرو',
    items: [
      { source: 'متن کامل اطلاعیه', text: sample },
      { source: 'سایت فروش', text: 'سامانه فروش سایپا — https://saipa.iranecar.com' },
      { source: 'قیمت فروش کارخانه', text: '۱۶۱٬۰۰۰٬۰۰۰ تومان' },
      { source: 'قیمت بازار آزاد', text: 'از باما دریافت نشد' },
    ],
  });
  if (pages.pages.length > 0) {
    const sharp = (await import('sharp')).default;
    const p0 = pages.pages[0]!;
    const jpeg = await sharp(Buffer.from(p0.png)).flatten({ background: '#0a1c30' }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
    writeFileSync('/home/z/my-project/scripts/dec10-sale-card.jpg', jpeg);
    console.log(`۲) کارت اطلاعیه فروش: ${pages.pages.length} صفحه — ${p0.width}×${p0.height} — JPEG ${(jpeg.length / 1048576).toFixed(2)}MB`);
  } else console.log('۲) ❌ رندر کارت اطلاعیه ناموفق');

  // ── ۳) بازار زنده — جهانی‌ها ──
  const md = await fetchMarketData({ carChannels: [] }).catch((e: unknown) => {
    console.log('۳) fetchMarketData خطا:', e instanceof Error ? e.message : e);
    return null;
  });
  if (md) {
    const g = md.quotes.find((q) => q.key === 'btc_global');
    const w = md.quotes.find((q) => q.key === 'oil_wti');
    const b = md.quotes.find((q) => q.key === 'oil_brent');
    console.log(`۳) بیت‌کوین جهانی: ${g ? `${g.value} دلار (${g.srcLabel}) — تغییر ${g.changePct ?? '—'}٪` : 'دریافت نشد'}`);
    console.log(`   نفت WTI: ${w ? `${w.value} دلار (${w.srcLabel})` : 'دریافت نشد'}`);
    console.log(`   نفت برنت: ${b ? `${b.value} دلار (${b.srcLabel})` : 'دریافت نشد'}`);
    const msg = formatMarketMessage(md.quotes);
    console.log('--- نمونهٔ پیام متنی گزارش بازار (فقط بخش ارز/بازار) ---');
    for (const l of msg.split('\n')) if (/بیت|نفت|دلار/.test(l)) console.log('   ', l.replace(/<[^>]+>/g, ''));
    if (md.failures.length > 0) console.log('   منابع ناکام:', md.failures.join(' | '));
  }

  // ── ۴) هرس کهنگی صف روی state زنده ──
  try {
    const live = JSON.parse(readFileSync('/tmp/state-live.json', 'utf8')) as { bundleQueue?: BundleItem[] };
    const q = Array.isArray(live.bundleQueue) ? live.bundleQueue : [];
    const now = Date.now();
    const r = pruneStaleBundleItems(q, 12, now);
    const noStamp = q.filter((it) => !it.queuedAt).length;
    console.log(`۴) صف زنده: ${q.length} مورد — هرس ۱۲ساعته: ${r.dropped} حذف (بدون مُهر: ${noStamp}) — ${r.kept.length} می‌ماند`);
  } catch {
    console.log('۴) state زنده در دسترس نیست — عبور');
  }
}

main().catch((e) => { console.error('خطای مهلک:', e); process.exit(1); });
