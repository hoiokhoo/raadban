/**
 * خبر فوری — خواستهٔ کاربر (۲۰ نوامبر ۲۰۲۶، دوم + پنجم + ششم):
 * «هر توییت یا تروث سوشالی حاوی کلمهٔ ایران … به شکل فوری با یه گیف چراغ گردان متحرک با
 *  عنوان فوری نمایش داده بشه … بلافاصله بدون وقفه اونو ارسال کنه» + (پنجم) «برای فوری ها
 *  فقط توییتهای حاوی ایران رو بزار» + (ششم) «گفتم فقط توییتها یا تروث سوشال های حاوی
 *  کلمه جنگ یا ایرا یا جمهوری اسلامی به شکل خبر فوری ارسال بشن نه خبرهای کانالها یا
 *  خبرگزاریها» — فوری فقط و فقط توییت/تروث‌سوشال است؛ خبر کانال/خبرگزاری هرگز فوری
 *  نمی‌شود (مسیر عادی صف بستهٔ خبری، راستی‌آزمایی و دسته‌بندی).
 *
 * دو بخش:
 *  ۱) isBreakingTweetText — تشخیص محتوای فوری توییت/تروث‌سوشال: جنگ | ایران |
 *     جمهوری اسلامی (+ معادل انگلیسی war/Iran/Persia/Islamic Republic). خالص.
 *  ۲) گیف چراغ گردانِ «فوری» — ۱۴ فریم SVG (چراغ گردان پلیسی: پرتو نور چرخان حول گنبد قرمز،
 *     حلقهٔ تپنده، عنوان بزرگ «فوری») → رندر خام RGBA با sharp → کدگذاری GIF متحرک با gifenc
 *     (همان معماری گیف هواشناسی bot/weather-gif.ts — بدون وابستگی تازه).
 *     (کارتِ فوریِ متحرکِ «تک‌پیام» — چراغ گردان داخل خود خبر — در bot/news-card.ts است.)
 *
 * صادقانه: شکست هر مرحله → null؛ فراخواننده پیام متنی «فوری» را بدون گیف می‌فرستد
 * تا هیچ خبر فوری‌ای گم نشود.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------- فونت‌پیکربندی پروژه‌ای — پیش از نخستین رندر sharp (متن «فوری» فونت فارسی دارد) ----------
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.FONTCONFIG_FILE) {
  try { mkdirSync(join(PROJECT_ROOT, '.fc-cache'), { recursive: true }); } catch { /* بی‌اهمیت */ }
  process.env.FONTCONFIG_FILE = join(PROJECT_ROOT, '.fontconfig.conf');
}

// ---------- تشخیص محتوای فوری — خالص و تست‌پذیر ----------

/** نرمال‌سازی رسم‌الخط عربی→فارسی برای «سنجش کلیدواژهٔ فوری» — خواستهٔ کاربر ۲۱ نوامبر
 *  ۲۰۲۶: «نخست وزیر یا ولیعهد ها یا اشخاص مهم کشورهای عربی مثه اردن رو هم اضافه کن» —
 *  بیانیه‌های این مقامات عربی است و الگوی فارسیِ «ایران» رونگرفته عربیِ «إيران» (همزهٔ زیر
 *  روی الف) و «ايران» (ی عربی U+064A) را نمی‌گرفت. این تابع فقط برای سنجش کلیدواژه است
 *  (متن ارسالی دست‌نخورده): أ/إ/آ/ٱ→ا، ي→ی، ك→ک، حذف کشیده (ـ) و اعراب. خالص. */
