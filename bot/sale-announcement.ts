/**
 * اطلاعیه‌های فروش/پیش‌فروش خودرو — بازطراحی بر پایهٔ خواستهٔ کاربر (۱۹ نوامبر ۲۰۲۶):
 * «میخوام در بخش اطلاعیه فروش خودرو آدرس و اسم آخرین خودرو حذف بشه و بجاش دوتا متن زیر خبر بزاری
 *  اول لینک اون خودروسازی مرتبط با بخشنامه فروش که کاربر بعد از مطالعه اطلاعیه با زدن روی لینک
 *  بره برای خرید دوم قیمت فروش کارخانه سوم قیمت بازار آزاد اون خودرو».
 *
 * ۱) «آدرس و اسم آخرین خودرو» = امضای انتهای اطلاعیهٔ کانال «آخرین خودرو»
 *    («@akharin_khodro | Akharinkhodro.ir») و خطوط تبلیغ کانال — کامل حذف می‌شود.
 * ۲) لینک خودروساز: سامانه‌های فروش رسمیِ تأییدشده (جست‌وجوی ۱۹ نوامبر ۲۰۲۶):
 *    ایران‌خودرو esale.ikco.ir • سایپا saipa.iranecar.com • کرمان‌موتور customer.bamco.ir •
 *    مدیران‌خودرو customer.mvmco.ir • گروه بهمن bahman.ir • کوشا‌خودرو (کیا) sale.kooshakhodro.com •
 *    نیلان‌خودرو (تویوتا) app.nilankhodro.com • ایلیا ilia-auto.com/sale
 * ۳) قیمت کارخانه: عدد اعلامی در خود اطلاعیه (ریال/تومان) — نبودش صادقانه «در اطلاعیه ذکر نشده».
 * ۴) قیمت بازار آزاد: قیمت «بازار» باما برای مدل شناسایی‌شده (فقط اسلاگ‌های تأییدشده) —
 *    نبود مدل/شکست واکشی → صادقانه غایب. هیچ عدد ساختگی.
 * همهٔ توابع خالص و تست‌پذیر — واکشی زنده در bot/bot.ts.
 */

/** سامانه‌های فروش رسمی خودروسازها — به ترتیب تطبیق (برند خاص‌تر قبل از شرکت مادر) */
export interface SalePortal {
  /** کلیدواژه‌های تطبیق — روی متن نرمال‌شده (نیم‌فاصله → فاصله) */
  keys: string[];
  url: string;
  /** برچسب نمایشی خط لینک */
  label: string;
}

export const SALE_PORTALS: SalePortal[] = [
  { keys: ['کوشا خودرو', 'کوشا خودرو', 'کیا', 'اسپورتیج', 'sportage', 'k5'], url: 'https://sale.kooshakhodro.com', label: 'سامانه فروش کوشا خودرو (کیا)' },
  { keys: ['نیلان خودرو', 'نیلان خودرو', 'تویوتا', 'کرولا', 'فرانتلندر', 'لندکروز', 'toyota'], url: 'https://app.nilankhodro.com', label: 'سامانه فروش نیلان خودرو (تویوتا)' },
  { keys: ['کرمان موتور', 'کرمان موتور', 'kmc', 'جک', 'جی ای سی', 'jac'], url: 'https://customer.bamco.ir', label: 'سامانه فروش کرمان موتور' },
  { keys: ['مدیران خودرو', 'مدیران خودرو', 'ام وی ام', 'ام‌وی‌ام', 'mvm', 'فونیکس', 'fownix', 'اکستریم', 'xtrim', 'چری'], url: 'https://customer.mvmco.ir', label: 'سامانه فروش مدیران خودرو' },
  { keys: ['بهمن موتور', 'گروه بهمن', 'فیدلیتی', 'پرستیژ', 'دی‌گو', 'دیگو'], url: 'https://bahman.ir', label: 'بخش فروش گروه بهمن (بهمن موتور)' },
  { keys: ['سایپا'], url: 'https://saipa.iranecar.com', label: 'سامانه فروش سایپا' },
  { keys: ['ایلیا', 'ilia'], url: 'https://ilia-auto.com/sale', label: 'سامانه فروش صنایع خودروسازی ایلیا' },
  { keys: ['ایران خودرو', 'ایرانخودرو', 'ایران خودرو', 'پژو', 'سمند', 'تارا', 'دنا', 'پیکان', 'هاوان', 'ريرا', 'ری‌را', 'ری را'], url: 'https://esale.ikco.ir', label: 'سامانه فروش ایران‌خودرو' },
];

