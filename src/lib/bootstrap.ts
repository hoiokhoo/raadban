/**
 * خودترمیمی بانک اطلاعاتی پس از ریست سندباکس (خواستهٔ کاربر ۹ نوامبر ۲۰۲۶:
 * «بخش تحلیل اخبار کار نمی‌کند» — علت ریشه‌ای، خالی بودن بانک اطلاعاتی پس از ریست بود؛
 * ربات گیت‌هاب جدا از اپ کار می‌کرد و اپ هیچ داده‌ای برای تحلیل نداشت).
 *
 * این ماژول در راه‌اندازی سرور فراخوانی می‌شود: اگر بانک خالی باشد، دسته‌های موضوعی/ربات
 * و «پایهٔ کامل تحلیل» (دسته‌های کمیتهٔ کارشناسی + پرامپت‌ها + کاتالوگ منابع واقعی
 * rss/تلگرام/توییتر/وب + پیوندها — منطق واحد در src/lib/restore.ts) به‌صورت idempotent
 * وارد می‌شود تا خط تحلیل (دسته‌بندی/خوشه/ترجمه/ارجاع) بلافاصله چیزی برای تحلیل داشته باشد.
 * هیچ دادهٔ ساختگی اضافه نمی‌شود — فقط کاتالوگ واقعی منابع.
 */
import { db } from './db';
import { ensureAnalysisFoundation } from './restore';

const BOT_CATEGORIES: Array<{ slug: string; title: string; sortOrder: number }> = [
  { slug: 'politics', title: 'سیاسی', sortOrder: 1 },
  { slug: 'iran', title: 'ایران', sortOrder: 2 },
  { slug: 'sports', title: 'ورزشی', sortOrder: 3 },
  { slug: 'energy', title: 'انرژی', sortOrder: 4 },
  { slug: 'economy', title: 'اقتصاد', sortOrder: 5 },
  { slug: 'world', title: 'جهان', sortOrder: 6 },
  { slug: 'tech', title: 'فناوری', sortOrder: 7 },
  { slug: 'general', title: 'عمومی (مقصد پیش‌فرض)', sortOrder: 8 },
];

let done = false;

/** یک‌بار در عمر پروسه: اگر بانک خالی بود، کاتالوگ منابع/دسته‌ها را وارد کن */
export async function ensureDatabaseSeeded(): Promise<{ seeded: boolean; sources: number }> {
  if (done) return { seeded: false, sources: -1 };
  done = true;
  try {
    const sourceCount = await db.source.count();
    const catCount = await db.category.count();
    if (sourceCount > 0 && catCount > 0) return { seeded: false, sources: sourceCount };

    // دسته‌های ثابت سیستم (۱۲ موضوع تحلیل) — idempotent
    const TOPICS = [
      { slug: 'topic-politics', title: 'سیاسی' },
      { slug: 'topic-economy', title: 'اقتصادی' },
      { slug: 'topic-military-security', title: 'نظامی-امنیتی' },
      { slug: 'topic-international', title: 'بین‌الملل' },
      { slug: 'topic-social', title: 'اجتماعی' },
      { slug: 'topic-culture-arts', title: 'فرهنگی-هنری' },
      { slug: 'topic-sports', title: 'ورزشی' },
      { slug: 'topic-science-tech', title: 'علم و فناوری' },
      { slug: 'topic-health', title: 'سلامت و بهداشت' },
      { slug: 'topic-environment-energy', title: 'محیط‌زیست و انرژی' },
      { slug: 'topic-incidents', title: 'حوادث و ایمنی' },
      { slug: 'topic-other', title: 'سایر/نامشخص' },
    ];
    for (const t of TOPICS) {
      await db.category.upsert({
        where: { slug: t.slug },
        create: { slug: t.slug, name: t.title },
        update: {},
      }).catch(() => {});
    }
    // دسته‌های ربات (مدیریت توکن بخش‌ها)
    for (const c of BOT_CATEGORIES) {
      await db.botCategory.upsert({
        where: { slug: c.slug },
        create: c,
        update: { title: c.title, sortOrder: c.sortOrder },
      }).catch(() => {});
    }

    // پایهٔ کامل تحلیل: دسته‌های کمیتهٔ کارشناسی + پرامپت‌ها + منابع کاتالوگ/واقعی/جهانی + پیوندها
    // (منطق واحد در src/lib/restore.ts — همان که اسکریپت restore-after-reset هم از آن استفاده می‌کند)
    let restored = 0;
    if (sourceCount === 0) {
      const summary = await ensureAnalysisFoundation(db).catch((e: unknown) => {
        console.error('[bootstrap] خطای بازسازی پایهٔ تحلیل:', e instanceof Error ? e.message : e);
        return null;
      });
      if (summary) {
        restored = summary.sources;
        console.log(
          `[bootstrap] پایهٔ تحلیل بازسازی شد — دسته: ${summary.categories}، منبع: ${summary.sources}، پیوند: ${summary.links}` +
          (summary.skippedRetired.length ? ` (بازنشستهٔ عمدی: ${summary.skippedRetired.length})` : ''),
        );
      }
    }
    // رویدادهای مستند پیش رو (فقط دادهٔ واقعی با منبع) — اگر جدول خالی بود
    if ((await db.majorEvent.count()) === 0) {
      const { seedEvents } = await import('../../scripts/seed-events');
      const n = await seedEvents().catch(() => -1);
      if (n > 0) console.log(`[bootstrap] ${n} رویداد مستند پیش رو بازیابی شد`);
    }
    const finalCount = await db.source.count();
    if (restored > 0) {
      await db.jobRun.create({
        data: {
          jobType: 'bootstrap',
          status: 'موفق',
          finishedAt: new Date(),
          details: `خودترمیمی پس از بانک خالی: ${restored} منبع + دسته‌های موضوعی/کمیته/ربات + پرامپت‌ها و پیوندها (منطق restore.ts)`,
        },
      }).catch(() => {});
      console.log(`[bootstrap] بانک خالی بود — پایهٔ کامل تحلیل بازیابی شد (کل منابع: ${finalCount})`);
    }
    return { seeded: restored > 0, sources: finalCount };
  } catch (e) {
    console.error('[bootstrap] خطای خودترمیمی:', e instanceof Error ? e.message : e);
    return { seeded: false, sources: -1 };
  }
}
