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
 * مسیر رایگان (۱۴ دسامبر ۲۰۲۶ — «راه رایگان پیداکن»): مدل‌های تصویریِ رایگان همه یا
 * اعتبار می‌خواهند (۴۰۲) یا حروف فارسی را می‌شکنند. پس لایهٔ آخر زنجیره کاملاً رایگان است:
 * مدل متنی رایجان OpenRouter → SVG تحریریه‌ای → رندر resvg با فونت وزیرمتن → PNG.
 * بدون هیچ شارژ/ثبت‌نام؛ متن فارسی تایپوگرافی واقعی می‌گیرد نه نقاشیِ دیفیوژن.
 *
 * مدل‌ها به ترتیب: Nano Banana (gemini-2.5-flash-image) → Nano Banana Pro
 * (gemini-3-pro-image-preview) → نسخهٔ پیش‌نمایش ۲.۰. اگر کلیدی/مدلی سهمیه یا ۴۰۴ داد،
 * بعدی امتحان می‌شود. هیچ کلیدی لاگ نمی‌شود.
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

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
  timeoutMs = 30_000,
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
  // ── مسیر رایگان (۱۴ دسامبر): مدل متنی رایجان → SVG → رندر برداری resvg ──
  // بدون نیاز به اعتبار/شارژ (۴۰۲ تصویرسازها را بسته)؛ حروف فارسی با فونت وزیرمتن
  // تایپوگرافی واقعی می‌گیرند — مدل‌های دیفیوژن رایگان حروف فارسی را می‌شکنند.
  // ۶۰s برای هر مدل و حداکثر ۳ مدل — سقفِ بدترین حالت ~۳ دقیقه در چرخهٔ ~۱۰دقیقه‌ای.
  // شکست این لایه هم صادقانه null می‌دهد — متن تحلیل هرگز نمی‌افتد.
  if (openRouterKey && openRouterKey.trim()) {
    const svgImg = await generateSvgInfographic(prompt, openRouterKey, [], 60_000, 3);
    if (svgImg) return svgImg;
  }
  return null;
}

/** استخراج inlineData از پاسخ Gemini — هیچ متنی لاگ نمی‌شود. */
// ─────────────────────────────────────────────────────────────────────────────
// ── مسیر رایگان (۱۴ دسامبر): مدل متنی رایگان → SVG → رندر resvg → PNG ──
// ─────────────────────────────────────────────────────────────────────────────

/** مدل‌های متنی رایجان OpenRouter برای ساخت SVG — ترتیبِ تلاش؛ مدل نامعتبر/بدپاسخ رد می‌شود.
 *  نخستین = همان پیش‌فرض زنجیرهٔ متن ربات (اثبات‌شده در همین ریپو)؛ بقیه پشتیبان‌اند.
 *  تازه‌سازی ۱۴ دسامبر (بعدظهر): فهرست رایگان‌های OpenRouter با /api/v1/models زنده بررسی شد —
 *  شش پشتیبانِ قبلی (glm-4.5-air، deepseek-v3، qwen3، llama-3.3، mistral، gemma-3) حذف شده بودند
 *  و فقط ۱۱ مدل رایگان مانده بود؛ نردبان با همین‌ها بازسازی شد تا ۴۰۴های بی‌فایده نماند.
 *  زنجیرهٔ generateAiInfographic فقط ۳تای نخست را می‌کوشد (سقف ~۳ دقیقه).
 *  (۱۴ دسامبر شب) با نام صریح FREE_TEXT_MODEL_LADDER صادر شد — داوری هوشمند اهمیت
 *  (bot/importance-jury.ts — گیت ۹ «حذف اخبار بی‌اهمیت») همین نردبان را می‌کوشد؛
 *  یک منبعِ واحدِ مدل‌های متنی رایگان می‌ماند. */
