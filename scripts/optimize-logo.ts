// ساخت نسخه‌های سبکِ لوگو برای دانلود سریع و آپلود مستقیم در تلگرام
// خروجی: raadban-logo-1024.png (۱۰۲۴px)، raadban-logo-1024.jpg، raadban-logo-avatar-1024.png
import { writeFileSync } from 'node:fs';

const sharp = (await import('sharp')).default;
const D = '/home/z/my-project/download';

// مربعی اصلی — ۱۰۲۴px
const main = sharp(`${D}/raadban-logo.png`).resize(1024, 1024, { fit: 'cover' });
const mainPng = await main.clone().png({ compressionLevel: 9 }).toBuffer();
writeFileSync(`${D}/raadban-logo-1024.png`, mainPng);
const mainJpg = await sharp(`${D}/raadban-logo.png`).resize(1024, 1024, { fit: 'cover' })
  .flatten({ background: '#0a1128' }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
writeFileSync(`${D}/raadban-logo-1024.jpg`, mainJpg);

// آواتار — ۱۰۲۴px (گوشه‌های شفاف حفظ شود → فقط PNG)
const avatarPng = await sharp(`${D}/raadban-logo-avatar.png`).resize(1024, 1024, { fit: 'cover' })
  .png({ compressionLevel: 9 }).toBuffer();
writeFileSync(`${D}/raadban-logo-avatar-1024.png`, avatarPng);

for (const [name, buf] of [
  ['raadban-logo-1024.png', mainPng],
  ['raadban-logo-1024.jpg', mainJpg],
  ['raadban-logo-avatar-1024.png', avatarPng],
] as const) {
  console.log(`✓ ${name} — ${Math.round(buf.length / 1024)}KB`);
}
process.exit(0);