/** نرمال‌سازی برای تطبیق — ی/ک فارسی، حذف اعراب، نیم‌فاصله → فاصله */
export function normSaleText(s: string): string {
  return (s || '')
    .replace(/[\u064B-\u0652\u0670]/g, '')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .toLowerCase();
}

/** نخستین سامانهٔ فروش منطبق با شرکت/برند اطلاعیه — هیچ تطبیقی → null (لینک ساختگی ممنوع) */
export function matchSalePortal(text: string): SalePortal | null {
  const t = normSaleText(text);
  for (const p of SALE_PORTALS) {
    if (p.keys.some((k) => t.includes(normSaleText(k)))) return p;
  }
  return null;
}

/** مدل خودروی شناسایی‌شدهٔ اطلاعیه — فقط اسلاگ‌های بامای تأییدشده (۲۰ نوامبر ۲۰۲۶):
 *  J4 باما.ir/price/jac_j4 • SR3 باما.ir/price/kmc_sr3_1.6liter • فیدلیتی الیت ۷نفره
 *  باما.ir/price/fidelity_elite_7seater. «کرولا الیت» تویوتا است و نباید به فیدلیتی بخورد —
 *  تویوتا پیش از «الیت» چک می‌شود. مدل ناشناس → null (قیمت بازار صادقانه غایب می‌ماند). */
export interface SaleCarModel { label: string; bamaUrl: string }

export function matchSaleCarModel(text: string): SaleCarModel | null {
  const t = normSaleText(text);
  if (t.includes(normSaleText('تویوتا')) || t.includes(normSaleText('کرولا')) || t.includes(normSaleText('فرانتلندر'))) return null;
  if (t.includes(normSaleText('فیدلیتی')) || t.includes(normSaleText('الیت'))) return { label: 'فیدلیتی الیت ۷نفره', bamaUrl: 'https://bama.ir/price/fidelity_elite_7seater' };
  if (t.includes(normSaleText('sr3')) || t.includes(normSaleText('اس‌آر۳'))) return { label: 'کی ام سی SR3', bamaUrl: 'https://bama.ir/price/kmc_sr3_1.6liter' };
  if (/\bj4\b|جی ۴|جی4/.test(t)) return { label: 'جک J4', bamaUrl: 'https://bama.ir/price/jac_j4' };
  return null;
}

/** تبدیل ارقام فارسی/عربی و جداکنندهٔ فارسی به ASCII */
function priceDigits(s: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return s.replace(/[۰-۹٠-٩٬،]/g, (c) => {
    const i = fa.indexOf(c);
    if (i >= 0) return String(i);
    const j = ar.indexOf(c);
    if (j >= 0) return String(j);
    return c === '٬' || c === '،' ? ',' : c;
  });
}

/** عدد تاومنی معقول یک خودرو — ≥۱۰۰ میلیون و ≤۵۰ میلیارد */
function plausibleCarToman(v: number): boolean {
  return Number.isFinite(v) && v >= 1e8 && v <= 5e10;
}

/** قیمت فروش کارخانهٔ اعلامی در متن اطلاعیه — ممیزی ۵ دسامبر: عددِ «نزدیک‌ترین به واژهٔ کارخانه»،
 *  نه بزرگ‌ترین عدد متن (نقد ممیزی: اطلاعیه‌ای که هر دو قیمت کارخانه ۱٫۵ و بازار ۲٫۱ میلیارد
 *  را داشت، ۲٫۱ را می‌گرفت و «قیمت کارخانه» می‌نوشت!). عددِ همراهِ «کارخانه/فروش کارخانه/نمایندگی»
 *  (تا ۲۰ نویسه فاصله) اولویت دارد؛ نبود → نخستین قیمت معقول؛ نبود → null (صادقانه). تابع خالص. */