export function normalizeArabicVariants(s: string): string {
  return (s || '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u064A/g, '\u06CC')
    .replace(/\u0643/g, '\u06A9')
    .replace(/[\u0640\u064B-\u0655\u0670]/g, '');
}

/** واژه‌های فوری — خواستهٔ کاربر ۲۰ نوامبر (ششم): «فقط توییتها یا تروث سوشال های
 *  حاوی کلمه جنگ یا ایرا یا جمهوری اسلامی» — سه کلیدواژه + معادل انگلیسیشان.
 *  نکتهٔ «ایرا»: مقصود همان «ایران» است (نمونه‌های پیشین خود کاربر)؛ چسبیدن به
 *  پیشوند عریانِ «ایرا» واژهٔ رایج «ایراد/ایرادها» (نقد و اشکال مجلس/سخنران) را هم
 *  فوری می‌کرد — الگوی «ایران‌» بدون برندهاست: ایران/ایرانی/ایران‌… می‌گیرد،
 *  ایراد نمی‌گیرد. خالص.
 *  نقد سخت‌گیرانهٔ ۲۱ نوامبر — مثبت‌های کاذب ریشه‌کن شد:
 *  • «جنگ» درون «جنگل» می‌افتاد (کاشت نهال در جنگل = فوری؟!) ← جنگ(?!ل)؛
 *    جنگ‌واره‌های واقعی (جنگنده، جنگ‌افزار، جنگاور) همچنان می‌گیرند.
 *  • «ایران» برندهای «ایران‌خودرو/ایران‌مال/ایران‌تور/ایران‌خاک» (با نیم‌فاصله یا
 *    فاصله) و «ایران‌سل» (نیم‌فاصله) را می‌گرفت ← استثناهای صریح؛ «ایرانسل» بدون
 *    جداساز هم استثنا شده بود و حالا هر سه رسم‌الخط است. «ایران سلطنت/سلطنتی»
 *    هرگز استثنا نمی‌شود (ایران‌مرتبط است).
 *  • «جمهوری اسلامی افغانستان/پاکستان» (نام رسمی دولت‌های دیگر) فوری می‌شد ←
 *    استثنای صریح کشور. */
const BREAKING_FA_RE = /جنگ(?!ل)|ایران(?!\u200c?سل)(?![\u200c ](?:خودرو|مال|تور|خاک))|جمهوری اسلامی(?! (?:افغانستان|پاکستان))/;
/** عربی — روی متنِ «نرمال‌شده» سنجیده می‌شود: حرب = جنگ؛ «الجمهورية الإسلامية»
 *  (رسم‌الخط یکدست‌شده: ة و ی؛ «ال» پیشوند تعریف اختیاری است چون در متن «للجمهورية
 *  الاسلامیة» می‌چسبد). «إيران/ايران» پس از نرمال‌سازی با همین الگوی فارسیِ «ایران»
 *  بالا می‌افتد — الگوی جدا نمی‌خواهد.
 *  نقد سخت‌گیرانهٔ ۲۱ نوامبر: رسم‌الخط غیررسمی عربی با «ه» پایانی («الجمهوريه
 *  الاسلاميه») نمی‌افتاد ← کلاسهٔ [ةه]؛ «الجمهورية الإسلامية الأفغانية/الباكستانية»
 *  (نام رسمی دولت‌های دیگر) مثبت کاذب بود ← استثنای صریح؛ «طهران» عربی هم
 *  ایران‌مرتبط است و اضافه شد. */
const BREAKING_AR_RE = /حرب|طهران|جمهوری[ةه] (?:ال)?اسلامی[ةه](?! (?:ال[اأ]?فغانیة|الب[اأ]?کستانیة))/;
/** انگلیسی — نقد ۲۱ نوامبر: «Tehran» و «IRGC» بیانیه‌های سنتکام/ارتش دربارهٔ
 *  ایران‌اند اما واژهٔ «Iran» را ندارند (منفی کاذب) ← اضافه شد؛ «Islamic Republic
 *  of Pakistan/Mauritania/Afghanistan» نام رسمی دولت‌های دیگر است ← استثنا. */
const BREAKING_EN_RE = /\bwar\b|\bIran\b|\bPersia\b|\bTehran\b|\bIRGC\b|islamic republic(?! of (?:pakistan|mauritania|afghanistan))/i;

/** متن توییت/تروث‌سوشال «فوری» است؟ — کلیدواژه‌های جنگ/ایران/جمهوری اسلامی
 *  (خواستهٔ کاربر ۲۰ نوامبر، ششم: «گفتم فقط توییتها یا تروث سوشال های حاوی کلمه جنگ یا
 *  ایرا یا جمهوری اسلامی به شکل خبر فوری ارسال بشن نه خبرهای کانالها یا خبرگزاریها»).
 *  «ایرانسل» برند است نه ایران — استثنا؛ «ایراد» واژهٔ نقد است نه ایران — نمی‌گیرد.
 *  ۲۱ نوامبر: بیانیه‌های عربی مقامات عربی هم می‌گیردشان — إيران/ايران (نرمال‌سازی →
 *  ایران)، حرب (جنگ)، الجمهورية الإسلامية (نرمال‌سازی → جمهوریة اسلامیة).
 *  فقط برای توییت/تروث‌سوشال؛ خبر کانال/خبرگزاری هرگز فوری نمی‌شود (مسیر عادی صف
 *  بستهٔ خبری). خالص و تست‌پذیر. */
export function isBreakingTweetText(text: string): boolean {
  const t = (text || '').replace(/[\u200f\u200e]/g, '');
  if (!t.trim()) return false;
  if (BREAKING_EN_RE.test(t)) return true; // انگلیسی: war، Iran، Persia، Islamic Republic
  const n = normalizeArabicVariants(t); // فارسی: بدون تغییر؛ عربی: یکدست با رسم‌الخط فارسی
  if (BREAKING_FA_RE.test(n)) return true; // فارسی (+ ايران/إيران عربی): جنگ، ایرا/ایران/ایرانی…، جمهوری اسلامی
  if (BREAKING_AR_RE.test(n)) return true; // عربی: حرب (جنگ)، الجمهورية الإسلامية
  return false;
}

/** خبر کانال/خبرگزاری هرگز فوری نیست — خواستهٔ کاربر ۲۰ نوامبر (ششم): «نه خبرهای کانالها
 *  یا خبرگزاریها». مسیر فوری حذف شد؛ همهٔ اخبار کانال‌ها از همان خط لولهٔ عادی (صف بستهٔ
 *  خبری: راستی‌آزمایی هوش مصنوعی + دسته‌بندی + اسلات زوج) می‌روند. این تابع صرفاً برای
 *  گارد صریح مانده — همیشه false. خالص.
 *  ۳ دسامبر ۲۰۲۶: عنوان «خبر خاص» به «اخبار جنگ» تغییر یافت؛ ۷ دسامبر ۲۰۲۶ به
 *  «اخبار فوری شبانگاهی» — گیت دامنه (isUrgentNightlyText) فقط سه دامنه را کاندیدا می‌کند. */
export function isBreakingNewsText(_text: string): boolean {
  return false;
}

// ---------- گیت دامنهٔ «اخبار فوری شبانگاهی» — فقط سه دامنه (خواستهٔ کاربر ۷ دسامبر ۲۰۲۶) ----------
// «گفتم میخوام این بخش اخبار که در زمان استراحت ارسال میشن فقط اخبار بسیار خاص و مهم در
// مورد زدوخورد موشکی بین ایران و آمریکا و اسراییل و زدوخوردهای فعلی تنگه هرمز باشه یا اخباری
// که در مورد زلزله و بلایای طبیعی ممکنه پیش بیاد و منتظر بشه — فقط همین» — پس:
//  • کلیدواژهٔ نظامی «تنها» وقتی کاندیدا می‌سازد که در همان متن، درگیرِ ایران/آمریکا/اسرائیل
//    هم باشد (جنگ اوکراین، بمب‌گذاری بغداد، رزمایش چین و… دیگر کاندیدا نمی‌شوند)؛
//  • «هرمز» به‌تنهایی کاندیداست (زدوخورد فعلی تنگه)؛
//  • زلزله و بلایای طبیعی به‌تنهایی کاندیدایند («منتظر بشه»).
// این گیت فقط صافی ارزان است؛ داوری نهایی «بسیار خاص و مهم و واقعی» با تحلیلگر هوش
// مصنوعی (DEFAULT_WAR_ANALYST_PROMPT در bot/bot.ts) است که همین سه دامنه را بازبینی می‌کند.

/** فارسی — کلیدواژهٔ نظامی زدوخورد موشکی/پدافندی: موشک، انفجار، انهدام، هوافضا، بمب،
 *  جنگنده، پهپاد، ام‌کیو، رهگیری، پدافند، سرنگونی (+ تصرف‌های رایج: موشکی، بمباران…).
 *  «جنگل» (forest) استثنا شده — جنگ‌واره‌های واقعی (جنگنده، جنگاور) همچنان می‌گیرند. */
const WAR_MILITARY_FA_RE = /موشک|انفجار|انهدم|هوافضا|بمب|جنگ(?!ل)|جنگنده|پهپاد|ام[\u200c ]?کیو|رهگیری|پدافند|سرنگون/;
/** فارسی — درگیرِ سه‌گانه: ایران (نه برندها) / آمریکا / اسرائیل + تل‌آویو، پنتاگون،
 *  واشنگتن، سپاه پاسداران، رژیم صهیونیستی. بدون این واژه‌ها در همان متن، کلیدواژهٔ
 *  نظامی کاندیدا نمی‌سازد (خواستهٔ ۷ دسامبر — «فقط همین»). */
const WAR_CONTEXT_FA_RE = /ایران(?!\u200c?سل)(?![\u200c ](?:خودرو|مال|تور|خاک))|آمریک|اسرائیل|اسراییل|صهیونیست|تل[\u200c ]?آویو|پنتاگون|واش[نن]?گتن|سپاه پاسداران/;
/** فارسی — بلایای طبیعی: زلزله، زمین‌لرزه، سیل، طوفان، گردباد، آتشفشان، سونامی، بهمن،
 *  رانش — به‌تنهایی کاندیدایند («اخباری که در مورد زلزله و بلایای طبیعی ممکنه پیش بیاد
 *  و منتظر بشه»). */
const WAR_DISASTER_FA_RE = /زلزله|زمین[\u200c ]?لرزه|سیل|طوفان|توفان|گردباد|آتش[\u200c ]?فشان|سونامی|بهمن|رانش زمین/;
/** عربی — روی متنِ «نرمال‌شده» (normalizeArabicVariants) سنجیده می‌شود:
 *  صاروخ=موشک، انفجار، تدمیر=انهدم، جوفضائ=هوافضا، حرب=جنگ، قنبلة/قنابل=بمب،
 *  مقاتلة=جنگنده، مسیرة/مسیرات=پهپاد (نه «مسیر» = path!)، اسقاط/اسقطت=سرنگونی،
 *  دفاع الجوي=پدافند، ام کیو=MQ-9. تدمیر/اسقاط/حرب پس از نرمال‌سازی (ي→ی، إ→ا) نوشته شده‌اند. */
const WAR_MILITARY_AR_RE = /صاروخ|انفجار|تدمیر|جوفضائ|حرب|قنبلة|قنابل|مقاتلة|مقاتلات|مسیرة|مسیرات|اسقاط|اسقطت|ام[\u200c ]?کیو|دفاع الجوي/;
/** عربی — درگیر سه‌گانه: طهران/ایران، امریک، اسرائیل، صهیونی، هرمز، واشنطن، ابیب (تل‌آویو). */
const WAR_CONTEXT_AR_RE = /طهران|ایران|امریک|اسرائیل|صهیونی|هرمز|واشنطن|ابیب/;
/** عربی — بلایای طبیعی: زلزال، سیول/فیضان=سیل، عاصفة=طوفان، برکان=آتشفشان، تسونامی. */
const WAR_DISASTER_AR_RE = /زلزال|سیول|فیضان|عاصفة|برکان|تسونامی/;
/** انگلیسی — کلیدواژهٔ نظامی؛ \b تا «warning/hardware» مثبت کاذب نشود. */
const WAR_MILITARY_EN_RE = /\bmissile|\bexplosi|\baerospace\b|\bwar\b|\bbomb|\bfighter[- ]jets?\b|\bwarplanes?\b|\bdrones?\b|\buavs?\b|\buass?\b|mq[-\s]?9|\bintercept|\bshot down|\bair defens/i;
/** انگلیسی — درگیر سه‌گانه: Iran/Persia/Tehran، America/U.S./Washington/Pentagon،
 *  Israel/Zionist (+ Hormuz — خودِ دامنهٔ دوم هم هست). */
const WAR_CONTEXT_EN_RE = /iran|persia|tehran|israe|zionis|america|u\.s\b|united states|washington|pentagon|hormuz/i;
/** انگلیسی — بلایای طبیعی: earthquake/quake، flood، storm/hurricane/typhoon/cyclone،
 *  tsunami، volcan، landslide، avalanche (+ «magnitude 4» سبک لرزه‌ها). */
const WAR_DISASTER_EN_RE = /earthquake|\bquake\b|\bmagnitude\s+\d|flood|storm|hurricane|typhoon|cyclone|tsunami|volcan|landslide|avalanche/i;
/** عبری — منابع اسرائیلی رصدشده: טיל=موشک، פיצוץ=انفجار، מלחמה=جنگ، פצצה=بمب،
 *  כטב"ם=پهپاد (כטב پیشوند پایدارش)، מטוס קרב=جنگنده. */
const WAR_MILITARY_HE_RE = /טיל|פיצוץ|מלחמה|פצצה|כטב|מטוס קרב/;
/** عبری — درگیر سه‌گانه: ישראל=اسرائیل، איראן=ایران، אמריק=آمریکا، צה"ל=ارتش اسرائیل. */
const WAR_CONTEXT_HE_RE = /ישראל|איראן|אמריק|צה.ל/;
/** عبری — بلایای طبیعی: רעידת אדמה=زلزله، שיטפון=سیل، סופה=طوفان، צונאמי=سونامی،
 *  התפרצות=فوران. */
const WAR_DISASTER_HE_RE = /רעידת אדמה|שיטפון|סופה|צונאמי|התפרצות/;

/** متن، در دامنهٔ بخش «اخبار فوری شبانگاهی» است؟ — خالص و تست‌پذیر؛ سنجش روی متن خام
 *  (پیش از ترجمه) تا تصمیم بی‌درنگ باشد. فقط سه دامنه (خواستهٔ ۷ دسامبر ۲۰۲۶):
 *   ۱) کلیدواژهٔ نظامی + درگیرِ ایران/آمریکا/اسرائیل «در همان متن» (زدوخورد موشکی)؛
 *   ۲) هرمز — به‌تنهایی (زدوخورد فعلی تنگه)؛
 *   ۳) زلزله/بلایای طبیعی — به‌تنهایی («منتظر بشه»).
 *  داوری «بسیار خاص و مهم و واقعی» با تحلیلگر هوش مصنوعی است؛ اینجا فقط دامنه. */
export function isUrgentNightlyText(text: string): boolean {
  const t = (text || '').replace(/[\u200f\u200e]/g, '');
  if (!t.trim()) return false;
  const n = normalizeArabicVariants(t); // فارسی بدون تغییر؛ عربی یکدست با رسم‌الخط فارسی
  // دامنهٔ ۳ — زلزله و بلایای طبیعی: به‌تنهایی کاندیدا
  if (WAR_DISASTER_EN_RE.test(t)) return true; // انگلیسی: earthquake، flood…
  if (WAR_DISASTER_HE_RE.test(t)) return true; // عبری: רעידת אדמה…
  if (WAR_DISASTER_FA_RE.test(n) || WAR_DISASTER_AR_RE.test(n)) return true; // فارسی/عربی: زلزله، سیل…
  // دامنهٔ ۲ — تنگهٔ هرمز: به‌تنهایی کاندیدا (زدوخورد فعلی تنگه)
  if (/هرمز|hormuz|הורמוז/i.test(t) || /هرمز/.test(n)) return true;
  // دامنهٔ ۱ — کلیدواژهٔ نظامی + درگیر سه‌گانه در همان متن
  const mil = WAR_MILITARY_EN_RE.test(t) || WAR_MILITARY_HE_RE.test(t) || WAR_MILITARY_FA_RE.test(n) || WAR_MILITARY_AR_RE.test(n);
  const ctx = WAR_CONTEXT_EN_RE.test(t) || WAR_CONTEXT_HE_RE.test(t) || WAR_CONTEXT_FA_RE.test(n) || WAR_CONTEXT_AR_RE.test(n);
  return mil && ctx;
}

/** نام پیشین همین گیت — پس از تغییر عنوان بخش (۳ و ۷ دسامبر) برای سازگاری خطوط لوله و
 *  تست‌های پیشین هم‌نام مانده؛ دقیقاً همان تابع دامنهٔ سه‌گانه است. */
export const isWarNewsText = isUrgentNightlyText;

// ---------- گیت کلیدواژهٔ موضوعی همه‌جانبه (خواستهٔ کاربر ۳ دسامبر ۲۰۲۶ — بستهٔ دوم) ----------
// «کل توییتهای افراد تاثیر گذار شامل کلمات: ایران یا جنگ یا موشک یا صلح یا تجاوز یا انهدام یا حماس یا
//  حوثی یا حزب الله یا هرمز یا محاصره یا نفت یا بیتکوین یا هرچی بنظرت به اینها مربوطه رو هر 10 دقیقه
//  دریافت کن و چک کن و اگر اینها داخلشون بود بلافاصله منتشر کن … دیگه توییتهای غیر مرتبط رو
//  نمیخوام بازنشر کنی» + «هیچ خبری که اون کلید واژه ها رو داره حذف نشه» — همین گیت، سوختِ هر دو
//  خط لولهٔ توییت (انتشار بلافاصله) و خبر (ورود به بستهٔ ۳۰دقیقه‌ای) است.
//
// فهرست کاربر (۱۳ واژه) + «هرچی به اینها مربوطه» (تصمیم سردبیری، بستهٔ به هر واژه):
//  • صلح → آتش‌بس؛ • تجاوز → تهاجم؛ • حماس → غزه، اسرائیل، صهیونیست؛
//  • محاصره → بلوکه؛ • نفت → گاز طبیعی، اوپک، بشکه؛ • بیتکوین → رمزارز/ارز دیجیتال/کریپتو؛
//  • موشک/انهدام/جنگ → همان خانوادهٔ نظامی گیت جنگ (پدافند، انفجار، بمب، پهپاد، جنگنده).
// واژه‌های بسیار عمومی (حملهٔ تنها، دلار، سهام، تحریم) عمداً نیستند — مثبت کاذب، سیل می‌سازند.

/** فارسی — واژه‌های کاربر + خویشاوندان نزدیک؛ «جنگل» و «حماسه» (ادبی) استثنا؛
 *  «ایران‌خودرو/ایران‌مال/…» برندهای تجاری‌اند و استثنا شده‌اند (هم‌الگوی گیت قرمز). */
const TOPIC_FA_RE = /ایران(?!\u200c?سل)(?![\u200c ](?:خودرو|مال|تور|خاک))|جنگ(?!ل)|موشک|صلح|آتش[\u200c ]?بس|تجاوز|تهاجم|انهدام|حماس(?![هیت])|حوثی|حزب[\u200c ]?الله|هرمز|محاصره|بلوکه|نفت|گاز طبیعی|اوپک|بشکه نفت|بیت[\u200c ]?کوین|رمزارز|ارز دیجیتال|کریپتو|غزه|اسرائیل|صهیونیست|پدافند|انفجار|بمب|پهپاد|جنگنده/;
/** عربی — روی متنِ نرمال‌شده (normalizeArabicVariants) سنجیده می‌شود: حرب/حروب=جنگ،
 *  صاروخ=موشک، (عملية/مسار/اتفاق) السلام=صلح (نه «السلام علیکم» تعارف)، هدنة/هدنه=آتش‌بس،
 *  عدوان/اجتياح=تجاوز، تدمیر=انهدام، حماس (نه «حماسة» ادبی)، الحوثی/حوثی، حزب الله، هرمز،
 *  حصار/بلوك=محاصره، نفط/برمیل=نفت، اوبک=اوپک، بیتکوین، عملات مشفرة/رقمية=رمزارز، غزة،
 *  اسرائیل، صهیونی، دفاع الجوي=پدافند، قنبلة، مقاتلة، مسیرة (پهپاد). */
const TOPIC_AR_RE = /طهران|حرب|حروب|صاروخ|السلام(?! علیکم)(?! عليكم)|هدنة|هدنه|عدوان|اجتياح|تدمیر|حماس(?![ةهیت])|الحوثي|حوثي|حزب[\u200c ]?الله|هرمز|حصار|بلوك|نفط|برمیل|اوبک|بیتکوین|عملات مشفرة|عملات رقمية|غزة|اسرائیل|صهیونی|دفاع الجوي|قنبلة|قنابل|مقاتلة|مسیرة/;
/** انگلیسی — واژه‌های کاربر + خویشاوندان؛ \b دور واژه تا «warning/hardware» مثبت کاذب نشود؛
 *  «Persian» می‌گیرد (خلیج فارس/هرمز)؛ حالت‌های جمع/مصدر هر واژه پوشیده شده‌اند. */
const TOPIC_EN_RE = /\b(?:irans?(?:ian)?s?|persia(?:n)?|tehran|wars?\b|missiles?\b|peace(?:ful)?|cease[- ]?fires?|aggression|invasions?|invad(?:e[sd]?|ing)|attacks?\s+on|destroy(?:e[ds]|ing|s)?|destruction|hamas|houthi(?:s|es)?|hezbollah|hizbollah|hormuz|sieges?|blockad(?:es?|ing)|oil|crude|opec|barrels?|bitcoins?|btc|crypto(?:currency)?|digital currenc(?:y|ies)|gaza|israe?l(?:is)?|zionis(?:t|ts|m)|air[- ]?defen[cs]es?|explosi(?:ons?|ves?)|bomb(?:s|ed|ing|ings)?|drones?|uavs?|fighter[- ]?jets?|warplanes?)/i;
/** عبری — منابع اسرائیلی: טיל=موشک، מלחמה=جنگ، שלום=صلح، חמאס=حماس، עזה=غزه، ישראל،
 *  חיזבאללה=حزب‌الله، חות׳י=حوثی، הורמוז=هرمز، מצור=محاصره، נפט=نفت، בלוקדה=بلوکه،
 *  ביטקוין=بیتکوین، פיצוץ=انفجار، פצצה=بمب، כטב"ם=پهپاد، מטוס קרב=جنگنده. */
const TOPIC_HE_RE = /טיל|מלחמה|שלום|חמאס|חיזבאללה|חות[׳״]?י|הורמוז|מצור|נפט|בלוק[דה]ה|ביטקוין|עזה|ישראל|פיצוץ|פצצה|כטב|מטוס קרב/;

/** متن، «کلیدواژهٔ موضوعیِ» محورهای کانال است؟ — کلیدواژه‌های کاربر (۱۳ واژه) + خویشاوندان
 *  نزدیک نظامی/ژئوپلیتیک/انرژی/رمزارز، در هر زبانی (فارسی/عربی/انگلیسی/عبری). این گیت
 *  مستقل و فراگیرتر از هر دو گیت قبلی است (قرمز فوری و جنگی شبانه) و هر دو را در بر می‌گیرد:
 *  جنگ/ایران/موشک/انهدام/هرمز در هر سه فهرست‌اند. خالص و تست‌پذیر — سنجش روی متن خام
 *  (پیش از ترجمه) تا تصمیم «بلافاصله» بی‌درنگ باشد. (خواستهٔ ۳ دسامبر ۲۰۲۶) */
export function isTopicKeywordText(text: string): boolean {
  const t = (text || '').replace(/[\u200f\u200e]/g, '');
  if (!t.trim()) return false;
  if (TOPIC_EN_RE.test(t)) return true; // انگلیسی: Iran، war، oil، bitcoin، Hamas…
  if (TOPIC_HE_RE.test(t)) return true; // عبری: טיל، חמאס، נפט…
  const n = normalizeArabicVariants(t); // فارسی بدون تغییر؛ عربی یکدست با رسم‌الخط فارسی
  if (TOPIC_FA_RE.test(n)) return true; // فارسی: ایران، جنگ، صلح، حماس، نفت، بیتکوین…
  if (TOPIC_AR_RE.test(n)) return true; // عربی: صاروخ، عدوان، غزة، نفط…
  return false;
}

// ---------- فریم‌های چراغ گردان — خالص و تست‌پذیر ----------

export const BREAKING_GIF_SIZE = 800; // ۵۶۰→۸۰۰ — کیفیت بالاتر در زوم (خواستهٔ ۲۴ نوامبر)
export const BREAKING_GIF_FRAMES = 14;
export const BREAKING_GIF_DELAY_MS = 90;
const FONT_FA = "'B Nazanin', Vazirmatn, sans-serif";

function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}

