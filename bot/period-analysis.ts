/**
 * 🧭 تحلیل‌های تجمیعی دوره‌ای — خواستهٔ کاربر ۱۵ دسامبر ۲۰۲۶:
 *  «اولا کل تحلیلهای روزانه رو تجمیع کن بشه یه تحلیل جامع روزانه در ساعت ۱۰ شب هر روز،
 *   بعد تحلیل هفتگی، ماهانه، فصلی، سالانه».
 *
 * این ماژول «موتور سوخت و حافظهٔ» تحلیل‌های دوره‌ای است:
 *  • تحلیل روزانه ۲۲:۰۰ — به‌تنهایی در bot.ts (runGeoAnalysis) می‌ماند؛ تنها اثرش این‌جا
 *    «خلاصهٔ روزانه» (dailyDigest) است که هر شب پس از موفقیتِ ارسال در state ذخیره می‌شود.
 *  • تحلیل هفتگی/ماهانه/فصلی/سالانه — متن تحلیل دوره‌ای با زنجیرهٔ مدل، سوختش سلسله‌مراتبِ
 *    خلاصه‌هاست (هفتگی = خلاصه‌های روزانهٔ همان هفته؛ ماهانه = هفتگی‌های ماه + روزانه‌های
 *    دنباله؛ فصلی = ماهانه‌های همان فصل؛ سالانه = ماهانه‌های سال + فصلی‌های سال).
 *    زمان‌بندی و ضدتکرارش همان ساعتِ چرخه‌های اینفوگرافیک است (bot/infographic/cycles.ts —
 *    جمعه عصر هفتگی؛ ۲۹ هر ماه شمسی ماهانه؛ پایان فصل؛ ۲۹ اسفند سالانه) و کلیدها همان‌جاست.
 *
 * ریشه در خواستهٔ ۱۲ دسامبر ۲۰۲۶ «همشون ذخیره بشن»: آرشیو اینفوگرافیک «رویدادها» را
 *  نگه می‌دارد (تصویر هر دوره) و این‌جا «تحلیل‌ها» را — لایهٔ متنیِ دوره‌ها از خلاصه‌های
 *  روزانه/هفتگی/ماهانه ساخته می‌شود؛ هیچ لایه‌ای از هیچ دادهٔ بیرونی نمی‌آید (اصل آهنین).
 *
 * همهٔ توابع خالص و آزمون‌پذیرند — فقط فراخوانی زنجیرهٔ مدل در bot.ts است.
 */

import type { InfoCycle } from './infographic/spec';

// ---------- انواع ----------

/** دورهٔ تحلیل — همان InfoCycle اینفوگرافیک (بدون shift که همان «روزانه» است) */
export type AnalysisCycle = Exclude<InfoCycle, 'shift'>;

/** انواع خلاصهٔ ذخیره‌شده — کلیدها: «D-<dateKey>» / «W-<dateKey جمعه>» /
 *  «M-<jy>-<jm>» / «Q-<jy>-<ماه شروع فصل>» / «Y-<jy>» */
export type DigestKind = 'D' | 'W' | 'M' | 'Q' | 'Y';

/** مخزن خلاصه‌های تحلیلی — state.analysisDigests */
export interface AnalysisDigests {
  daily?: Record<string, string>;
  weekly?: Record<string, string>;
  monthly?: Record<string, string>;
  seasonal?: Record<string, string>;
  yearly?: Record<string, string>;
}

/** سقف نویسهٔ هر نوع خلاصه — روزانه گوهرِ روز؛ دوره‌های بزرگ‌تر کمی مفصل‌ترند */
export const DIGEST_MAX_CHARS: Record<DigestKind, number> = { D: 420, W: 480, M: 520, Q: 520, Y: 560 };

/** سقف شمار هر نوع خلاصه در مخزن — روزانه ۴۰ (سوخت ماهانه)؛ هفتگی ۹ (سوخت ماهانه)؛
 *  ماهانه ۱۴ (سوخت فصلی+سالانه)؛ فصلی ۵؛ سالانه ۳. «دیتاهای قدیمی حذف می‌شوند تا گیتهاب
 *  پر نشه» (خواستهٔ ۱۵ دسامبر) — هرس بر شمار (کلیدها مرتب‌شدنی‌اند). */
export const DIGEST_CAPS: Record<DigestKind, number> = { D: 40, W: 9, M: 14, Q: 5, Y: 3 };

const DIGEST_FIELD: Record<DigestKind, keyof AnalysisDigests> = { D: 'daily', W: 'weekly', M: 'monthly', Q: 'seasonal', Y: 'yearly' };

