/**
 * ثبت منبع بایگانی عمومی تروث سوشال (trumpstruth.org/feed) — مسیر جایگزین مجاز.
 * واقعیت: API رسمی تروث‌سوشال از IP دیتاسنتر با Cloudflare 403 مسدود است؛
 * بایگانی عمومی پست‌های ترامپ خوراک RSS پایدار دارد و همین مسیر ورودی واقعی می‌دهد.
 * اجرا: bun scripts/add-truthsocial-archive.ts
 */
import { PrismaClient } from '@prisma/client';

export const TRUTHSOCIAL_IDENT = 'https://www.trumpstruth.org/feed';

/** ثبت/فعال‌سازی idempotent منبع بایگانی تروث سوشال — بدون اثر جانبی روی سایر منابع */
export async function ensureTruthsocialArchive(db: PrismaClient): Promise<string> {
  const existing = await db.source.findUnique({
    where: { platform_identifier: { platform: 'rss', identifier: TRUTHSOCIAL_IDENT } },
  }).catch(() => null);

  if (existing) {
    if (!existing.isActive) {
      await db.source.update({ where: { id: existing.id }, data: { isActive: true, status: 'فعال' } });
      return `فعال شد: ${existing.name}`;
    }
    return `از قبل ثبت و فعال است: ${existing.name}`;
  }

  const src = await db.source.create({
    data: {
      name: 'تروث سوشال — دونالد ترامپ (بایگانی عمومی)',
      platform: 'rss',
      identifier: TRUTHSOCIAL_IDENT,
      url: 'https://www.trumpstruth.org',
      isActive: true,
      status: 'فعال',
      statusDetail: 'بایگانی عمومی پست‌های تروث سوشال ترامپ؛ مسیر جایگزین مجاز چون API رسمی از IP دیتاسنتر با Cloudflare 403 مسدود است',
      priority: 'بالا',
      language: 'en',
      region: 'آمریکا',
      topic: 'سیاست خارجی آمریکا',
      entityType: 'شخصیت',
      politicalOrientation: null,
      trustNote: 'بایگانی مستقل که پست‌های عمومی حساب رسمی @realDonaldTrump را بازنشر می‌کند؛ پیوند اصل هر پست (truth:originalUrl) حفظ می‌شود',
      notes: 'ثبت‌شده در ۲ نوامبر ۲۰۲۶ بنا بر خواستهٔ کاربر برای ورودی تروث سوشال',
      fetchIntervalMin: 60,
      maxItemsPerFetch: 30,
      fetchMethod: 'عمومی',
      limitsNote: 'فقط حساب ترامپ در این بایگانی موجود است؛ سایر حساب‌های تروث‌سوشال از IP دیتاسنتر در دسترس نیستند (403)',
    },
  });
  return `ساخته شد: ${src.name}`;
}

// فقط وقتی مستقیم اجرا شود — ایمپورت از ماژول‌های دیگر عاری از اثر است
if (import.meta.main) {
  const db = new PrismaClient();
  console.log(await ensureTruthsocialArchive(db));
  await db.$disconnect();
}