export function extractSaleFactoryPrice(text: string): number | null {
  const t = priceDigits((text || ''));
  const num = '(\\d{1,3}(?:[,]\\d{3})+|\\d{7,})';
  const unit = '\\s*(ریال|تومان)';
  const toToman = (raw: string, unit?: string): number | null => {
    const v = Number(raw.replace(/,/g, ''));
    if (!Number.isFinite(v) || v <= 0) return null;
    const toman = unit === 'ریال' ? Math.round(v / 10) : v;
    return plausibleCarToman(toman) ? toman : null;
  };
  // سه پله — نخستین تطبیقِ معقولِ هر پله برنده (ممیزی ۵ دسامبر: بزرگ‌ترینِ عدد = قیمتِ بازار
  // بود نه کارخانه؛ و عددِ برهنهٔ تلفن/تاریخ هم دیگر ردیف می‌گرفت — فقط عددِ «واحددار»):
  // ۱) عددِ چسبیده به «کارخانه/نمایندگی/فروش رسمی/قیمت اصلی|کل|قطعی» — همان قیمت کارخانه
  // ۲) عددِ چسبیده به «قیمت» ساده
  // ۳) نخستین «عدد + ریال/تومان» معقول هرجا بود (بی‌کلیدواژه)
  const tiers: RegExp[] = [
    new RegExp(`(کارخانه|نمایندگی|فروش رسمی|قیمت (?:اصلی|کل|قطعی|فروش))[^\\d]{0,24}${num}${unit}`),
    new RegExp(`قیمت[^\\d]{0,24}${num}${unit}`),
    new RegExp(`(^|\\s)${num}${unit}`),
  ];
  for (const re of tiers) {
    // در هر سه پله: گروه ۲ = عدد، گروه ۳ = واحد (پلهٔ ۳ گروه ۱ = مرز ^|فاصله)
    const m = re.exec(t);
    if (m) {
      const v = toToman(m[2]!, m[3]);
      if (v !== null) return v;
    }
  }
  return null;
}

/** پاکسازی متن اطلاعیه — حذف کامل «آدرس و اسم آخرین خودرو» (خواستهٔ ۱۹ نوامبر):
 *  امضای کانال («@akharin_khodro | Akharinkhodro.ir»)، خطوط تگ/کانال/لینک t.me و
 *  خطوط «آدرس: …» تبلیغاتی. متن اصلی اطلاعیه دست‌نخورده می‌ماند. تابع خالص تست‌پذیر. */
