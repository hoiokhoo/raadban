/**
 * 🖼 اینفوگرافیک مولدِ هوش مصنوعی — خواستهٔ ۱۳ دسامبر ۲۰۲۶:
 * «نمی‌خواهم قالب یکسان با عکس‌های یکسان؛ می‌خواهم متن تحلیل به یک هوش مصنوعی
 *  ساخت عکس ارسال شود و همان با پرامپت، متن را به اینفوگرافیک تبدیل کند و در بله منتشر شود.»
 *
 * مسیر: متن تحلیل → پرامپت طراحی تحریریه‌ای (فارسی/RTL، ۴:۵، بدون متن انگلیسی/لوگو) →
 * مدل تصویرساز Gemini (کلیدهای همان زنجیرهٔ تحلیل) → PNG/JPEG → sendBalePhotoBytes.
 * اینفوگرافیک برداری/نموداری خودِ برنامه (داده/نمودار/کاشی) دیگر در مسیر انتشار نیست —
 * فقط متن تحلیل و تصویر مولد. شکست تصویر هرگز متن تحلیل را نمی‌اندازد.
 *
 * مدل‌ها به ترتیب: Nano Banana (gemini-2.5-flash-image) → Nano Banana Pro
 * (gemini-3-pro-image-preview) → نسخهٔ پیش‌نمایش ۲.۰. اگر کلیدی/مدلی سهمیه یا ۴۰۴ داد،
 * بعدی امتحان می‌شود. هیچ کلیدی لاگ نمی‌شود.
 */

export interface AiInfographicImage {
  png: Buffer;
  mime: string;
  model: string;
}