export const FREE_TEXT_MODEL_LADDER = [
  'nvidia/nemotron-3-ultra-550b-a55b:free', // ۱M — اثبات‌شده در همین ریپو
  'nvidia/nemotron-3.5-lightning:free', // ۱M
  'nvidia/nemotron-3.5-super-vl:free', // ۱M
  'meta/muse-ember-1.1:free', // ۱M
  'google/gemma-4-31b-it:free', // ۲۶۲k
  'google/gemma-4-26b-a4b-it:free', // ۲۶۲k
  'recursive/flint-v1.1:free', // ۲۶۲k
];
const SVG_FREE_TEXT_MODELS = FREE_TEXT_MODEL_LADDER;

/** فایل‌های فونت رندر SVG — وزیرمتن از node_modules (نصب‌شده در CI و لوکال) + نازنین کارت‌ها. */
const SVG_FONT_CANDIDATES = [
  'node_modules/vazirmatn/fonts/ttf/Vazirmatn-Regular.ttf',
  'node_modules/vazirmatn/fonts/ttf/Vazirmatn-Medium.ttf',
  'node_modules/vazirmatn/fonts/ttf/Vazirmatn-SemiBold.ttf',
  'node_modules/vazirmatn/fonts/ttf/Vazirmatn-Bold.ttf',
  'bot/assets/fonts/BNazanin.ttf',
];

function svgFontFiles(): string[] {
  const root = resolve(import.meta.dir, '..');
  return SVG_FONT_CANDIDATES.map((p) => resolve(root, p)).filter((p) => existsSync(p));
}

/** پرامپت فنی مسیر SVG — قواعد نویسه‌نگاری SVG را به پرامپت تحریریه‌ای می‌چسباند. خالص. */
export function buildSvgInfographicPrompt(basePrompt: string): string {
  return `تو یک موتور تولید اینفوگرافیک برداری هستی — از محتوای زیر یک اینفوگرافیک فارسی می‌سازی و خروجی‌ات فقط یک سند SVG است.

قواعد فنی SVG (الزامی):
- ریشه: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350">
- فونت فقط font-family="Vazirmatn" (وزن‌های ۴۰۰/۵۰۰/۶۰۰/۷۰۰/۹۰۰ موجودند).
- هر خط متن یک <text> جدا با x و y صریح؛ خطوط بلند را خودت به چند <text> بشکن (بسته‌بندی خودکار وجود ندارد).
- متن راست‌به‌چپ: direction="rtl" و text-anchor="end" و x نزدیک لبهٔ راست (مثلاً ۱۰۲۰)؛ وسط‌چین: text-anchor="middle" و x="۵۴۰".
- فقط اشکال برداری: rect، circle، line، path؛ ممنوع: <image>، <foreignObject>، <script>، فیلتر سنگین.
- پس‌زمینهٔ روشن (کرم/سفید)، پالت سرمه‌ای تیره/کرم/طلایی، طرح تخت تحریریه‌ای.
- هیچ متن لاتین/انگلیسی ننویس؛ اعداد فارسی.
- خروجی: فقط کد SVG خام — بدون "\`\`\`"، بدون توضیح، بدون هیچ متن دیگری.

محتوای اینفوگرافیک (قواعد محتوایی همان زیر):
${basePrompt}`;
}

/** استخراج سند SVG از پاسخ مدل — فی/پیش‌درگ/بلوک استدلال برداشته می‌شود؛ نامعتبر → null. خالص. */
export function extractSvg(raw: string): string | null {
  let t = (raw || '').replace(/\r/g, '').trim();
  t = t.replace(/<think>[\s\S]*?<\/think>/gi, '').trim(); // مدل‌های استدلالی
  const fence = t.match(/```(?:svg|xml|html)?\s*([\s\S]*?)```/i);
  if (fence && fence[1] && fence[1].includes('<svg')) t = fence[1].trim();
  const i = t.indexOf('<svg');
  const j = t.lastIndexOf('</svg>');
  if (i < 0 || j <= i) return null;
  const svg = t.slice(i, j + '</svg>'.length).trim();
  if (svg.length < 500 || svg.length > 300_000) return null;
  if (!/viewBox\s*=/.test(svg)) return null;
  if ((svg.match(/<text[\s>]/g) || []).length < 3) return null; // بدون متن، اینفوگرافیک نیست
  return svg;
}

