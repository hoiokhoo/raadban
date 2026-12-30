/**
 * رویدادهای ویژه پیش‌رو — درخواست جلسه ۶
 * صفحه ویژه پوشش رویدادهای مهم سراسر جهان: انتخابات میان‌دوره‌ای آمریکا، COP31،
 * انتخابات فرانسه و... با اخبار مرتبط، وضعیت صادقانه نظرسنجی/نقشه آرا و تحلیل AI برچسب‌دار
 */
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { ok, err500, fail } from '@/lib/api-utils';
import { hijriDisplay, gregorianFaDisplay } from '@/lib/persian';
import { aiCall, extractJson } from '@/lib/ai/client';

interface ScenarioItem { title?: unknown; note?: unknown }

function parseScenarios(raw: string | null): Array<{ title: string; note: string }> {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((s) => {
        const o = s as ScenarioItem;
        return { title: typeof o.title === 'string' ? o.title : '', note: typeof o.note === 'string' ? o.note : '' };
      })
      .filter((s) => s.title);
  } catch {
    return [];
  }
}

function parseKeywords(raw: string): string[] {
  try {
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? arr.filter((k): k is string => typeof k === 'string' && k.length > 1) : [];
  } catch {
    return [];
  }
}

function tripleFor(date: Date | null) {
  if (!date) return null;
  return {
    jalali: new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', year: 'numeric', month: 'long', day: 'numeric' }).format(date),
    hijri: hijriDisplay(date),
    gregorian: gregorianFaDisplay(date),
  };
}
/** یافتن اخبار مرتبط از پایگاه داده بر اساس کلیدواژه‌های رویداد (بدون داده ساختگی) */
async function findRelatedPosts(keywords: string[], take = 10) {
  if (keywords.length === 0) return { posts: [], pollMentions: [] };
  const since = new Date(Date.now() - 45 * 24 * 3600 * 1000);
  const posts = await db.post.findMany({
    where: {
      fetchedAt: { gte: since },
      processingStatus: { not: 'خطا' },
      OR: keywords.map((k) => ({ content: { contains: k } })),
    },
    orderBy: { publishedAt: 'desc' },
    take,
    select: {
      id: true, content: true, url: true, publishedAt: true, language: true,
      translationFa: true, summaryFa: true, conclusionFa: true,
      source: { select: { name: true, platform: true, politicalOrientation: true } },
    },
  });
  const pollWords = ['نظرسنجی', 'نظرسنجي', 'poll', 'Poll', 'POLL', 'polling'];
  const pollMentions = posts.filter((p) => pollWords.some((w) => p.content.includes(w)));
  return { posts, pollMentions };
}

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (id) {
      const ev = await db.specialEvent.findUnique({ where: { id } });
      if (!ev) return fail('رویداد یافت نشد', 404);
      const { posts, pollMentions } = await findRelatedPosts(parseKeywords(ev.keywords));
      return ok({
        event: { ...ev, scenariosParsed: parseScenarios(ev.scenarios) },
        tripleDate: tripleFor(ev.eventDate),
        relatedPosts: posts,
        pollMentionCount: pollMentions.length,
        pollNote: pollMentions.length > 0
          ? `${pollMentions.length} مطلب مرتبط به نظرسنجی اشاره دارد — بدون افزودن عدد ساختگی`
          : 'تا این لحظه داده نظرسنجی معتبری از منابع دریافت‌شده ثبت نشده است — سامانه عدد ساختگی تولید نمی‌کند',
        mapNote: 'نقشه آرا به‌محض دسترسی به داده رسمی/معتبر فعال می‌شود — داده انتخاباتی ساختگی تولید نمی‌شود',
      });
    }
    const events = await db.specialEvent.findMany({
      orderBy: [{ isPinned: 'desc' }, { eventDate: 'asc' }, { createdAt: 'asc' }],
    });
    return ok({
      events: events.map((e) => ({
        ...e,
        scenariosParsed: parseScenarios(e.scenarios),
        tripleDate: tripleFor(e.eventDate),
      })),
    });
  } catch (e) { return err500(e, 'رویدادهای ویژه'); }
}

const generateSchema = z.object({ id: z.string().min(5) });

/** تولید/بازتولید تحلیل AI رویداد (چرا مهم است + سناریوها) — همیشه برچسب‌دار */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) return fail('شناسه رویداد لازم است', 422);
    const ev = await db.specialEvent.findUnique({ where: { id: parsed.data.id } });
    if (!ev) return fail('رویداد یافت نشد', 404);
    const sys = [
      'تو تحلیلگر مسائل سیاسی-بین‌المللی هستی. برای رویداد داده‌شده خروجی فقط JSON بده:',
      '{"whyItMatters":"۳ تا ۶ جمله: چرا این رویداد مهم است — اثر بر توازن قدرت، اقتصاد، ایران/منطقه در صورت ارتباط","scenarios":[{"title":"عنوان سناریو","note":"توضیح کوتاه و محتاطانه"}]}',
      'قواعد: ۳ تا ۴ سناریوی واقع‌بینانه و متوازن؛ لحن تحلیلی محتاطانه؛ اظهارنظر قطعی درباره نتیجه ممنوع؛ این تحلیل ماشینی است و در UI برچسب می‌خورد؛ از داده‌های تاریخی عمومی استفاده کن نه ادعای اطلاعات لحظه‌ای.',
    ].join('\n');
    const res = await aiCall({
      purpose: 'رویداد_ویژه',
      systemPrompt: sys,
      userContent: `رویداد: ${ev.title}\nقلمرو: ${ev.region}\nنوع: ${ev.kind}\nتاریخ: ${ev.eventDate?.toISOString()?.slice(0, 10) ?? ev.dateNote ?? 'نامعلوم'}\nتوضیح: ${ev.description}`,
      maxChars: 3000,
      temperature: 0.4,
    });
    if (!res.ok || !res.content) return fail(res.error || 'تولید تحلیل ناموفق بود', 502);
    const parsedAi = extractJson<{ whyItMatters?: unknown; scenarios?: unknown }>(res.content, (x) => {
      if (!x || typeof x !== 'object') return null;
      const o = x as { whyItMatters?: unknown; scenarios?: unknown };
      return typeof o.whyItMatters === 'string' && Array.isArray(o.scenarios) ? o : null;
    });
    if (!parsedAi) return fail('خروجی مدل قابل اعتبارسنجی نبود — ذخیره نشد (بدون داده ساختگی)', 502);
    const scenarios = (parsedAi.scenarios as ScenarioItem[])
      .map((s) => ({ title: typeof s.title === 'string' ? s.title : '', note: typeof s.note === 'string' ? s.note : '' }))
      .filter((s) => s.title)
      .slice(0, 5);
    await db.specialEvent.update({
      where: { id: ev.id },
      data: {
        whyItMatters: String(parsedAi.whyItMatters).trim(),
        scenarios: JSON.stringify(scenarios),
        aiModel: res.model,
        aiPromptVersion: res.promptVersion,
        generatedAt: new Date(),
      },
    });
    return ok({ generated: true, model: res.model });
  } catch (e) { return err500(e, 'تولید تحلیل رویداد'); }
}
