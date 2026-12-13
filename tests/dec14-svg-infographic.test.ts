/**
 * خواستهٔ ۱۴ دسامبر ۲۰۲۶ — «راه رایگان پیداکن، هر جا هر سایتی لازمه ثبتنام کنم بگو».
 * مدل‌های تصویریِ رایگان یا اعتبار می‌خواهند (۴۰۲ OpenRouter) یا سهمیه‌شان تمام است
 * (۴۲۹ Gemini) یا حروف فارسی را می‌شکنند (دیفیوژن‌ها). مسیر رایگانِ پیاده‌شده:
 *
 *   مدل متنی رایجان OpenRouter (chat/completions — همان کلید موجود، بدون شارژ)
 *   → SVG تحریریه‌ای ۴:۵ فارسی → پاک‌سازی → رندر resvg با فونت وزیرمتن → PNG بله.
 *
 * بدون هیچ ثبت‌نام/شارژ جدید. این فایل آن را آزموده می‌کند:
 *  ۱) پرامپت SVG: قواعد فنی + محتوای تحلیل؛
 *  ۲) استخراج SVG از پاسخ مدل (فی/بلوک استدلال/بدون SVG)؛
 *  ۳) پاک‌سازی (بدون اسکریپت/تصویر بیرونی/رویداد)؛
 *  ۴) رندر واقعی resvg زیر bun — متن فارسی واقعاً رسم می‌شود (آزمون پیکسلی)؛
 *  ۵) زنجیرهٔ کامل generateAiInfographic: شکست ۴۰۲/۴۲۹ تصویرسازها → پشتیبان SVG رایگان؛
 *  ۶) وابستگی @resvg/resvg-js در package.json (برای bun install --frozen-lockfileِ CI).
 */
import { describe, test, expect, afterEach } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildInfographicPrompt,
  buildSvgInfographicPrompt,
  extractSvg,
  sanitizeSvg,
  renderSvgToPng,
  generateSvgInfographic,
  generateAiInfographic,
} from '../bot/ai-infographic';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** نمونهٔ SVG معتبر — ۴:۵، viewBox، سه متن فارسی RTL (زمینهٔ سفید برای آزمون پیکسلی قاطع). */
const sampleSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350">
  <rect width="1080" height="1350" fill="#ffffff"/>
  <text x="1020" y="180" font-family="Vazirmatn" font-size="72" font-weight="900" fill="#1b2559" text-anchor="end" direction="rtl">تحلیل جامع خبرهای ایران و جهان</text>
  <text x="540" y="400" font-family="Vazirmatn" font-size="44" fill="#222222" text-anchor="middle" direction="rtl">دلار ۹۲ هزار تومان و بورس ۲٫۱ درصد رشد کرد</text>
  <text x="540" y="700" font-family="Vazirmatn" font-size="38" fill="#444444" text-anchor="middle" direction="rtl">چشم‌انداز: روند بازار در هفتهٔ آیندهٔ ایران</text>
