/**
 * بازیابی کامل پس از ریست سندباکس — اجرا: bun scripts/restore-after-reset.ts
 *
 * ریست سندباکس دیتابیس را خالی می‌کند؛ این اسکریپت وضعیت نهایی تأییدشدهٔ سامانه را
 * (دسته‌های کمیتهٔ کارشناسی + پرامپت‌ها + کاتالوگ منابع rss/تلگرام + منابع واقعی
 * ایرانی + توییتر/وب/تروث‌سوشال + پیوندهای دسته) به‌صورت idempotent برمی‌گرداند.
 * منطق واحد در src/lib/restore.ts است — همان منطق پس از ریست بعدی توسط
 * بوت‌استرپ سرور هم خودکار اجرا می‌شود؛ این اسکریپت برای بازیابی دستی همین حالاست.
 */
import { PrismaClient } from '@prisma/client';
import { ensureAnalysisFoundation } from '../src/lib/restore';

const db = new PrismaClient();

const summary = await ensureAnalysisFoundation(db, { force: true }).catch((e: unknown) => {
  console.error('خطای بازیابی:', e);
  process.exit(1);
});

const byPlatform = await db.source.groupBy({ by: ['platform'], _count: true, where: { isActive: true } });
console.log('——— بازیابی کامل شد ———');
console.log(`دسته‌ها: ${summary.categories} | نسخه‌های پرامپت: ${summary.promptVersions} | منابع: ${summary.sources} | پیوندها: ${summary.links}`);
console.log('منابع فعال بر اساس پلتفرم:', byPlatform.map((p) => `${p.platform}=${p._count}`).join('، '));
if (summary.skippedRetired.length) {
  console.log(`بازنشسته‌های عمدی (خارج از کاتالوگ مرجع): ${summary.skippedRetired.length}`);
}

await db.$disconnect();