export function cleanSaleAnnouncementText(text: string): string {
  const lines = (text || '').split('\n');
  const kept = lines.filter((raw) => {
    const l = raw.trim();
    if (!l) return true; // خط خالی — بعداً فشرده می‌شود
    if (/^@[a-z0-9_]+/i.test(l)) return false; // امضای کانال (@akharin_khodro …)
    if (/akharinkhodro\.ir|akharin[-_ ]?khodro/i.test(l)) return false; // آدرس سایت کانال
    if (/t\.me\//i.test(l)) return false; // لینک تلگرام/کانال
    if (/^\W*(آدرس|نشانی)\s*[:：]/.test(l)) return false; // خط آدرس تبلیغاتی کانال
    if (/کانال تلگرام|کانال ما|آخرین خودرو\s*[|｜]?\s*$/i.test(l) && l.length < 80) return false; // تبلیغ کانال
    return true;
  });
  // فشردن خطوط خالی پیاپی
  const out: string[] = [];
  for (const l of kept) {
    if (!l.trim() && out.length > 0 && !out[out.length - 1]!.trim()) continue;
    out.push(l);
  }
  return out.join('\n').trim();
}

// ---------- غنی‌سازی هوشمند با AI — خواستهٔ کاربر ۲۴ نوامبر ۲۰۲۶ ----------
// «برای اطلاعیه فروش خودرو یا پیش‌فروش و ... میخوام آدرس سایت و قیمت و ... رو اگر در
//  خبر نبود با هوش مصنوعی دربیاری و داخل خبر ذکر کنی حتما».
//
// اصل آهنی حفظ می‌شود: هوش مصنوعی هرگز نشانی یا عدد نمی‌سازد — فقط از میان دو فهرستِ
// «راستی‌آزمایی‌شده» (سامانه‌های فروش با URL تأییدشده + مدل‌های بامای اسلاگ تأییدشده)
// گزینه را «انتخاب» می‌کند و قیمت را فقط از خودِ متن اطلاعیه «بیرون می‌کشد»؛ اعتبارسنجی
// سخت (تطبیق برچسب + بازهٔ معقول + حضور عدد در متن) پیش از پذیرش. پاسخ نامعتبر → همان
// پیام صادقانهٔ قبلی.

import { CAR_BAMA_MODELS, faToEnDigits } from './market';

/** کاندیداهای معتبر مدل باما برای اعلانِ AI — برچسب‌های فهرست CAR_BAMA_MODELS */
export function saleAiModelLabels(): string[] {
  return CAR_BAMA_MODELS.map((m) => m.label);
}

/** کاندیداهای معتبر خودروساز — برچسب‌های SALE_PORTALS */
export function saleAiPortalLabels(): string[] {
  return SALE_PORTALS.map((p) => p.label);
}

/** اعلان کاربر برای زنجیرهٔ AI — متن اطلاعیه + دو فهرست مجاز + قالب پاسخ JSON. خالص. */
export function buildSaleAiUserPrompt(clean: string): string {
  const portals = saleAiPortalLabels().join(' | ');
  const models = saleAiModelLabels().join(' | ');
  return [
    'متن اطلاعیهٔ فروش/پیش‌فروش خودرو زیر را تحلیل کن.',
    '',
    '---',
    clean.slice(0, 2500),
    '---',
    '',
    'وظایف:',
    '۱) خودروساز/نمایندگی فروشنده را از میان این فهرست انتخاب کن (اگر هیچ‌کدام نیست: null):',
    portals,
    '۲) مدل عرضه‌شده را از میان مدل‌های این فهرست انتخاب کن (اگر هیچ‌کدام نیست: null):',
    models,
    '۳) قیمت کارخانه‌ای که در متن اطلاعیه نوشته شده را به «تومان» عددی دربیاور (فقط از خود متن؛ فرمت‌هایی مثل «۱٬۶۱۰٬۰۰۰٬۰۰۰ ریال» یا «۱٫۶۱ میلیارد تومان» را تبدیل کن. عددی در متن نیست: null).',
    '',
    'فقط این JSON را بدون هیچ توضیحی برگردان:',
    '{"automaker": "برچسب دقیق از فهرست یا null", "model": "برچسب دقیق از فهرست یا null", "factory_price_toman": عدد یا null}',
  ].join('\n');
}

/** پرامپت سیستمی غنی‌سازی اطلاعیه — خالص */
export const SALE_AI_SYSTEM_PROMPT =
  'تو دستیار تحلیل اطلاعیه‌های فروش خودروی کانال خبری فارسی هستی. فقط از داده‌های متن و فهرست‌های مجاز استفاده می‌کنی؛ هیچ نشانی، برند، مدل یا عددی خارج از آن‌ها نمی‌سازی. پاسخ همیشه فقط JSON خالص است.';

export interface SaleAiDraft {
  automaker?: string | null;
  model?: string | null;
  factory_price_toman?: number | null;
}

/** پارس پاسخ JSON مدل — شکیبای fenced/متن اضافه. خالص تست‌پذیر؛ نامعتبر → null. */
export function parseSaleAiDraft(raw: string): SaleAiDraft | null {
  if (!raw) return null;
  const candidates: string[] = [];
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) candidates.push(fenced[1]!);
  candidates.push(raw);
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  if (s >= 0 && e > s) candidates.push(raw.slice(s, e + 1));
  for (const c of candidates) {
    try {
      const o = JSON.parse(c.trim()) as Record<string, unknown>;
      if (!o || typeof o !== 'object') continue;
      const out: SaleAiDraft = {};
      if (typeof o.automaker === 'string' && o.automaker.trim() && o.automaker.trim().toLowerCase() !== 'null') out.automaker = o.automaker.trim();
      if (typeof o.model === 'string' && o.model.trim() && o.model.trim().toLowerCase() !== 'null') out.model = o.model.trim();
      const p = Number(o.factory_price_toman);
      if (Number.isFinite(p) && p > 0) out.factory_price_toman = Math.round(p);
      return out;
    } catch { /* کاندید بعدی */ }
  }
  return null;
}

