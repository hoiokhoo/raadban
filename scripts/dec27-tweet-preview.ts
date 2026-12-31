/**
 * پیش‌نمایش کارت توییت بازطراحی ۲۷ دسامبر — متن درشت + آواتار سمت راست.
 * خروجی: scripts/preview/dec27-tweet-card.png + نسخهٔ با ترجمهٔ بلند.
 */
import * as fs from 'node:fs';
import { renderTweetCardPng } from '../bot/news-card';

const date = { weekdayFa: 'یکشنبه', shamsi: '۶ دی ۱۴۰۵', miladi: '2026-12-27' } as any;

async function main(): Promise<void> {
  const items = [
    {
      source: '𝕏 Donald Trump',
      faName: 'دونالد ترامپ — رئیس‌جمهور آمریکا',
      fa: 'ما با ایران و ونیزوئلا دربارهٔ مسیر دیپلماسی جدید گفت‌وگو می‌کنیم؛ هیچ گزینه‌ای از میز خارج نیست و تصمیم‌ها پس از گزارش مشاوران امنیتی گرفته می‌شود.',
      avatarDataUri: 'data:image/jpeg;base64,' + fs.readFileSync('/home/z/my-project/bot/assets/nature-bg.jpg').toString('base64'),
    },
    {
      source: '🅣 Donald Trump (تروث‌سوشال)',
      faName: 'دونالد ترامپ — رئیس‌جمهور آمریکا',
      fa: 'نیروی هوایی ما امروز بزرگ‌ترین مانور مشترک سال را با هم‌پیمانان منطقه‌ای آغاز کرد؛ پیام ما روشن است: هر خطای محاسبه‌شده پاسخ فوری و تعیین‌کننده می‌گیرد.',
      avatarDataUri: undefined,
    },
  ];
  const card = await renderTweetCardPng({ date, items: items as any });
  if (!card) { console.error('RENDER FAILED'); process.exit(1); }
  fs.mkdirSync('/home/z/my-project/scripts/preview', { recursive: true });
  fs.writeFileSync('/home/z/my-project/scripts/preview/dec27-tweet-card.png', card.png);
  console.log('OK', card.width, 'x', card.height, Math.round(card.png.length / 1024) + 'KB');
}

main().catch((e) => { console.error(e); process.exit(1); });