</svg>`;

// ---------- ۱ — پرامپت SVG ----------

describe('۱۴ دسامبر — پرامپت فنی SVG', () => {
  test('قواعد فنی (viewBox ۴:۵، وزیرمتن، rtl، خروجی خام) + محتوای تحلیل را می‌دهد', () => {
    const base = buildInfographicPrompt('تحلیل جامع صبحگاهی', 'متن نمونهٔ تحلیل برای اینفوگرافیک');
    const p = buildSvgInfographicPrompt(base);
    expect(p).toContain('viewBox="0 0 1080 1350"');
    expect(p).toContain('Vazirmatn');
    expect(p).toContain('direction="rtl"');
    expect(p).toContain('text-anchor');
    expect(p).toContain('فقط کد SVG خام');
    expect(p).toContain('<image>');
    expect(p).toContain('متن نمونهٔ تحلیل'); // محتوای تحلیل داخل پرامپت است
    expect(p).toContain('تحلیل جامع صبحگاهی');
  });
});

// ---------- ۲ — استخراج SVG ----------

describe('۱۴ دسامبر — استخراج SVG از پاسخ مدل', () => {
  test('پاسخ خام/فی/پیش‌درگ — SVG خالص بیرون می‌آید', () => {
    const svg = sampleSvg();
    expect(extractSvg(svg)).toBe(svg);
    expect(extractSvg('```svg\n' + svg + '\n```')).toBe(svg);
    expect(extractSvg('بسم‌الله — این نسخهٔ اینفوگرافیک است:\n' + svg + '\nپایان.')).toBe(svg);
  });

  test('بلوک استدلال مدل برداشته می‌شود', () => {
    const out = extractSvg('<think>بگذار طراحی کنم…</think>\n' + sampleSvg());
    expect(out).not.toBeNull();
    expect(out).not.toContain('think');
  });

  test('نامعتبر → null: بدون SVG، بدون متن، بدون viewBox، خیلی کوتاه', () => {
    expect(extractSvg('متنی بی‌ارتباط بدون هیچ سندی')).toBeNull();
    expect(extractSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350"></svg>')).toBeNull(); // بدون <text>
    expect(extractSvg('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><text x="1" y="1">الف</text><text x="1" y="2">ب</text><text x="1" y="3">ج</text></svg>')).toBeNull(); // بدون viewBox
    expect(extractSvg('<svg viewBox="0 0 100 100"><text>الف</text></svg>')).toBeNull(); // <۵۰۰ نویسه
  });
});

// ---------- ۳ — پاک‌سازی ----------

describe('۱۴ دسامبر — پاک‌سازی SVG', () => {
  test('اسکریپت/تصویر بیرونی/foreignObject/رویداد حذف؛ متن‌ها می‌مانند', () => {
    const dirty = sampleSvg()
      .replace('</svg>', '<script>alert(1)</script><image href="https://evil.example/x.png"/><foreignObject><div>HTML</div></foreignObject><rect onload="evil()" width="9" height="9"/></svg>');
    const clean = sanitizeSvg(dirty);
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('image');
    expect(clean).not.toContain('foreignObject');
    expect(clean).not.toContain('onload');
    expect(clean).toContain('تحلیل جامع خبرهای ایران');
    expect(clean.startsWith('<svg')).toBe(true);
    expect(clean.endsWith('</svg>')).toBe(true);
  });

  test('href بیرونی خنثی می‌شود', () => {
    const clean = sanitizeSvg('<svg viewBox="0 0 10 10"><a href="https://evil.example"></a></svg>');
    expect(clean).not.toContain('evil.example');
  });
});

// ---------- ۴ — رندر واقعی resvg زیر bun ----------

describe('۱۴ دسامبر — رندر resvg: متن فارسی واقعاً رسم می‌شود', () => {
  test('نمونهٔ SVG → PNG ۱۰۸۰×۱۳۵۰ با امضای PNG و گلیف‌های تیرهٔ فارسی', async () => {
    const img = await renderSvgToPng(sampleSvg());
    expect(img).not.toBeNull();
    expect(img!.width).toBe(1080);
    expect(img!.height).toBe(1350);
    expect(img!.png.length).toBeGreaterThan(15_000);
    expect(img!.png[0]).toBe(0x89);
    expect(img!.png.subarray(1, 4).toString('latin1')).toBe('PNG');
    // آزمون پیکسلی قاطع: شمار پیکسل‌های تیرهٔ گلیف‌ها — بوم خالیِ سفید = صفر؛ متن فارسی ≈ ۱٪+
    const sharp = (await import('sharp')).default;
    const { data, info } = await sharp(img!.png).greyscale().raw().toBuffer({ resolveWithObject: true });
    let dark = 0;
    for (const v of data) if (v < 200) dark++;
    expect(dark / (info.width * info.height)).toBeGreaterThan(0.005); // ≥۰٫۵٪ — جوهرِ واقعی گلیف‌ها
  });

  test('نسبت غیرعمودی و ورودی خالی → null', async () => {
    const wide = sampleSvg().replace('viewBox="0 0 1080 1350" width="1080" height="1350"', 'viewBox="0 0 1350 1080" width="1350" height="1080"');
    expect(await renderSvgToPng(wide)).toBeNull();
    expect(await renderSvgToPng('')).toBeNull();
    expect(await renderSvgToPng('not-an-svg')).toBeNull();
  });
});

// ---------- ۵ — زنجیرهٔ کامل: شکست تصویرسازها → پشتیبان SVG رایگان ----------

function jsonResponse(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('۱۴ دسامبر — زنجیرهٔ generateAiInfographic: پشتیبان SVG رایگان', () => {
  test('شکست ۴۰۲ تصویرسازها → SVG مدل متنی رایگان → PNG با مدل openrouter-svg', async () => {
    const calls: Array<{ url: string; body?: string }> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, body: init?.body ? String(init.body) : undefined });
      if (u.includes('generativelanguage.googleapis.com')) return jsonResponse({ error: { message: 'quota' } }, 429);
      if (u.includes('openrouter.ai/api/v1/images')) {
        return jsonResponse({ error: { message: 'Insufficient credits' } }, 402);
      }
      if (u.includes('openrouter.ai/api/v1/chat/completions')) {
        return jsonResponse({ choices: [{ message: { content: '```svg\n' + sampleSvg() + '\n```' } }] });
      }
      return jsonResponse({ error: { message: 'unexpected' } }, 500);
    }) as typeof fetch;

    const img = await generateAiInfographic('پرامپت آزمون', [], 'sk-or-v1-test');
    expect(img).not.toBeNull();
    expect(img!.model).toContain('openrouter-svg:');
    expect(img!.mime).toBe('image/png');
    expect(img!.png[0]).toBe(0x89);
    // درخواست تصویرسازها رخ داد و ۴۰۲ خورد؛ درخواست chat رایگان SVG ساخت
    const imageCalls = calls.filter((c) => c.url.includes('/api/v1/images'));
    const chatCalls = calls.filter((c) => c.url.includes('/api/v1/chat/completions'));
    expect(imageCalls.length).toBeGreaterThan(0);
    expect(chatCalls.length).toBeGreaterThan(0);
    // پرامپت ارسالی: قواعد SVG + متن تحلیل
    const sent = JSON.parse(chatCalls[0]!.body!);
    expect(sent.messages[0].content).toContain('viewBox="0 0 1080 1350"');
    expect(sent.messages[0].content).toContain('پرامپت آزمون');
    expect(String(sent.model)).toBeTruthy();
  });

  test('همهٔ مدل‌ها بدون SVG معتبر → null صادقانه (متن تحلیل تنها می‌رود)', async () => {
    globalThis.fetch = (async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes('openrouter.ai/api/v1/images')) return jsonResponse({ error: { message: 'Insufficient credits' } }, 402);
      if (u.includes('openrouter.ai/api/v1/chat/completions')) {
        return jsonResponse({ choices: [{ message: { content: 'متنی بی‌ارتباط بدون سند SVG' } }] });
      }
      return jsonResponse({ error: { message: 'unexpected' } }, 500);
    }) as typeof fetch;

    expect(await generateAiInfographic('پرامپت آزمون', [], 'sk-or-v1-test')).toBeNull();
    expect(await generateSvgInfographic('پرامپت آزمون', 'sk-or-v1-test', ['x/y:free', 'x/z:free'])).toBeNull();
    expect(await generateSvgInfographic('پرامپت', '')).toBeNull(); // بدون کلید
  });

  test('generateSvgInfographic — مدل اضافهٔ نخست را می‌کوشد و پرامپت SVG می‌فرستد', async () => {
    const seen: string[] = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/chat/completions')) {
        const body = JSON.parse(String(init?.body));
        seen.push(String(body.model));
        return jsonResponse({ choices: [{ message: { content: sampleSvg() } }] });
      }
      return jsonResponse({ error: { message: 'unexpected' } }, 500);
    }) as typeof fetch;

    const img = await generateSvgInfographic('پرامپت آزمون SVG', 'sk-or-v1-test', ['test/first:free']);
    expect(img).not.toBeNull();
    expect(img!.model).toBe('openrouter-svg:test/first:free');
    expect(seen).toEqual(['test/first:free']); // مدل اضافه نخست — بدون هدر رفتن به نردبان
  });
});

// ---------- ۶ — وابستگی‌ها و اتصال کد ----------

describe('۱۴ دسامبر — وابستگی resvg و اتصال بدون دست‌کاری در bot.ts', () => {
  const BOT_SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
  const PKG = JSON.parse(readFileSync(resolve(import.meta.dir, '../package.json'), 'utf8'));

  test('resvg و وزیرمتن در وابستگی‌ها هستند (CI: bun install --frozen-lockfile)', () => {
    expect(PKG.dependencies['@resvg/resvg-js']).toBeTruthy();
    expect(PKG.dependencies.vazirmatn).toBeTruthy();
  });

  test('فراخوانی‌های bot.ts دست‌نخورده‌اند — امضای سه‌آرگومانی همان است', () => {
    expect(BOT_SRC).toContain('const aiImg = await generateAiInfographic(prompt, CFG.geminiKeys, CFG.openrouterKey)');
  });
});
