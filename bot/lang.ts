/**
 * دروازهٔ زبان — ریشه‌یابی و رفع باگ توییت عبری نتانیاهو (خواستهٔ کاربر ۱۵ نوامبر ۲۰۲۶:
 * «الان یه تویییت از نتانیاهو اومده ولی ترجمه نشده!»).
 *
 * ریشهٔ باگ: needsTranslation قدیمی فقط سه خط را می‌شناخت — لاتین (>۳۵٪)، سیریلیک (>۲۰٪)
 * و عربیِ خالص. نویسه‌های عبری (U+0590–U+05FF) و چینی/یونانی/تایلندی و… «نامرئی» بودند:
 * توییت عبری سهم لاتین صفر داشت → «فارسی» تلقی می‌شد → نه وارد دستهٔ ترجمه می‌شد و نه
 * گیت بازرسی متوجه می‌شد → خام و بی‌ترجمه به بله می‌رفت.
 *
 * اصل این ماژول — منطق «فهرست سفید» به‌جای «فهرست سیاه»:
 * متن فقط وقتی فارسی است که نویسه‌های الفبایی‌اش به‌قاطع غالبِ خط عربی‌فارسی باشند؛
 * هر خطِ دیگر (عبری، چینی، یونانی، سیریلیک، لاتین و…) که سهم معناداری بیابد → نیازمند ترجمه.
 * همهٔ توابع خالص و بدون وابستگی — تست‌پذیر (tests/language-gate.test.ts).
 */

// ---------- محدوده‌های خط ----------
// خط عربی‌فارسی: بلوک اصلی + مکمل‌ها + صورت‌های نمایشی (فارسی/عربی/اردو همه اینجا هستند)
const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_RE = /[A-Za-z]/;
const CYRILLIC_RE = /[\u0400-\u04FF]/;
const HEBREW_RE = /[\u0590-\u05FF]/;

// نویسه‌های خاوری (چینی/ژاپنی/کره‌ای + تمام‌عرض) — در خروجیِ فارسی هرگز مشروع نیستند
// (۲۶ دسامبر — یافتهٔ ممیزی پایلوت: «بازگشت های کریسمس به دلیل暴雪 لغو شد» از مسیر ترجمه)
const CJK_RE = /[\u1100-\u11FF\u3040-\u30FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uFF01-\uFF60]/;

/** آیا متن نویسهٔ خاوری (CJK) دارد؟ — صفررواداری برای «خروجی» ترجمه؛ ورودی از همین نویسه
 *  تشخیص ترجمه‌نیافتگی می‌گیرد (سهم other در needsTranslationLang). خالص. */
export function hasCjkChars(s: string): boolean {
  return CJK_RE.test(s || '');
}

/** واژه‌های لاتینِ «پراکندهٔ درون‌جمله‌ای» در متن عمدتاً فارسی — ممیزی ۳۱ دسامبر:
 *  «...در سیستان و بلوچستان dismantle کرد و operatives خارجی را eliminated کرد؛
 *  عملیات در جنوب-estern کشور...» — واژهٔ بیگانه‌ای که دو سوّش فارسی است، نشتِ ترجمه است؛
 *  امّا attribution عمدی شمرده نمی‌شود: پیشوند منبع («Iran International …»، «TRT Persian …»)،
 *  نام اصلی کنار آوانگاری («𝕏 Volodymyr Zelenskyy ولودیمیر زلنسکی») و لینک/هشتگ/منشن.
 *  قاعده: واژهٔ لاتینِ ≥حداقل‌طول که نویسهٔ غیرفاصلهٔ پیش و پسِ آن (با چشم‌پوشی از فاصله/
 *  ZWNJ/خط‌تیره) فارسی است. خالص. */
