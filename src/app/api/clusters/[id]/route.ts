/** خط زمانی انتشار یک خوشه — گره‌ها و یال‌های «نقل از» (مأموریت ۴) */
import { ok, fail, err500 } from '@/lib/api-utils';
import { NextRequest } from 'next/server';
import { eventTimeline } from '@/lib/pipeline/clustering';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const t = await eventTimeline(id);
    if (!t) return fail('خوشه یافت نشد', 404);
    return ok(t);
  } catch (e) { return err500(e, 'خط زمانی خوشه'); }
}
