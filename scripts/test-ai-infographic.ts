/** آزمون تصویرساز Gemini با کلیدهای مخزن — خواستهٔ ۱۳ دسامبر (اینفوگرافیک مولد) */
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildInfographicPrompt, generateAiInfographic } from '../bot/ai-infographic';

const keys = [
  ...(process.env.GEMINI_API_KEYS || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
  process.env.GEMINI_API_KEY || '',
].filter(Boolean);

const sample = `🧭 تحلیل جامع عصرگاهی رصدبان — پنجشنبه ۲۰ آذر ۱۴۰۵
🗂 رویدادهای کلیدی:
۱. وزیر خارجهٔ ایران دربارهٔ مذاکرات هسته‌ای با نمایندگان اروپا در ژنو گفت به توافق نزدیک هستیم و تحریم‌ها باید برداشته شود.
۲. دلار در بازار آزاد تهران به ۹۲ هزار تومان رسید و بانک مرکزی اعلام کرد برای مدیریت بازار مداخله خواهد کرد.
۳. تیم ملی فوتبال ایران در بازی رفت جام جهانی با درخشش مهاجم خود به پیروزی رسید و هواداران در خیابان‌ها جشن گرفتند.
۴. زلزلهٔ ۵٫۱ ریشتری در استان کرمان احساس شد؛ تیم‌های امداد و نجات به منطقه اعزام شدند و تاکنون تلفات گزارش نشده است.
۵. بانک مرکزی اروپا نرخ بهره را در نشست دسامبر ثابت نگه داشت و دربارهٔ تورم هشدار داد.
چشم‌انداز:
- ادامهٔ تنش هرمز و رصد تأمین امنیت تانکرهای عبوری.
- جزئیات مذاکرات هسته‌ای ژنو و واکنش واشنگتن.
- روند دلار پس از مداخلهٔ بانک مرکزی در جلسهٔ بعدی.`;

const prompt = buildInfographicPrompt('تحلیل جامع عصرگاهی', sample, 'اینفوگرافیک تحلیل');
console.log('prompt chars:', prompt.length, 'keys:', keys.length);
const img = await generateAiInfographic(prompt, keys, process.env.OPENROUTER_API_KEY || '');
if (!img) {
  console.error('NULL — تصویرساز پاسخ نداد');
  process.exit(2);
}
mkdirSync('test-out', { recursive: true });
const ext = img.mime === 'image/jpeg' ? 'jpg' : 'png';
writeFileSync(`test-out/ai-infographic.${ext}`, img.png);
console.log(`OK model=${img.model} mime=${img.mime} bytes=${img.png.length} -> test-out/ai-infographic.${ext}`);