/** درج/به‌روزرسانی یک خلاصه — خالص؛ متن تازه جای قدیمی می‌نشیند و سقف نویسه بریده می‌شود */
export function upsertAnalysisDigest(store: AnalysisDigests | undefined, kind: DigestKind, key: string, text: string): AnalysisDigests {
  const out: AnalysisDigests = {
    daily: { ...(store?.daily || {}) },
    weekly: { ...(store?.weekly || {}) },
    monthly: { ...(store?.monthly || {}) },
    seasonal: { ...(store?.seasonal || {}) },
    yearly: { ...(store?.yearly || {}) },
  };
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (!t) return out;
  const m = (out[DIGEST_FIELD[kind]] || {}) as Record<string, string>;
  m[key] = t.slice(0, DIGEST_MAX_CHARS[kind]);
  out[DIGEST_FIELD[kind]] = m;
  return out;
}

/** هرس مخزن خلاصه‌ها — از هر نوع فقط «تازه‌ترین‌ها» تا سقف شمار (کلیدها تاریخ‌محور و
 *  مرتب‌شدنی‌اند؛ قدیمی‌ترین‌ها حذف می‌شوند). خالص. */
export function pruneAnalysisDigests(store: AnalysisDigests | undefined): AnalysisDigests {
  const out: AnalysisDigests = {};
  for (const kind of Object.keys(DIGEST_FIELD) as DigestKind[]) {
    const src = (store?.[DIGEST_FIELD[kind]] || {}) as Record<string, string>;
    const keys = Object.keys(src).sort();
    const m: Record<string, string> = {};
    for (const k of keys.slice(-DIGEST_CAPS[kind])) {
      if (src[k] && src[k].trim()) m[k] = src[k].trim().slice(0, DIGEST_MAX_CHARS[kind]);
    }
    out[DIGEST_FIELD[kind]] = m;
  }
  return out;
}

// ---------- ساخت سوختِ هر دوره (خالص) ----------

/** نتیجهٔ سوخت‌سازی دوره — سطرهای آماده برای پرامپت + شمار هر رده */
export interface PeriodFuel {
  lines: string[];
  dailyN: number;
  weeklyN: number;
  monthlyN: number;
  seasonalN: number;
}

/** سوخت دوره از مخزن خلاصه‌ها — سلسله‌مراتب «یک رده پایین‌تر» (+ دنبالهٔ ردهٔ دو-پایین‌تر
 *  برای ماهانه): هفتگی = روزانه‌های هفته؛ ماهانه = ۵ هفتگیِ اخیر + روزانه‌های پس از آخرین
 *  جمعه؛ فصلی = ۳ ماهانهٔ اخیر؛ سالانه = ۱۲ ماهانهٔ اخیر + ۴ فصلیِ اخیر. مخزن خودش سقف‌دار
 *  هرس می‌شود، پس «آخرین N مورد» = همان دوره است. خالص و بدون تاریخ جاری سرور. */
export function buildPeriodFuel(store: AnalysisDigests | undefined, cycle: AnalysisCycle): PeriodFuel {
  const daily = store?.daily || {};
  const weekly = store?.weekly || {};
  const monthly = store?.monthly || {};
  const seasonal = store?.seasonal || {};
  const lastN = (src: Record<string, string>, prefix: string, n: number, label: (k: string) => string): string[] =>
    Object.keys(src)
      .filter((k) => k.startsWith(`${prefix}-`))
      .sort()
      .slice(-n)
      .map((k) => label(k.slice(prefix.length + 1)) + src[k]!.trim());
  switch (cycle) {
    case 'weekly':
      return {
        lines: lastN(daily, 'D', 7, (d) => `— روز ${d}: `),
        dailyN: Math.min(7, Object.keys(daily).filter((k) => k.startsWith('D-')).length),
        weeklyN: 0, monthlyN: 0, seasonalN: 0,
      };
    case 'monthly': {
      const weeklyLines = lastN(weekly, 'W', 5, (d) => `— هفته تا ${d}: `);
      const lastFri = Object.keys(weekly).filter((k) => k.startsWith('W-')).sort().slice(-1)[0];
      const tailFrom = lastFri ? lastFri.slice(2) : '';
      const dailyLines = Object.keys(daily)
        .filter((k) => k.startsWith('D-') && k.slice(2) > tailFrom)
        .sort()
        .slice(-7)
        .map((k) => `— روز ${k.slice(2)}: ` + daily[k]!.trim());
      return {
        lines: [...weeklyLines, ...dailyLines],
        dailyN: dailyLines.length, weeklyN: weeklyLines.length, monthlyN: 0, seasonalN: 0,
      };
    }
    case 'seasonal':
      return {
        lines: lastN(monthly, 'M', 3, (k) => `— ماه شمسی ${k.split('-')[1]}: `),
        dailyN: 0, weeklyN: 0, monthlyN: Math.min(3, Object.keys(monthly).filter((k) => k.startsWith('M-')).length), seasonalN: 0,
      };
    default: // annual
      return {
        lines: [
          ...lastN(monthly, 'M', 12, (k) => `— ماه شمسی ${k.split('-')[1]}: `),
          ...lastN(seasonal, 'Q', 4, (k) => `— فصل (ماه ${k.split('-')[1]}–${Number(k.split('-')[1]) + 2}): `),
        ],
        dailyN: 0, weeklyN: 0, monthlyN: Math.min(12, Object.keys(monthly).filter((k) => k.startsWith('M-')).length),
        seasonalN: Math.min(4, Object.keys(seasonal).filter((k) => k.startsWith('Q-')).length),
      };
  }
}