/** یک فریم چراغ گردان «فوری» — i = ۰..frames-۱. خالص و تست‌پذیر.
 *  صحنه (خواستهٔ کاربر ۲۰ نوامبر سوم — «تویی‌ها و اخبار فوری قرمز کم‌رنگ»):
 *  پس‌زمینهٔ «قرمز کم‌رنگ» روشن، پرتو نور چرخان سرخِ اشباع حول گنبد قرمز (چراغ گردان)،
 *  حلقهٔ هشدارِ متحدالشکل، و عنوان بزرگ «فوری» روی گنبد — دارک‌رِد برای خوانایی. */
export function makeBreakingGifFrameSvg(i: number, frames = BREAKING_GIF_FRAMES, size = BREAKING_GIF_SIZE): string {
  const cx = size / 2;
  const cy = size / 2 + size * 0.02;
  const t = i / frames; // فاز ۰..۱
  const rot = (i * 360) / frames; // چرخش پرتو — یک دور کامل در هر لوپ
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2); // تپش گنبد
  const domeR = size * 0.19;
  // پرتو نور چرخان — مخروط بلند از مرکز (چراغ گردان پلیسی؛ دو بازوی روبه‌رو)
  const beam = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    const spread = 0.24; // نیم‌زاویهٔ بازشدگی
    const len = size * 0.46;
    const pts = (rStart: number, rEnd: number) => {
      const x1 = cx + Math.cos(a - spread) * rStart;
      const y1 = cy + Math.sin(a - spread) * rStart;
      const x2 = cx + Math.cos(a - spread) * rEnd;
      const y2 = cy + Math.sin(a - spread) * rEnd;
      const x3 = cx + Math.cos(a + spread) * rEnd;
      const y3 = cy + Math.sin(a + spread) * rEnd;
      const x4 = cx + Math.cos(a + spread) * rStart;
      const y4 = cy + Math.sin(a + spread) * rStart;
      return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} L ${x4.toFixed(1)} ${y4.toFixed(1)} Z`;
    };
    // دو لایه: هستهٔ روشن + هالهٔ پهن محو — پرتو سرخِ اشباع روی پس‌زمینهٔ قرمز کم‌رنگ
    return `<path d="${pts(domeR * 1.05, len)}" fill="#ff4438" opacity="0.5"/>`
      + `<path d="${pts(domeR * 0.6, len * 1.12)}" fill="#ffb03a" opacity="0.18"/>`;
  };
  // حلقهٔ هشدار متحدالشکن — بیرون‌زده و محو
  const ringPhase = (i % 5) / 5;
  const ringR = domeR * (1.15 + ringPhase * 0.85);
  const ringOp = 0.5 * (1 - ringPhase);
  const ring = `<circle cx="${cx}" cy="${cy}" r="${ringR.toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="${(size * 0.02).toFixed(1)}" opacity="${ringOp.toFixed(2)}"/>`;
  const baseY = cy + domeR * 1.02;
  // بستر تیرهٔ عنوان «فوری» — خوانایی کامل متن روی هر پس‌زمینه/پرتو
  const textY = cy + domeR + size * 0.16;
  const textFs = Math.round(size * 0.17);
  const pillW = textFs * 2.6;
  const pillH = textFs * 1.5;
  const pillY = textY - textFs * 1.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.45" r="0.9">
      <stop offset="0" stop-color="#fff4f3"/><stop offset="1" stop-color="#ffdfda"/>
    </radialGradient>
    <radialGradient id="dome" cx="0.5" cy="0.35" r="0.9">
      <stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#ff3b30"/><stop offset="1" stop-color="#a01015"/>
    </radialGradient>
    <filter id="soft2" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#bg)"/>
  ${beam(rot)}${beam(rot + 180)}
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.7).toFixed(1)}" fill="#ff3b30" opacity="${(0.05 + 0.05 * pulse).toFixed(2)}"/>
  ${ring}
  <ellipse cx="${cx}" cy="${baseY + size * 0.045}" rx="${(domeR * 1.25).toFixed(1)}" ry="${(size * 0.028).toFixed(1)}" fill="#e8bdb6"/>
  <rect x="${(cx - domeR * 1.05).toFixed(1)}" y="${baseY.toFixed(1)}" width="${(domeR * 2.1).toFixed(1)}" height="${(size * 0.075).toFixed(1)}" rx="${(size * 0.022).toFixed(1)}" fill="#f6d7d2" stroke="#d8a49c" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${domeR.toFixed(1)}" fill="url(#dome)" opacity="${(0.82 + 0.18 * pulse).toFixed(2)}"/>
  <ellipse cx="${(cx - domeR * 0.32).toFixed(1)}" cy="${(cy - domeR * 0.38).toFixed(1)}" rx="${(domeR * 0.26).toFixed(1)}" ry="${(domeR * 0.16).toFixed(1)}" fill="#ffe3e0" opacity="0.75"/>
  <g filter="url(#soft2)"><rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="#ff8f86" opacity="0.6"/></g>
  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="#8f0f16" opacity="0.9"/>
  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="none" stroke="#ff6b6b" stroke-width="2" opacity="0.6"/>
  <text x="${cx}" y="${textY.toFixed(1)}" font-family="${FONT_FA}" font-size="${textFs}" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('فوری')}</text>
  <text x="${cx}" y="${textY.toFixed(1)}" font-family="${FONT_FA}" font-size="${textFs}" font-weight="700" fill="none" stroke="#ff3b30" stroke-width="1.2" text-anchor="middle" opacity="0.5">${rtl('فوری')}</text>