/** متن تحلیلی HTML/ایموجی‌دار → متن سادهٔ فارسی برای پرامپت. خالص. */
export function plainAnalysisText(html: string): string {
  let t = (html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // ایموجی/نمادهای تصویری — تصویرساز آن‌ها را بد رندر می‌کند؛ متن فارسی می‌ماند
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return t;
}

/** پرامپت طراحی — متن تحلیل را به یک اینفوگرافیک عمودی ۴:۵ فارسی تبدیل می‌کند. خالص. */
export function buildInfographicPrompt(title: string, analysisText: string, cycleLabel?: string): string {
  const text = plainAnalysisText(analysisText).slice(0, 2600);
  return `تو یک طراح ارشد اینفوگرافیک خبری فارسی هستی. از متن تحلیل زیر یک اینفوگرافیک عمودی (نسبت ۴:۵) بساز.

قواعد:
- تمام متن‌ها فارسی، راست‌به‌چپ، خوانا و دقیق؛ هیچ متن انگلیسی، لوگو، آب‌شار یا امضا اضافه نکن.
- ساختار: عنوان اصلی، ۳ نکتهٔ کلیدی، ۳ تا ۴ پنل موضوعی با تیتر و ۲–۳ خط متن، و یک نوار «چشم‌انداز».
- پالت: سرمه‌ای تیره، کرم، طلایی؛ تصویرسازی تخت تحریریه‌ای؛ بدون عکس افراد واقعی.
- هیچ عدد/ادعای جدیدی اضافه نکن؛ فقط از متن زیر استفاده کن و همان واژه‌ها را بنویس.
- عنوان: «${title}»${cycleLabel ? ` — ${cycleLabel}` : ''}
- متن تحلیل:
${text}`;
}

/** ساخت تصویر اینفوگرافیک — کلیدها/مدل‌ها به‌ترتیب؛ شکست → null. */
export async function generateAiInfographic(
  prompt: string,
  keys: string[],
  openRouterKey = '',
  timeoutMs = 95_000,
): Promise<AiInfographicImage | null> {
  const models = ['gemini-2.5-flash-image', 'gemini-3-pro-image-preview', 'gemini-2.0-flash-preview-image-generation'];
  const cleanKeys = (keys || []).filter((k) => k && k.trim());
  for (const model of models) {
    for (const key of cleanKeys) {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: { aspectRatio: '4:5' },
        },
      };
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim() },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          console.warn(`⚠️ تصویرساز ${model}: HTTP ${res.status} ${errText.slice(0, 160)}`);
          // ۴۰۰ احتمالاً از imageConfig است — بدون آن یک بار دیگر
          if (res.status === 400) {
            const retry = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim() },
              body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }),
              signal: AbortSignal.timeout(timeoutMs),
            }).catch(() => null);
            if (retry && retry.ok) {
              const img = await extractImage(retry);
              if (img) return { ...img, model };
            }
          }
          continue;
        }
        const img = await extractImage(res);
        if (img) return { ...img, model };
      } catch (err) {
        console.warn(`⚠️ تصویرساز ${model}: ${(err as Error)?.message || err}`);
      }
    }
  }
  // ── پشتیبان OpenRouter Image API (همان کلید متن؛ مدل‌های تصویرساز ارزان) ──
  if (openRouterKey && openRouterKey.trim()) {
    const orModels = [
      // مدل‌های رایگان OpenRouter — بدون شارژ؛ اگر کلید اعتبار ندارد این‌ها اول امتحان می‌شوند
      'google/gemini-2.5-flash-image:free',
      'google/gemini-3.1-flash-lite-image:free',
      'google/gemini-3.1-flash-image:free',
      'bytedance-seed/seedream-5.0-flash:free',
      'black-forest-labs/flux.2-klein-4b:free',
      'openai/gpt-image-2:free',
      'google/gemini-3.1-flash-lite-image', // Nano Banana 2 Lite — ارزان
      'google/gemini-3.1-flash-image', // Nano Banana 2
      'google/gemini-3-pro-image', // Nano Banana Pro — بهترین متن
      'google/gemini-2.5-flash-image', // Nano Banana
      'bytedance-seed/seedream-5.0-flash',
      'black-forest-labs/flux-3-klein',
      'openai/gpt-image-2.5-flare',
    ];
    for (const model of orModels) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/images', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openRouterKey.trim()}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://github.com/hoiokhoo/raadban',
            'X-Title': 'Raadban Infographic',
          },
          body: JSON.stringify({
            model,
            prompt,
            n: 1,
            response_format: 'b64_json',
            image_config: { aspect_ratio: '4:5', output_format: 'png' },
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          console.warn(`⚠️ OpenRouter ${model}: HTTP ${res.status} ${errText.slice(0, 160)}`);
          continue;
        }
        const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string; media_type?: string }> };
        const d = json.data?.[0];
        if (d?.b64_json) {
          const png = Buffer.from(d.b64_json, 'base64');
          if (png.length > 10_000) return { png, mime: d.media_type || 'image/png', model: `openrouter:${model}` };
        }
        if (d?.url) {
          const ir = await fetch(d.url, { signal: AbortSignal.timeout(timeoutMs) }).catch(() => null);
          if (ir?.ok) {
            const png = Buffer.from(await ir.arrayBuffer());
            if (png.length > 10_000) return { png, mime: d.media_type || 'image/png', model: `openrouter:${model}` };
          }
        }
      } catch (err) {
        console.warn(`⚠️ OpenRouter ${model}: ${(err as Error)?.message || err}`);
      }
    }
  }
  // ── آخرین پشتیبان: Pollinations (بدون کلید) — تصویرساز عمومی؛ متن فارسی ممکن است بی‌دقت باشد ──
  try {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 1800))}?width=1024&height=1280&model=flux&nologo=true&seed=${Date.now() % 100000}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) {
      const png = Buffer.from(await res.arrayBuffer());
      if (png.length > 20_000) return { png, mime: 'image/jpeg', model: 'pollinations:flux' };
    } else {
      console.warn(`⚠️ Pollinations: HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn(`⚠️ Pollinations: ${(err as Error)?.message || err}`);
  }
  return null;
}

/** استخراج inlineData از پاسخ Gemini — هیچ متنی لاگ نمی‌شود. */
type GeminiPart = { inlineData?: { mimeType?: string; data?: string }; text?: string };
type GeminiResponse = { candidates?: Array<{ content?: { parts?: GeminiPart[] }; finishReason?: string }> };
async function extractImage(res: Response): Promise<{ png: Buffer; mime: string } | null> {
  try {
    const json = (await res.json()) as GeminiResponse;
    const parts = json.candidates?.[0]?.content?.parts || [];
    for (const p of parts) {
      if (p.inlineData?.data) {
        const png = Buffer.from(p.inlineData.data, 'base64');
        if (png.length > 10_000) return { png, mime: p.inlineData.mimeType || 'image/png' };
      }
    }
    return null;
  } catch {
    return null;
  }
}