/** پاک‌سازی SVG مدل — بدون اسکریپت/تصویر بیرونی/رویداد؛ رندر کاملاً محلی می‌ماند. خالص. */
export function sanitizeSvg(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, '')
    .replace(/<image\b[^>]*(?:\/>|<\/image\s*>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*"(?:https?:|javascript:)[^"]*"/gi, 'href="#"')
    .replace(/(?:xlink:)?href\s*=\s*'(?:https?:|javascript:)[^']*'/gi, "href='#'")
    .trim();
}

export interface RenderedSvg {
  png: Buffer;
  width: number;
  height: number;
}

/** رندر SVG → PNG با resvg و فونت وزیرمتن — نسبت ۴:۵ عمودی الزامی؛ شکست → null. */
export async function renderSvgToPng(svg: string): Promise<RenderedSvg | null> {
  try {
    if (!svg || !svg.startsWith('<svg')) return null;
    // نسبت عمودی ۴:۵ (۱٫۰ تا ۱٫۸) — بیرونش یعنی طرح نامتعارف؛ چرخهٔ بعد دوباره می‌سازد
    const vb = svg.match(/viewBox\s*=\s*"[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)"/i);
    if (vb) {
      const ratio = Number(vb[2]) / Number(vb[1]);
      if (!Number.isFinite(ratio) || ratio < 1.0 || ratio > 1.8) return null;
    }
    const { Resvg } = await import('@resvg/resvg-js');
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: 1080 },
      background: 'rgba(255,255,255,1)',
      font: { fontFiles: svgFontFiles(), loadSystemFonts: false, defaultFontFamily: 'Vazirmatn' },
    });
    const rendered = resvg.render();
    const png = Buffer.from(rendered.asPng());
    const { width, height } = rendered;
    if (!width || !height || png.length < 15_000) return null; // بوم خالی/شکست رندر
    if (width + height > 9800) return null; // سقف امن بله
    return { png, width, height };
  } catch (err) {
    console.warn(`⚠️ رندر SVG: ${(err as Error)?.message || err}`);
    return null;
  }
}

/** ساخت اینفوگرافیک رایگان — مدل متنی رایجان OpenRouter → SVG → رندر؛ شکست → null.
 *  maxModels سقفِ نردبان مدل‌ها برای صرفه‌جویی زمان چرخه است. */
export async function generateSvgInfographic(
  prompt: string,
  openRouterKey: string,
  extraModels: string[] = [],
  timeoutMs = 100_000,
  maxModels = 99,
): Promise<AiInfographicImage | null> {
  const key = (openRouterKey || '').trim();
  if (!key) return null;
  const svgPrompt = buildSvgInfographicPrompt(prompt.slice(0, 3200));
  const models = [...new Set([...extraModels.filter(Boolean), ...SVG_FREE_TEXT_MODELS])].slice(0, Math.max(1, maxModels));
  for (const model of models) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://github.com/hoiokhoo/raadban',
          'X-Title': 'Raadban Infographic',
        },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: svgPrompt }] }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.warn(`⚠️ SVG ${model}: HTTP ${res.status} ${errText.slice(0, 140)}`);
        continue;
      }
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content || '';
      const svg = extractSvg(content);
      if (!svg) {
        console.warn(`⚠️ SVG ${model}: پاسخ بدون SVG معتبر (${content.length} نویسه)`);
        continue;
      }
      const img = await renderSvgToPng(sanitizeSvg(svg));
      if (img) {
        console.log(`🖼 اینفوگرافیک برداری ${model} → PNG ${img.width}×${img.height} (${img.png.length} بایت)`);
        return { png: img.png, mime: 'image/png', model: `openrouter-svg:${model}` };
      }
      console.warn(`⚠️ SVG ${model}: رندر ناموفق`);
    } catch (err) {
      console.warn(`⚠️ SVG ${model}: ${(err as Error)?.message || err}`);
    }
  }
  return null;
}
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