</svg>`;
}

// ---------- رندر GIF — شکست هر مرحله → null ----------

export interface BreakingGif {
  gif: Buffer;
  width: number;
  height: number;
}

/** کدگذاری ۱۴ فریم به GIF متحرک — هم‌الگوی renderWeatherGif (sharp + gifenc). */
export async function renderBreakingGif(): Promise<BreakingGif | null> {
  try {
    const sharp = (await import('sharp')).default;
    const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
    const encoder = GIFEncoder();
    for (let i = 0; i < BREAKING_GIF_FRAMES; i++) {
      const svg = makeBreakingGifFrameSvg(i);
      const { data } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
      const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      const palette = quantize(u8, 128);
      const index = applyPalette(u8, palette);
      encoder.writeFrame(index, BREAKING_GIF_SIZE, BREAKING_GIF_SIZE, { palette, delay: BREAKING_GIF_DELAY_MS });
    }
    encoder.finish();
    const gif = Buffer.from(encoder.bytes());
    if (gif.length < 3000 || gif.slice(0, 3).toString('latin1') !== 'GIF') return null;
    return { gif, width: BREAKING_GIF_SIZE, height: BREAKING_GIF_SIZE };
  } catch {
    return null;
  }
}

// ---------- آلارم قرمز «ثابت» اخبار فوری شبانگاهی — بدون هیچ حرکتی (۳ دسامبر + ۷ دسامبر ۲۰۲۶) ----------
// «ظرف حداکثر 10 دقیقه بدون آلارم متحرک و به شکل آلارم قرمر ثابت با پس زمینه قرمز کمرنگ
//  نمایش داده بشه» + (۷ دسامبر) «دیگه هم نمیخواد آلارم متحرک داشته باشه» — چراغ هشدار
//  پلیسی اما «ایستا»: گنبد قرمز + قاعده + دو حلقهٔ هشدار ثابت دور گنبد و عنوان «فوری» —
//  بدون پرتو چرخان، بدون تپش، بدون فریم‌بندی؛ یک SVG → یک PNG.
//  (گیف نارنجی گردان «خاص» حذف شد — کارت اصلی شبانگاهی در bot/news-card.ts است؛ این
//  آلارمِ مستقل پلهٔ پشتیبان همان نردبان است: کارت نشد → آلارم ثابت + کپشن کامل → متن کامل.)

export const WAR_ALARM_SIZE = 800; // هم‌قد چراغ گردان قبلی — کیفیت زوم (خواستهٔ ۲۴ نوامبر)

/** SVG آلارم قرمز «ثابت» — خالص و تست‌پذیر؛ بدون هیچ مؤلفهٔ متحرک (پرتو/تپش/حلقهٔ رونده). */
export function makeWarAlarmSvg(size: number = WAR_ALARM_SIZE): string {
  const cx = size / 2;
  const cy = size / 2 + size * 0.02;
  const domeR = size * 0.19;
  const baseY = cy + domeR * 1.02;
  const textY = cy + domeR + size * 0.16;
  const textFs = Math.round(size * 0.17);
  const pillW = textFs * 2.6;
  const pillH = textFs * 1.5;
  const pillY = textY - textFs * 1.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="wbg" cx="0.5" cy="0.45" r="0.9">
      <stop offset="0" stop-color="#fff4f3"/><stop offset="1" stop-color="#ffdfda"/>
    </radialGradient>
    <radialGradient id="wdome" cx="0.5" cy="0.35" r="0.9">
      <stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#ff3b30"/><stop offset="1" stop-color="#a01015"/>
    </radialGradient>
    <filter id="wsoft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#wbg)"/>
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.7).toFixed(1)}" fill="#ff3b30" opacity="0.08"/>
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.38).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="${(size * 0.016).toFixed(1)}" opacity="0.35"/>
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.16).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="${(size * 0.012).toFixed(1)}" opacity="0.55"/>
  <ellipse cx="${cx}" cy="${(baseY + size * 0.045).toFixed(1)}" rx="${(domeR * 1.25).toFixed(1)}" ry="${(size * 0.028).toFixed(1)}" fill="#e8bdb6"/>
  <rect x="${(cx - domeR * 1.05).toFixed(1)}" y="${baseY.toFixed(1)}" width="${(domeR * 2.1).toFixed(1)}" height="${(size * 0.075).toFixed(1)}" rx="${(size * 0.022).toFixed(1)}" fill="#f6d7d2" stroke="#d8a49c" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${domeR.toFixed(1)}" fill="url(#wdome)"/>
  <ellipse cx="${(cx - domeR * 0.32).toFixed(1)}" cy="${(cy - domeR * 0.38).toFixed(1)}" rx="${(domeR * 0.26).toFixed(1)}" ry="${(domeR * 0.16).toFixed(1)}" fill="#ffe3e0" opacity="0.75"/>
  <g filter="url(#wsoft)"><rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="#ff8f86" opacity="0.6"/></g>
  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="#8f0f16" opacity="0.9"/>
  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="none" stroke="#ff6b6b" stroke-width="2" opacity="0.6"/>
  <text x="${cx}" y="${textY.toFixed(1)}" font-family="${FONT_FA}" font-size="${textFs}" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('فوری')}</text>
  <text x="${cx}" y="${textY.toFixed(1)}" font-family="${FONT_FA}" font-size="${textFs}" font-weight="700" fill="none" stroke="#ff3b30" stroke-width="1.2" text-anchor="middle" opacity="0.5">${rtl('فوری')}</text>
</svg>`;
}

export interface WarAlarmPng {
  png: Buffer;
  width: number;
  height: number;
}

/** رندر PNG آلارم قرمز ثابت جنگ — یک SVG، یک رندر؛ شکست هر مرحله → null
 *  (فراخواننده به پیام متنی کامل می‌رود — اخبار جنگ هرگز گم نمی‌شود). */
export async function renderWarAlarmPng(): Promise<WarAlarmPng | null> {
  try {
    const sharp = (await import('sharp')).default;
    const png = await sharp(Buffer.from(makeWarAlarmSvg())).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 3000 || png.slice(1, 4).toString('latin1') !== 'PNG') return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}