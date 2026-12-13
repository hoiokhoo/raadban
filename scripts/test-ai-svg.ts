/** آزمون اینفوگرافیک SVG مولد — متن تحلیل → Gemini (متن) → SVG → PNG.
 *  پشتیبان مطمئن برای تصویرسازهای فارسی: طراحی AI + تایپوگرافی واقعی. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildInfographicPrompt, plainAnalysisText } from '../bot/ai-infographic';

mkdirSync('test-out', { recursive: true });

const keys = [
  ...(process.env.GEMINI_API_KEYS || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
  process.env.GEMINI_API_KEY || '',
].filter(Boolean);
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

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

console.log('prompt chars', prompt.length, 'keys', keys.length, 'model', model);
let content = '';
for (const key of keys) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], max_tokens: 12000, temperature: 0.4 }),
    signal: AbortSignal.timeout(120_000),
  }).catch((e) => null);
  if (!res) continue;
  if (!res.ok) { console.log('HTTP', res.status, (await res.text()).slice(0, 200)); continue; }
  const j: any = await res.json();
  content = j?.choices?.[0]?.message?.content || '';
  if (content) { console.log('OK key/model', model, 'chars', content.length); break; }
}
if (!content) { console.error('NULL'); process.exit(2); }
writeFileSync(`test-out/ai-svg-raw.txt`, content);
console.log(content.slice(0, 500));
const m = content.match(/<svg[\s\S]*<\/svg>/i);
if (!m) { console.error('NO SVG'); writeFileSync('test-out/ai-svg-raw.txt', content); process.exit(3); }
let svg = m[0];
if (!/xmlns=/.test(svg.slice(0, 300))) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
if (!/direction=/.test(svg.slice(0, 300))) svg = svg.replace('<svg', '<svg direction="rtl"');
writeFileSync('test-out/ai-infographic.svg', svg);
const sharp = (await import('sharp')).default;
const png = await sharp(Buffer.from(svg), { density: 216 }).png().toBuffer();
mkdirSync('test-out', { recursive: true });
writeFileSync('test-out/ai-infographic.png', png);
console.log('PNG', png.length);
