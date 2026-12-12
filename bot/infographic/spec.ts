/**
 * 🖼 موتور اینفوگرافیک تحریریه‌ای رصدبان — مدل داده (خواستهٔ ۱۲ دسامبر ۲۰۲۶: پرامپت استادِ
 * «سامانه هوشمند تولید اینفوگرافیک خبری» + چرخه‌های تجمیعی).
 *
 * معماری جدا-پذیر (بند ۱۱ پرامپت استاد: «امکان تعویض موتور تولید تصویر، فونت، قالب،
 * رنگ‌بندی و منابع خبری بدون بازنویسی هسته»):
 *   spec.ts     ← مدل دادهٔ خالص — محتوا بی‌واسطه از قالب/موتور رندر
 *   compose.ts  ← الگوریتم گزینش/تحلیل/دسته‌بندی (خالص)
 *   design.ts   ← نظام طراحی: هویت ثابت + پالت + صحنه‌های برداری (جابه‌جاشتنی)
 *   svg.ts      ← قالب‌های صفحه (جلد/تحولات/موضوعات/داده/چشم‌انداز)
 *   render.ts   ← رندر PNG (sharp/librsvg) — سوراخ اتصال موتور رندر
 *   cycles.ts   ← زمان‌بندی چرخه‌های هفتگی/ماهانه/فصلی/سالانه
 *   archive.ts  ← آرشیو همهٔ گزارش‌ها + ادغام برای تجمیع‌ها
 *
 * بند ۶ پرامپت استاد — راهبرد تایپوگرافی فارسی: «اگر موتور تولید تصویر در نگارش فارسی
 * دقیق نیست، ابتدا تصویر پس‌زمینه و اجزای گرافیکی را بدون نوشته تولید کن و سپس متن‌ها را
 * با موتور تایپوگرافی واقعی و پشتیبانی از RTL روی تصویر قرار بده؛ این روش بر تولید
 * مستقیم متن فارسی توسط مدل تصویرساز اولویت دارد.» — همین معماری: اجزای گرافیکی
 * برداری (صحنه‌ها/نمودارها) بدون متنِ مدل، نوشته‌ها با فونت واقعی فارسی (B Nazanin /
 * Vazirmatn) و راست‌چین از سوی librsvg روی صفحه می‌نشینند. هیچ مدل تصوورسازی‌ای متن
 * فارسی نمی‌نویسد — و اشتباه نمی‌نویسد.
 */
import type { CatKey } from '../categories';
import type { CardPng } from '../news-card';

// ---------- چرخه‌های انتشار ----------

/** چرخهٔ انتشار — بند ۱۰ پرامپت استاد + خواستهٔ کاربر ۱۲ دسامبر:
 *  هفتگی عصرِ جمعه («هفته‌ای که گذشت»)، ماهانه روز ۲۹ («ماهی که گذشت»)، فصلی پایان فصل
 *  («زمستانی که گذشت»)، سالانه ۲۹ اسفند («سالی که گذشت»). */
export type InfoCycle = 'shift' | 'weekly' | 'monthly' | 'seasonal' | 'annual';

export const CYCLE_ORDER: readonly InfoCycle[] = ['shift', 'weekly', 'monthly', 'seasonal', 'annual'];

/** کد یک‌حرفی چرخه در شناسهٔ گزارش — RB-S-… / RB-W-… / RB-M-… / RB-Q-… / RB-Y-… */
export const CYCLE_CODE: Record<InfoCycle, string> = {
  shift: 'S',
  weekly: 'W',
  monthly: 'M',
  seasonal: 'Q',
  annual: 'Y',
};

/** برچسب فارسی چرخه — سربرگ گزارش‌ها */
export const CYCLE_LABEL: Record<InfoCycle, string> = {
  shift: 'نوبت خبری',
  weekly: 'گزارش جامع هفتگی',
  monthly: 'گزارش جامع ماهانه',
  seasonal: 'گزارش جامع فصل',
  annual: 'گزارش جامع سالانه',
};

// ---------- سربرگ (بخش اول ساختار استاندارد) ----------

