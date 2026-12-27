/**
 * رندر نمونهٔ کارت توییت جدید — بازبینی چشمی خواسته‌های ۲۸ دسامبر:
 *  ۱) فونت درشت خوانا بدون باز کردن عکس (متن ۳۸px)
 *  ۲) آواتار توییت‌زننده سمت راست هر ردیف (واقعی + placeholder)
 *  ۳) عنوان قابل‌تنظیم (تخلیهٔ شب «توییتهای شبِ مانده»)
 */
import { makeTweetCardSvg, tweetRowHeight } from '../bot/news-card';
import { renderDensityFor } from '../bot/render-scale';
import type { TripleDate } from '../bot/calendar';
import sharp from 'sharp';

const DATE: TripleDate = {
  weekdayFa: 'شنبه',
  shamsi: '۶ دی ۱۴۰۵',
  miladi: '2026-12-28',
} as TripleDate;

async function makeFakeAvatar(color: string, letter: string): Promise<string> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240">
    <rect width="240" height="240" fill="${color}"/>
    <circle cx="120" cy="90" r="46" fill="#fff"/>
    <ellipse cx="120" cy="200" rx="76" ry="46" fill="#fff"/>
    <text x="120" y="60" font-size="40" fill="#fff" text-anchor="middle" font-family="sans-serif">${letter}</text>
  </svg>`;
  const jpg = await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
  return `data:image/jpeg;base64,${jpg.toString('base64')}`;
}

async function main() {
  const av1 = await makeFakeAvatar('#1d4ed8', 'T');
  const av2 = await makeFakeAvatar('#b91c1c', 'Z');
  const items = [
    {
      source: '𝕏 Donald Trump',
      faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)',
      fa: 'آمریکا هیچ‌گونه انعطافی در تحریم‌های ایران نخواهد داشت تا اینکه تضمین‌های کامل و قابل‌راستی‌آزمایی دربارهٔ عدم دسترسی به سلاح هسته‌ای ارائه شود.',
      avatarDataUri: av1,
    },
    {
      source: '𝕏 Volodymyr Zelensky',
      faName: 'ولودیمیر زلنسکی (رئیس‌جمهور اوکراین)',
      fa: 'اوکراین با تمام ظرفیت خود در کنار شرکای اروپایی خود برای رسیدن به یک راه‌حل پایدار و عادلانه ایستاده است و آمادگی کامل برای ادامهٔ گفت‌وگوها را دارد.',
      avatarDataUri: av2,
    },
    {
      source: '𝕏 Israel Defense Forces',
      faName: 'ستاد کل ارتش رژیم صهیونیستی',
      fa: 'این یک توییت بدون آواتار است — نگهدارندهٔ برداری شخص باید در سمت راست ردیف نشان داده شود.',
    },
  ];
  console.log('row heights:', items.map((i) => tweetRowHeight(i.fa)));

  const svg = makeTweetCardSvg({ date: DATE, items });
  if (!svg) throw new Error('empty svg');
  const m = svg.match(/width="(\d+)" height="(\d+)"/)!;
  const w = Number(m[1]), h = Number(m[2]);
  const png = await sharp(Buffer.from(svg), { density: renderDensityFor(w, h) }).png().toBuffer();
  await sharp(png).toFile('/home/z/my-project/download/tweet-card-sample.png');
  console.log('card:', w, 'x', h, '| png bytes:', png.length);

  // نمونهٔ تخلیهٔ شب — عنوان سفارشی + placeholder + یک مورد
  const night = makeTweetCardSvg({
    date: DATE,
    title: 'توییتهای شبِ مانده',
    items: [items[0]!],
  });
  const mn = night.match(/width="(\d+)" height="(\d+)"/)!;
  const png2 = await sharp(Buffer.from(night), { density: renderDensityFor(Number(mn[1]), Number(mn[2])) }).png().toBuffer();
  await sharp(png2).toFile('/home/z/my-project/download/tweet-card-night-sample.png');
  console.log('night card:', mn[1], 'x', mn[2]);

  // خرده‌چک ساختاری
  const checks = {
    'font 38 body': svg.includes('font-size="38"'),
    'font 34 name': svg.includes('font-size="34"'),
    'font 28 source': svg.includes('font-size="28"'),
    'avatar image tag': svg.includes('clip-path="url(#twav0)"') && svg.includes('<image'),
    'placeholder person': svg.includes('#2e6b4f'),
    'custom title': night.includes('توییتهای شبِ مانده'),
    'default title': svg.includes('توییت‌های مقامات تأثیرگذار'),
  };
  console.log('checks:', checks);
  if (Object.values(checks).some((v) => !v)) throw new Error('FAIL: ' + JSON.stringify(checks));
  console.log('ALL CHECKS PASS');
}

main().catch((e) => { console.error(e); process.exit(1); });