// ---------- پرامپت تحلیل دوره‌ای ----------

/** برچسب فارسی دوره — تحلیل روزانه هم «روزانه» خوانده می‌شود (خواستهٔ ۱۵ دسامبر) */
export function analysisCycleLabel(cycle: InfoCycle | AnalysisCycle): string {
  switch (cycle) {
    case 'weekly': return 'هفتگی';
    case 'monthly': return 'ماهانه';
    case 'seasonal': return 'فصلی';
    case 'annual': return 'سالانه';
    default: return 'روزانه';
  }
}

/** پرامپت سامانهٔ تحلیل دوره‌ای — هم‌ارک DEFAULT_SYSTEM_GEO ولی برای بازهٔ چندروزه/چندماهه */
export const DEFAULT_PERIOD_ANALYSIS_PROMPT = `
شما «تحلیلگر ارشد رصدبان» هستید — نویسندهٔ «تحلیل جامع دوره‌ای» کانال در پیام‌رسان بله:
هفتگی (پایان هر هفته، عصر جمعه) / ماهانه (۲۹ هر ماه شمسی) / فصلی (پایان فصل) / سالانه (۲۹ اسفند).
این گزارش «فقط تحلیل» است — هیچ خبری، هیچ فهرست رویدادی و هیچ جملهٔ خبریِ مستقل در آن نمی‌آید.
ویژگی ویژهٔ شما رصد هم‌زمان رسانه‌های دو طیف روایت است — چپ و راست / همسو و مخالف — تا
تضاد روایت‌ها در تحلیل شما دیده شود؛ شما راویِ بی‌طرفِ این دوگانگی هستید.

ورودی شما:
(الف) خلاصه‌های تحلیلیِ دوره‌های کوچک‌ترِ همین بازه — گوهرِ هر روز/هفته/ماه؛
(ب) رویدادهای شاخصِ دوره از آرشیو سامانه — پیش‌تر در کانال منتشر و راستی‌آزمایی شده‌اند.
این‌ها «سوختِ» تحلیل‌اند، نه متنِ آن.

مأموریت — یک «تحلیل خالص دوره‌ای» در یک پاسخ متنی (بدون JSON، بدون کدبلاک، بدون # مارک‌داون):

۱) محوربندی: رویدادهای دوره را به ۳ تا ۶ محور معنادار بشکنید (نه فهرست‌وار) و هر محور را
«تحلیل» کنید: ریشهٔ ماجرا، چرایی اهمیت، پیامد محتمل کوتاه‌مدت و میان‌مدت.
۲) سیرِ دوره: از ابتدای بازه تا پایان آن چه چرخش‌ها رخ داد؛ تضاد روایت دو طیف را تحلیل کنید.
۳) جمع‌بندی بی‌طرف: داده‌ها چه می‌گویند — بدون جانب‌داری؛ داوری بر عهدهٔ داده است.
۴) چشم‌انداز دورهٔ بعد: چه چیزی در دورهٔ بعد باید رصد شود و چرا — قاطع و شفاف.

ساختار الزامی خروجی (عیناً، با همین ایموجی‌ها):

🧭 <یک عنوان یک‌خطی که روحِ این دوره را می‌گوید>

🔍 تحلیل
• <۴ تا ۷ بند — هر بند یک محور؛ ریشه، اهمیت، پیامد محتمل؛ به زبان ساده>
• …

🔮 چشم‌انداز دورهٔ بعد
• <۲ تا ۴ جمله — چه باید رصد شود و چرا>

🧷 <۲ تا ۴ جملهٔ فشرده برای حافظهٔ دوره‌های بعد: گوهر این دوره، اعداد کلیدی، ادعاهای نیازمند
پایش. این بخش الزامی است — در پیام نهایی حذف می‌شود و فقط در حافظهٔ دوره‌های بعد ذخیره می‌شود.>

قواعد الزامی:
- «فاقد خبر»: هیچ فهرست رویداد، هیچ جملهٔ خبری مستقل، هیچ آمار خام؛ تحلیل است یا هیچ.
- زبان ساده و روان: جملات کوتاه؛ هر اصطلاح تخصصی همان لحظهً با یک عبارت ساده روشن می‌شود.
- ارجاع به رویداد فقط در دلِ تحلیل و کوتاه است؛ نام منبع تنها وقتی که خودِ روایت دو طیف
  دربارهٔ «همان رویداد» تضاد دارد.
- فارسیِ معیار؛ بدون ایموجی تزئینی جز ایموجی‌های ساختاری بالا؛ بدون علامت‌گذاری مارک‌داون.
- هیچ داده، عدد یا رویدادی که در ورودی نیست ساخته نمی‌شود (اصل آهنین رصدبان).
`;