/** سربرگ — لوگو/نام رسانه/عنوان/تاریخ/ساعت/شناسه/نسخه (بخش ۱ پرامپت استاد) */
export interface InfoMasthead {
  /** نام رسانه — «رصدبان» */
  brand: string;
  /** عنوان نوبت/گزارش — «اینفوگرافیک جامع اخبار — عصرگاهی» / «هفته‌ای که گذشت» */
  headline: string;
  /** برچسب بخش/چرخه — «عصرگاهی» / «گزارش جامع هفتگی» */
  daypart: string;
  /** خط تاریخ — «جمعه ۲۰ آذر ۱۴۰۵ • ۱۱ دسامبر ۲۰۲۶» (شمسی + میلادی — بند سربرگ) */
  dateLine: string;
  /** ساعت انتشار تهران — «۱۷:۰۲» */
  timeLabel: string;
  /** شناسهٔ گزارش برای جلوگیری از تکرار — «RB-W-20261218» */
  reportId: string;
  /** شمارهٔ نسخه/گزارش همان چرخه — ۳۸ → «نسخهٔ ۳۸» */
  edition: number;
  /** نوع چرخه */
  cycle: InfoCycle;
}

// ---------- ساختار محتوا (بخش‌های ۲ تا ۶ ساختار استاندارد) ----------

/** یک خبر برتر — بخش «مهم‌ترین تحولات» و صفحات موضوعی */
export interface InfoStory {
  /** رتبهٔ نمایش ۱-پایه */
  rank: number;
  /** تیتر کوتاه — چیده‌شده با wrapFaFull (≤۳ خط × ۴۰ نویسه) */
  headline: string[];
  /** متن خبر (برش‌خورده) — لایهٔ متنی پنل؛ اختیاری */
  body?: string;
  /** دستهٔ خبری — رنگ/صحنهٔ اختصاصی */
  cat: CatKey;
  /** امتیاز نهایی ۰..۱۰۰ */
  score: number;
  /** ساعت تهران «۱۶:۴۵» (فارسی) */
  hhmm: string;
  /** زمان ISO رویداد — سوخت آرشیو و رتبه‌بندی تجمیعی */
  at: string;
  /** منبع اصلی */
  source: string;
  /** همهٔ منابع مستقل (نوبت) — برای خط «به‌روایت» در صفحهٔ تحولات */
  sources?: string[];
  /** شمار منابع مستقل */
  sourcesN: number;
  /** تیک راستی‌آزمایی چندمنبعی */
  verified: boolean;
  /** تاریخ تهران «روز هفته + شمسی» — «پنجشنبه ۱۹ آذر» (چرخه‌های تجمیعی) */
  dayLabel?: string;
}

/** پنل «تحلیل موضوعات» — بند ۳ ساختار: تیتر تحلیلی + واقعیت‌های اصلی + پیامد */
export interface InfoTopicPanel {
  /** دستهٔ موضوع */
  cat: CatKey;
  /** عنوان فارسی دسته — «سیاست و دیپلماسی» */
  label: string;
  /** شمار رویداد موضوع در بازه */
  count: number;
  /** ۲ تا ۳ واقعیت/خبر کلیدی موضوع — خطوط کوتاه */
  facts: string[];
}

/** کاشی دادهٔ درشت — بخش «داده‌ها و اعداد مهم» */
export interface InfoKeyNumber {
  value: string;
  label: string;
}

/** نمودار توزیع دسته‌ها — میلهٔ افقی */
export interface InfoCatRow { cat: CatKey; label: string; count: number; share: number }

/** ستون ریتم بازه — ساعتی (نوبت) یا روزانه (تجمیعی) */
export interface InfoRhythmRow { label: string; count: number }

/** آمار خام گزارش — سوخت رکورد آرشیو و کپشن؛ ارقام خام (غیرفارسی‌نشده) */
export interface InfoStats {
  /** شمار همهٔ رویدادهای بازه/دوره */
  total: number;
  /** شمار خبرهای مهم (بالای آستانه) */
  kept: number;
  /** منابع مستقل بازه (نوبت) / گزارش‌های ادغام‌شده (تجمیعی) */
  sourcesN: number;
  /** توزیع دسته‌ها با شمار واقعی */
  catCounts: Array<[CatKey, number]>;
  /** منابع پرتکرار با شمار */
  topSourceCounts: Array<[string, number]>;
}

