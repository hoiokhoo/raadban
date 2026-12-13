/** آزمون اینفوگرافیک SVG با مدل متنی رایگان OpenRouter — متن تحلیل → SVG → PNG. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { plainAnalysisText } from '../bot/ai-infographic';

mkdirSync('test-out', { recursive: true });
const key = process.env.OPENROUTER_API_KEY || '';
const sample = `🧭 تحلیل جامع عصرگاهی رصدبان — پنجشنبه ۲۰ آذر ۱۴۰۵
🗂 رویدادهای کلیدی:
۱. وزیر خارجهٔ ایران دربارهٔ مذاکرات هسته‌ای با نمایندگان اروپا در ژنو گفت به توافق نزدیک هستیم و تحریم‌ها باید برداشته شود.
۲. دلار در بازار آزاد تهران به ۹۲ هزار تومان رسید و بانک مرکزی اعلام کرد برای مدیریت بازار مداخله خواهد کرد.
۳. تیم ملی فوتبال ایران در بازی رفت جام جهانی با درخشش مهاجم خود به پیروزی رسید و هواداران در خیابان‌ها جشن گرفتند.
۴. زلزلهٔ ۵٫۱ ریشتری در استان کرمان احساس شد؛ تیم‌های امداد و نجات به منطقه اعزام شدند و تاکنون تلفات گزارش نشده است.
چشم‌انداز:
- ادامهٔ تنش هرمز و رصد تأمین امنیت تانکرهای عبوری.
- جزئیات مذاکرات هسته‌ای ژنو و واکنش واشنگتن.
- روند دلار پس از مداخلهٔ بانک مرکزی در جلسهٔ بعدی.`;
const text = plainAnalysisText(sample).slice(0, 1800);
const prompt = `تو یک طراح ارشد اینفوگرافیک خبری فارسی هستی. از متن تحلیل زیر یک اینفوگرافیک عمودی 1080×1350 به‌صورت «SVG کامل و معتبر» بساز. فقط SVG خروجی بده، بدون markdown و بدون توضیح.

قواعد:
- پس‌زمینه سرمه‌ای تیره، پنل‌های کرم/سفید، لهجهٔ طلایی؛ سبک تحریریه‌ای حرفه‌ای.
- تمام متن‌ها فارسی و راست‌به‌چپ؛ font-family="Vazirmatn"، text-anchor="end" و مختصات مناسب.
- ساختار: عنوان اصلی، ۳ نکتهٔ کلیدی، ۳ تا ۴ پنل موضوعی با تیتر و ۲–۳ خط متن، نوار «چشم‌انداز»، پانوشت.
- آیکون‌های سادهٔ برداری با path/circle/rect؛ هیچ تصویر خارجی، اسکریپت، foreignObject یا CSS خارجی.
- هیچ عدد/ادعای جدیدی اضافه نکن؛ متن دقیق از تحلیل.
- SVG را با <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"> شروع کن.

متن تحلیل:
${text}`;

const models = ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemini-2.5-flash:free', 'meta-llama/llama-3.3-70b-instruct:free'];
let content = '';
for (const model of models) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://github.com/hoiokhoo/raadban', 'X-Title': 'Raadban Infographic' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 8000, temperature: 0.3 }),
    signal: AbortSignal.timeout(120_000),
  }).catch(() => null);
  if (!res) continue;
  const t = await res.text();
  if (!res.ok) { console.log(model, 'HTTP', res.status, t.slice(0, 200)); continue; }
  const j: any = JSON.parse(t);
  content = j?.choices?.[0]?.message?.content || '';
  if (content) { console.log('OK', model, 'chars', content.length); break; }
}
writeFileSync('test-out/ai-svg-raw.txt', content);
console.log(content.slice(0, 500));
if (!content) { console.error('NULL'); process.exit(2); }
const m = content.match(/<svg[\s\S]*<\/svg>/i);
if (!m) { console.error('NO SVG'); process.exit(3); }
let svg = m[0];
if (!/xmlns=/.test(svg.slice(0, 300))) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
if (!/direction=/.test(svg.slice(0, 300))) svg = svg.replace('<svg', '<svg direction="rtl"');
writeFileSync('test-out/ai-infographic.svg', svg);
const sharp = (await import('sharp')).default;
const png = await sharp(Buffer.from(svg), { density: 144 }).png().toBuffer();
writeFileSync('test-out/ai-infographic.png', png);
console.log('PNG', png.length);
