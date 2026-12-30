/** وضعیت سلامت سرویس مدل + صف‌های در انتظار — شفافیت کامل برای UI */
import { db } from '@/lib/db';
import { ok, err500 } from '@/lib/api-utils';
import { aiHealth } from '@/lib/ai/client';

export async function GET() {
  try {
    const h = aiHealth();
    const translationQueue = await db.post.count({ where: { language: { not: 'fa' }, translationFa: null, processingStatus: 'پردازش‌شده' } });
    const claimsQueued = await db.post.count({
      where: { processingSteps: { contains: '"queued":true' } },
    });
    return ok({
      ai: h,
      queues: { translation: translationQueue, claimsBackfill: claimsQueued },
    });
  } catch (e) { return err500(e, 'وضعیت سلامت'); }
}