/** اینفوگرافیک کامل یک چرخه — همهٔ دادهٔ لازم برای رندر، بی‌هیچ وابستگی به رندرر */
export interface InfographicSpec {
  masthead: InfoMasthead;
  /** برچسب بازهٔ پوشش — «شنبه ۱۴ آذر تا جمعه ۲۰ آذر» / «از ۰۹:۰۰ تا ۱۷:۰۰ — ۸ ساعت» */
  windowLabel: string;
  /** عنوان تحلیلی مدل (🧭) — بنر موضوع تحلیل؛ اختیاری */
  analysisTitle?: string;
  /** نکات کلیدی این شماره — ۳ تا ۵ خط کوتاه (جلد) */
  keyPoints: string[];
  /** مهم‌ترین تحولات — رتبه‌دار، هر صفحه ۳ عدد */
  stories: InfoStory[];
  /** پنل‌های موضوعی — تا ۴ پنل، شبکهٔ ۲×۲ */
  topics: InfoTopicPanel[];
  /** کاشی‌های درشت (۴ عدد) */
  keyNumbers: InfoKeyNumber[];
  /** توزیع دسته‌ها (نمودار میله) */
  catRows: InfoCatRow[];
  /** ریتم بازه — ساعت/روز؛ خالی = حذف پنل */
  rhythm: InfoRhythmRow[];
  /** عنوان پنل ریتم — «ریتم ساعتی بازه» / «ریتم روزانهٔ هفته» */
  rhythmTitle: string;
  /** چشم‌انداز نوبت/دورهٔ بعد — ۳ تا ۵ بند (بخش پنجم) */
  outlook: string[];
  /** منابع اصلی — پایین تصویر + کپشن (بخش ششم) */
  sources: string[];
  /** وضعیت تأیید — «۶۸٪ چندمنبعی (۱۹ از ۲۸)»؛ خام برای کپشن */
  verifiedShare: number; // 0..100
  verifiedOf: number;
  verifiedTotal: number;
  /** آمار خام — سوخت رکورد آرشیو */
  stats: InfoStats;
}

// ---------- خروجی نهایی چرخه (بند ۱۰: تصویر + کپشن + شناسه) ----------

/** خروجی publishable یک چرخه — صفحات + کپشن کوتاه + رکورد آرشیو */
export interface InfographicIssue {
  cycle: InfoCycle;
  /** کلید ضدتکرار چرخه — در آرشیو و state.infographicCycles */
  key: string;
  spec: InfographicSpec;
  /** کپشن کوتاه (بند ۹.۱۰: عنوان/زمان/وضعیت تأیید/منابع — نه بازنویسی خبرها) */
  caption: string;
  /** رکورد آرشیو — پس از ارسال موفق ذخیره می‌شود */
  record: import('./archive').InfographicRecord;
}

// ---------- شناسهٔ گزارش (بند ۱۰: «شناسه گزارش برای جلوگیری از تکرار») ----------

/** شناسهٔ یکتا از نوع چرخه + کلید — «RB-W-20261218» (پیشوندِ کدِ چرخه در کلید تکرار نمی‌شود). خالص. */
export function reportIdOf(cycle: InfoCycle, key: string): string {
  const code = CYCLE_CODE[cycle];
  let k = String(key || '');
  if (k.startsWith(`${code}-`)) k = k.slice(code.length + 1);
  return `RB-${code}-${k.replace(/[^0-9A-Za-z]+/g, '')}`;
}

/** برچسب نسخه — «نسخهٔ ۳۸». خالص. */
export function editionLabel(n: number): string {
  const digits = String(Math.max(1, Math.floor(n))).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
  return `نسخهٔ ${digits}`;
}

// ---------- کپشن کوتاه (بند ۹.۱۰) ----------

/** کپشن: عنوان + تاریخ/ساعت + وضعیت تأیید + منابع + شناسه. خالص. */
export function buildIssueCaption(spec: InfographicSpec, pagesN: number): string {
  const fa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
  const lines: string[] = [
    `📊 ${spec.masthead.headline} — ${CYCLE_LABEL[spec.masthead.cycle]} «رصدبان»`,
    `🗓 ${spec.masthead.dateLine} • ساعت ${spec.masthead.timeLabel} تهران • ${fa(pagesN)} صفحه`,
  ];
  if (spec.verifiedTotal > 0) {
    const pct = `${fa(Math.round((spec.verifiedOf / spec.verifiedTotal) * 100))}٪`;
    lines.push(`✅ وضعیت تأیید: ${fa(spec.verifiedOf)} از ${fa(spec.verifiedTotal)} خبرِ منتخب چندمنبعی (${pct})`);
  }
  if (spec.sources.length > 0) lines.push(`🗞 منابع اصلی: ${spec.sources.slice(0, 6).join('، ')}`);
  lines.push(`🧷 شناسهٔ گزارش: ${spec.masthead.reportId} • ${editionLabel(spec.masthead.edition)}`);
  return lines.join('\n');
}

// ---------- نوع کمکی رندر ----------

export type { CardPng };
