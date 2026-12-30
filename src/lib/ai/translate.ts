/**
 * ترجمه و خلاصه‌سازی فارسی روان — درخواست جلسه ۶
 * همه مطالب غیرفارسی: ترجمه فارسی روان + خلاصه + نتیجه‌گیری
 * مطالب فارسی: فقط خلاصه + نتیجه‌گیری
 * اصول:
 *  - خروجی JSON ساختاریافته با اعتبارسنجی (extractJson)
 *  - برچسب صادقانه «ترجمه/خلاصه ماشینی» در UI
 *  - ثبت مصرف AiUsage (purpose: ترجمه_و_خلاصه) + سقف هزینه خودکار
 *  - متن اصلی همیشه حفظ و در UI قابل مشاهده است
 */
import { db } from '@/lib/db';
import { aiCall, extractJson } from './client';
import { SYSTEM_TIMEZONE, isoDateInTz } from '../persian';

export interface TranslationResult {
  translation: string | null; // فقط برای غیرفارسی
  summary: string;
  conclusion: string;
}

export const TRANSLATE_PROMPT_VERSION = 'v1.0';

interface TranslateParsed {
  translation?: unknown;
  summary?: unknown;
  conclusion?: unknown;
}

function validateTranslate(x: unknown): TranslateParsed | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as TranslateParsed;
  const s = typeof o.summary === 'string' ? o.summary.trim() : '';
  const c = typeof o.conclusion === 'string' ? o.conclusion.trim() : '';
  if (!s || !c) return null;
  return o;
}

/** ترجمه + خلاصه + نتیجه‌گیری یک مطلب */
export async function translateAndSummarize(content: string, language: string): Promise<TranslationResult | null> {
  const isFa = language === 'fa';
  const task = isFa
    ? 'این متن فارسی را خلاصه و نتیجه‌گیری کن. فیلد translation را خالی بگذار (متن از قبل فارسی است).'
    : 'این متن را به فارسی روان و رسا ترجمه کن، سپس خلاصه و نتیجه‌گیری بده. نام خاص، اعداد و تاریخ‌ها را دقیق حفظ کن.';
  const sys = [
    'تو مترجم و خلاصه‌ساز حرفه‌ای خبری هستی. خروجی فقط JSON با ساختار زیر:',
    '{"translation":"ترجمه فارسی روان (برای متن فارسی: رشته خالی)","summary":"خلاصه ۲ تا ۴ جمله‌ای فارسی روان","conclusion":"نتیجه‌گیری ۱ تا ۲ جمله‌ای: این مطلب چه می‌گوید و چرا مهم است"}',
    'قواعد: فقط از محتوای متن استفاده کن؛ چیزی از خودت نیفزا؛ ادعاهای متن را به‌عنوان ادعا بازتاب بده نه واقعیت قطعی؛ زبان فارسی روان و بی‌واسطه؛ هیچ توضیح اضافه‌ای خارج از JSON ننویس.',
  ].join('\n');
  const res = await aiCall({
    purpose: 'ترجمه_و_خلاصه',
    systemPrompt: sys,
    userContent: `زبان تشخیص‌داده‌شده: ${language}\n\n${task}\n\nمتن:\n"""${content.slice(0, 6000)}"""`,
    maxChars: 7000,
    temperature: 0.2,
  });
  if (!res.ok || !res.content) return null;
  const parsed = extractJson<TranslateParsed>(res.content, validateTranslate);
  if (!parsed) return null;
  const translation = typeof parsed.translation === 'string' ? parsed.translation.trim() : '';
  return {
    translation: !isFa && translation ? translation : null,
    summary: String(parsed.summary).trim(),
    conclusion: String(parsed.conclusion).trim(),
  };
}

/** ترجمه دسته‌ای مطالب در انتظار (سقف کنترل‌شده برای هر تیک) */
export async function translatePendingPosts(limit = 3): Promise<{ done: number; failed: number }> {
  // اولویت: غیرفارسی‌های بدون ترجمه؛ سپس فارسی‌های بدون خلاصه
  const foreign = await db.post.findMany({
    where: { language: { not: 'fa' }, translationFa: null, processingStatus: { not: 'خطا' } },
    orderBy: { publishedAt: 'desc' },
    take: limit,
    select: { id: true, content: true, language: true, processingStatus: true },
  });
  const faNeeded = await db.post.findMany({
    where: { language: 'fa', summaryFa: null, processingStatus: 'پردازش‌شده' },
    orderBy: { publishedAt: 'desc' },
    take: Math.max(0, limit - foreign.length),
    select: { id: true, content: true, language: true, processingStatus: true },
  });
  const batch = [...foreign, ...faNeeded];
  let done = 0, failed = 0;
  for (const p of batch) {
    const r = await translateAndSummarize(p.content, p.language);
    if (!r) { failed++; continue; }
    await db.post.update({
      where: { id: p.id },
      data: {
        translationFa: r.translation,
        summaryFa: r.summary,
        conclusionFa: r.conclusion,
        aiTranslateModel: 'glm-4.5-air',
        aiTranslateAt: new Date(),
      },
    });
    done++;
  }
  return { done, failed };
}