export function scatteredForeignWords(s: string, minWordLen = 4): string[] {
  const t = (s || '').replace(/\bhttps?:\/\/\S+/gi, ' ').replace(/[#@][^\s\u200c]+/g, ' ');
  const FA = /[\u0600-\u06FF]/;
  const out: string[] = [];
  const re = /[A-Za-z]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    if (m[0].length < minWordLen) continue;
    let i = m.index - 1;
    while (i >= 0 && /[\s\u200c]/.test(t[i]!)) i--;
    if (i >= 0 && t[i] === '-') { i--; while (i >= 0 && /\s/.test(t[i]!)) i--; } // «جنوب-estern»
    const prevFa = i >= 0 && FA.test(t[i]!);
    let j = m.index + m[0].length;
    while (j < t.length && /[\s\u200c-]/.test(t[j]!)) j++;
    const nextFa = j < t.length && FA.test(t[j]!);
    if (prevFa && nextFa) out.push(m[0]);
  }
  return out;
}

/** نشت واژهٔ بیگانهٔ پراکنده؟ — ≥۲ واژهٔ درون‌جمله‌ای؛ تک‌واژهٔ فنی/نام برند اشکال ندارد. خالص. */
export function hasScatteredForeignLeak(s: string): boolean {
  return scatteredForeignWords(s).length >= 2;
}

const ARABIC_ONLY_RE = /[ةيكٱ]/g;
const PERSIAN_ONLY_RE = /[پچژگ]/g;

export interface ScriptProfile {
  /** شمار همهٔ نویسه‌های الفبایی */
  letters: number;
  /** سهم خط عربی‌فارسی */
  arabic: number;
  /** سهم لاتین */
  latin: number;
  /** سهم سیریلیک */
  cyrillic: number;
  /** سهم عبری */
  hebrew: number;
  /** سهم بقیهٔ خط‌ها (چینی، یونانی، تایلندی، کره‌ای و…) */
  other: number;
  /** شمار نویسه‌های انحصاری عربی و فارسی — برای تفکیک عربی خالص از فارسی */
  arabicOnlyChars: number;
  persianOnlyChars: number;
}

/** نمای خط‌های متن — تابع خالص؛ فقط ۵۰۰ نویسهٔ نخست (سازگار با رفتار قبلی). */
export function scriptProfile(s: string): ScriptProfile {
  const t = (s || '').slice(0, 500);
  const chars = t.match(/\p{L}/gu) || [];
  let arabic = 0, latin = 0, cyrillic = 0, hebrew = 0, other = 0;
  for (const c of chars) {
    if (ARABIC_SCRIPT_RE.test(c)) arabic++;
    else if (LATIN_RE.test(c)) latin++;
    else if (CYRILLIC_RE.test(c)) cyrillic++;
    else if (HEBREW_RE.test(c)) hebrew++;
    else other++;
  }
  return {
    letters: chars.length,
    arabic,
    latin,
    cyrillic,
    hebrew,
    other,
    arabicOnlyChars: (t.match(ARABIC_ONLY_RE) || []).length,
    persianOnlyChars: (t.match(PERSIAN_ONLY_RE) || []).length,
  };
}

/** متن بدون نویسهٔ الفبایی؟ (فقط نشانه/عدد/فاصله) — نه فارسی است نه خارجی؛ ترجمه نمی‌خواهد */
export function hasNoLetters(s: string): boolean {
  return scriptProfile(s).letters === 0;
}

/**
 * آیا این متن غیرفارسی است و باید ترجمه شود؟ — دروازهٔ قطعی و بدون مدل.
 * تضمین خواستهٔ کاربر: «هیچ خبر/توییت غیرفارسی بدون ترجمه به بله نمی‌رود» — این بار
 * برای همهٔ خط‌های جهان، نه فقط لاتین/سیریلیک/عربی.
 * قواعد (به‌ترتیب):
 *  ۱) سهم لاتین > ۳۵٪ → انگلیسی/فرانسه/… (متن فارسی با برند لاتین کوتاه می‌گذرد)
 *  ۲) سهم سیریلیک > ۲۰٪ → روسی/اوکراینی/…
 *  ۳) سهم خط‌های غیرِ {عربی‌فارسی، لاتین، سیریلیک} > ۱۰٪ → عبری/چینی/یونانی/… —
 *     متن فارسی هرگز طبیعتاً این خط‌ها را ندارد؛ ۱۰٪ برای نقل‌قول کوتاهِ یک واژه بی‌گانه جا می‌گذارد
 *  ۴) عربیِ خالص (نویسه‌های انحصاری عربی ≥ ۲، هیچ نویسهٔ انحصاری فارسی، بلند) → ترجمه
 *  ۵) غیر این → فارسی تلقی می‌شود
 */
export function needsTranslationLang(s: string): boolean {
  const p = scriptProfile(s);
  if (p.letters === 0) return false;
  if (p.latin / p.letters > 0.35) return true;
  if (p.cyrillic / p.letters > 0.2) return true;
  if ((p.hebrew + p.other) / p.letters > 0.1) return true;
  if (p.arabicOnlyChars >= 2 && p.persianOnlyChars === 0 && p.letters > 40) return true;
  return false;
}

/** متن عربیِ خالص است؟ (عربی بدون هیچ نویسهٔ انحصاری فارسی و با نشانگرهای عربی) — برای گارد خروجی مدل */
export function isPureArabic(s: string): boolean {
  const p = scriptProfile(s);
  if (p.letters === 0) return false;
  // عربی غالب ولی اصلاً لاتین/عبری/… ندارد و نشانگر عربی دارد و فارسی‌نشانه ندارد
  if (p.latin + p.cyrillic + p.hebrew + p.other > 0) return false;
  return p.arabicOnlyChars >= 2 && p.persianOnlyChars === 0 && p.letters > 40;
}

/** آیا خروجی مدل فارسیِ قابل ارسال است؟ (سهم خط عربی‌فارسی ≥ ۵۰٪ از نویسه‌ها + عربی خالص نباشد) */
export function isPersianEnough(s: string): boolean {
  const p = scriptProfile(s);
  if (p.letters === 0) return false;
  if (p.arabic / p.letters < 0.5) return false;
  if (isPureArabic(s)) return false;
  return true;
}

/** برش متن بلند در «مرز جمله» — نقد سخت‌گیرانهٔ ۲۱ نوامبر: چهار اعتبارسنج تحلیل
 *  (ساعتی/دیجست/ژئو/شبانه) متنِ بلندتر از سقف را میان‌جمله با «\n…» می‌برید —
 *  خلاف خواستهٔ بارز کاربر («دیگه … نیاد»). اینجا: آخرین پایانِ جملهٔ کامل درون سقف
 *  (نقطه/؟/!/سه‌نقطه که بعدش فاصله یا پایان بیاید)؛ نبود → مرز واژه + «…» (سپر آخر
 *  فقط برای متنِ بی‌هر مرز). خروجی هرگز میان‌جمله تمام نمی‌شود. تابع خالص. */
export function cutAtSentence(text: string, maxLen: number): string {
  const t = (text || '').trim();
  if (t.length <= maxLen) return t;
  const win = t.slice(0, maxLen);
  let cut = -1;
  const re = /[.!؟…](?=\s|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(win)) !== null) cut = m.index + 1;
  if (cut >= Math.floor(maxLen * 0.4)) return t.slice(0, cut).trimEnd();
  const sp = win.lastIndexOf(' ');
  return (sp > maxLen * 0.6 ? t.slice(0, sp) : win).trimEnd() + '…';
}

