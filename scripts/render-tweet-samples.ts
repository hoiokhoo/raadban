/**
 * رندر نمونهٔ کارت توییت بازطراحی‌شده (۲۷ دسامبر) برای بازبینی چشمی:
 *  ۱) توییت کوتاه + آواتار واقعی (کشش فونت برای پُرکردن کف ۶۴۰)
 *  ۲) توییت سه‌خطی — همان مورد اسکرین‌شات کاربر (رسانه‌های صهیونیستی...)
 *  ۳) دو توییت: یکی با آواتار واقعی، یکی بدون (نگهدارندهٔ حرف اول نام)
 */
import { mkdirSync } from 'node:fs';
import { renderTweetCardPng } from '../bot/news-card';
import { renderDensityFor } from '../bot/render-scale';
import type { TweetCardItem } from '../bot/news-card';
import type { TripleDate } from '../bot/calendar';

const DATE: TripleDate = { weekdayFa: 'شنبه', shamsi: '۶ دی ۱۴۰۵', miladi: '2026-12-27' } as never;

async function makeFakeAvatar(seed: number): Promise<string> {
  const sharp = (await import('sharp')).default;
  // آواتار آزمایشی ۴۰۰×۴۰۰ — رنگ پس‌زمینه متفاوت + شکل بیضی چهره‌مانند
  const hue = 140 + seed * 60;
  const svgA = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
    <rect width="400" height="400" fill="hsl(${hue},60%,45%)"/>
    <circle cx="200" cy="160" r="70" fill="hsl(30,70%,80%)"/>
    <path d="M 80 400 Q 200 250 320 400 Z" fill="hsl(30,70%,80%)"/>
  </svg>`;
  const jpg = await sharp(Buffer.from(svgA)).resize(400, 400).jpeg({ quality: 82 }).toBuffer();
  return `data:image/jpeg;base64,${jpg.toString('base64')}`;
}

async function main() {
  mkdirSync('/home/z/my-project/download', { recursive: true });
  const avatar = await makeFakeAvatar(1);

  const cases: { name: string; items: TweetCardItem[] }[] = [
    {
      name: 'tweet-short-avatar',
      items: [
        {
          source: '𝕏 IDF',
          fa: 'پیام کوتاه آزمونی توییت.',
          faName: 'ارتش رژیم اشغالگر',
          verified: false,
          avatarDataUri: avatar,
        },
      ],
    },
    {
      name: 'tweet-medium-avatar',
      items: [
        {
          source: '𝕏 Israel Defense Forces',
          fa: 'رسانه‌های صهیونیستی: ارتش رژیم اشغالگر و سازمان امنیت داخلی آن، ویدیویی از برخی بازداشت‌شدگان غزه در دست حماس منتشر کردند.',
          faName: 'ارتش رژیم اشغالگر (اسرائیل)',
          verified: false,
          avatarDataUri: avatar,
        },
      ],
    },
    {
      name: 'tweet-two-mixed',
      items: [
        {
          source: '𝕏 Iranian',
          fa: 'وزارت خارجه ایران: نشست کمیسیون اروپا دربارهٔ پروندهٔ هسته‌ای روز آینده برگزار می‌شود و نمایندگان به تهران خواهند آمد.',
          faName: 'وزارت امور خارجه (ایران)',
          verified: false,
          avatarDataUri: avatar,
        },
        {
          source: '🅣 Donald Trump (تروث‌سوشال)',
          fa: 'صلح از طریق قدرت!',
          faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)',
          verified: false,
        },
      ],
    },
  ];

  for (const c of cases) {
    const card = await renderTweetCardPng({ date: DATE, items: c.items });
    if (!card) { console.error(`FAILED: ${c.name}`); continue; }
    const sharp = (await import('sharp')).default;
    // نسخهٔ نمایشی ~نصف عرض (شبیه پیش‌نمایش بله بدون باز کردن)
    const preview = await sharp(Buffer.from(card.png)).resize({ width: 540 }).png().toBuffer();
    const fs = await import('node:fs/promises');
    await fs.writeFile(`/home/z/my-project/download/${c.name}.png`, Buffer.from(card.png));
    await fs.writeFile(`/home/z/my-project/download/${c.name}-preview.png`, preview);
    console.log(`${c.name}: ${card.width}x${card.height} rendered`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