/** آیا قیمت تومنی به یکی از شکل‌های رایج در متن حضور دارد؟ (پایست‌بندی هوش مصنوعی به متن)
 *  اشکال: عدد کامل تومان یا ریال (×۱۰)، «X میلیارد»، «Y میلیون» — همیشه چسبیده به واژهٔ مقیاس.
 *  خالص تست‌پذیر. */
export function priceGroundedInText(toman: number, text: string): boolean {
  if (!Number.isFinite(toman) || toman <= 0) return false;
  // نرمال: ارقام فارسی→لاتین، اعشار ٫→.، حذف جداکنندهٔ هزارگان و فاصله‌ها
  const tn = faToEnDigits(text || '').replace(/٫/g, '.').replace(/[٬,\u200c]/g, '');
  // ممیزی ۵ دسامبر — تطبیق «توکنِ عددی» (نه زیررشتهٔ ارقام‌چسبیده: «100000000» ⊂ «1100000000»
  // بود و قیمتِ ساختگی پاسِ گارد می‌شد). توکن = دنبالهٔ رقم/نقطه با مرز غیررقمی دو طرف.
  const numTokens: string[] = (tn.match(/\d+(?:\.\d+)?/g) || []);
  const hasToken = (v: number): boolean => numTokens.includes(String(Math.round(v)));
  if (hasToken(toman)) return true; // عدد کامل تومانی
  if (hasToken(toman * 10)) return true; // عدد کامل ریالی
  if (toman >= 1e9 && tn.includes('میلیارد')) {
    const b = Math.round((toman / 1e9) * 100) / 100; // «1.61»
    if (new RegExp(`${String(b).replace('.', '\\.')}\\s*میلیارد`).test(tn)) return true;
  }
  if (toman >= 1e6 && tn.includes('میلیون')) {
    const m = Math.round(toman / 1e6);
    if (new RegExp(`${m}\\s*میلیون`).test(tn)) return true;
  }
  return false;
}

export interface SaleAiFill {
  /** سامانهٔ فروش تأییدشده — همیشه URL از فهرست خودمان */
  portal?: SalePortal;
  /** مدل بامای تأییدشده — همیشه اسلاگ از فهرست خودمان */
  model?: { label: string; bamaUrl: string };
  /** قیمت کارخانه — فقط اگر در متن اطلاعیه حضور داشته باشد */
  factoryToman?: number;
}

/** اعتبارسنجی سخت پاسخ AI — برچسب باید با فهرست‌های تأییدشده تطبیق شود؛ قیمت باید
 *  معقول و «در متن» باشد. هر فیلد نامعتبر ساکت حذف می‌شود (نه خطا، نه ساختگی). خالص. */
export function resolveSaleAiDraft(draft: SaleAiDraft | null, clean: string): SaleAiFill {
  const out: SaleAiFill = {};
  if (!draft) return out;
  if (draft.automaker) {
    const t = normSaleText(draft.automaker);
    // ممیزی ۵ دسامبر — فقط تطبیق «دقیق»: تطبیق زیررشته‌ای هر دو سو بسته شد — «سامانه فروش» ⊂
    // «سامانه فروش کوشا خودرو (کیا)» بود و لینک کیا به هر اطلاعیه‌ای می‌چسبید؛ «کی ام سی» ⊂
    // «کی ام سی SR3» هم همین — مدل اشتباه، قیمت بازار اشتباه. پاسخ عمومی AI = بی‌لینک صادقانه.
    const hit = SALE_PORTALS.find((p) => normSaleText(p.label) === t);
    if (hit) out.portal = hit;
  }
  if (draft.model) {
    const t = normSaleText(draft.model);
    const hit = CAR_BAMA_MODELS.find((m) => normSaleText(m.label) === t);
    if (hit) out.model = { label: hit.label, bamaUrl: hit.url };
  }
  if (draft.factory_price_toman && draft.factory_price_toman >= 1e8 && draft.factory_price_toman <= 5e10 && priceGroundedInText(draft.factory_price_toman, clean)) {
    out.factoryToman = draft.factory_price_toman;
  }
  return out;
}