// ── ممیزی ۳۰ دسامبر ۲۰۲۶ — شکایت زندهٔ کاربر: «الآن متن توییتها رو دیدم، افتضاح بود،
//    ترجمهٔ ناقص، کلمات روسی و انگلیسی، متن توییت ناقص و…». ریشهٔ «کلمات روسی/انگلیسی»:
//    گارد دوزبانهٔ ۲۷ دسامبر فقط جملهٔ تمام‌لاتین را می‌گرفت؛ جملهٔ تمام‌سیریلیک
//    (روسی/اوکراینی — زلنسکی/مدودف) و جملهٔ تمام‌عبری/یونانی و… از همهٔ گیت‌ها رد می‌شد
//    چون سهم خطِ خارجی در کلِ متن زیر آستانهٔ needsTranslation (سیریلیک >۲۰٪) می‌ماند.
//    اینجا گاردِ «جملهٔ تمام‌بیگانه» برای «همهٔ» خط‌های غیرعربی‌فارسی تعمیم می‌یابد.
//    خالص/تست‌پذیر (tests/dec30-tweet-quality.test.ts). ──

/** جمله‌های متن — مرز . ! ؟ … ؛ و خط‌جدید. خالص. */
function splitSentences(s: string): string[] {
  return (s || '')
    .split(/(?<=[.!؟…؛])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** جمله‌ای که هیچ نویسهٔ عربی‌فارسی ندارد و ≥۳ واژهٔ لاتینِ ≥۳‌حرفی دارد؟ */
function isFullLatinSentence(sentence: string): boolean {
  if (/[\u0600-\u06FF]/.test(sentence)) return false;
  const words = sentence.match(/[A-Za-z][A-Za-z'’-]{2,}/g) || [];
  return words.length >= 3;
}

const CYRILLIC_WORD_RE = /[\u0400-\u04FF]{2,}/g;

/** جملهٔ تمام‌بیگانه؟ — هیچ نویسهٔ عربی‌فارسی ندارد و «واژه‌های بیگانه»ی کافی دارد:
 *  ≥۳ واژهٔ لاتینِ ≥۳حرفی، یا ≥۲ واژهٔ سیریلیک (روسی/اوکراینی)، یا ≥۲ واژهٔ هر خطِ دیگر
 *  (عبری/یونانی/کره‌ای/…) — واژه = توالی ≥۲ نویسهٔ آن خط. خالص. */
export function isFullForeignSentence(sentence: string): boolean {
  if (/[\u0600-\u06FF]/.test(sentence)) return false;
  if (isFullLatinSentence(sentence)) return true;
  const cyr = sentence.match(CYRILLIC_WORD_RE) || [];
  if (cyr.length >= 2) return true;
  // هر خطِ دیگر غیر از عربی‌فارسی/لاتین/سیریلیک — واژه‌های ≥۲حرفیِ همان خط
  const other = (sentence.match(/[\u0590-\u05FF\u0370-\u03FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u10A0-\u10FF\u0980-\u09FF\u0900-\u097F]{2,}/g) || []).length;
  return other >= 2;
}

/** متن دوزبانهٔ واقعی است؟ (فارسیِ چشمگیر + دُم لاتینِ جمله‌ای) — گارد پیش از ارسال */
export function hasMixedLatinSentences(s: string): boolean {
  const t = (s || '').trim();
  if (t.length < 24) return false;
  const p = scriptProfile(t);
  if (p.letters === 0) return false;
  if (p.arabic / p.letters < 0.35) return false; // اساساً فارسی نیست — دروازهٔ دیگر
  if (p.latin / p.letters < 0.08) return false; // لاتینِ معنادار ندارد (نام/تیکر کوتاه اشکال ندارد)
  return splitSentences(t).some(isFullLatinSentence);
}

/** متن فارسیِ آلوده به جمله‌های تمام‌بیگانه (لاتین/سیریلیک/عبری/…)؟ — تعمیم گارد ۲۷ دسامبر
 *  به همهٔ خط‌ها؛ آستانهٔ فارسیِ چشمگیر همان ۳۵٪ است. خالص. */
export function hasMixedForeignSentences(s: string): boolean {
  const t = (s || '').trim();
  if (t.length < 24) return false;
  const p = scriptProfile(t);
  if (p.letters === 0) return false;
  if (p.arabic / p.letters < 0.35) return false; // اساساً فارسی نیست — دروازهٔ دیگر
  return splitSentences(t).some(isFullForeignSentence);
}

/** حذف جمله‌های تمام‌لاتین از متن فارسی — نام‌ها/تیکرهای کوتاهِ داخل جمله‌های فارسی عیناً می‌مانند */
export function stripLatinSentences(s: string): string {
  const t = (s || '').trim();
  if (!t) return t;
  const kept = splitSentences(t).filter((sen) => !isFullLatinSentence(sen));
  const out = kept.join(' ').replace(/\s+/g, ' ').trim();
  return out;
}

/** حذف جمله‌های تمام‌بیگانه (لاتین/سیریلیک/عبری/…) از متن فارسی — «کلمات روسی و انگلیسی»
 *  جمله‌ای حذف می‌شوند؛ نام‌های بیگانهٔ کوتاهِ داخل جمله‌های فارسی دست‌نخورده می‌مانند. خالص. */
export function stripForeignSentences(s: string): string {
  const t = (s || '').trim();
  if (!t) return t;
  const kept = splitSentences(t).filter((sen) => !isFullForeignSentence(sen));
  const out = kept.join(' ').replace(/\s+/g, ' ').trim();
  return out;
}
