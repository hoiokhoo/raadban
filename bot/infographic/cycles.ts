/**
 * 🕐 زمان‌بندی چرخه‌های اینفوگرافیک — خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶:
 *  «همشون ذخیره بشن؛ در پایان هر هفته عصر جمعه "تحلیل جامع هفتگی با عنوان هفته‌ای که گذشت"؛
 *   در پایان هر ۲۹ هر ماه گزارش جامع ماهانه با تجمیع هفتگی‌ها؛ در پایان هر فصل گزارش جامع
 *   فصل (زمستان/بهار/...)؛ و روز ۲۹ اسفند گزارش جامع سالانه — همه به شکل اینفوگرافیکی».
 *
 * همهٔ توابع خالص‌اند — ساعت/تاریخِ تهران از فراخواننده می‌آید (CycleClock) و در آزمون‌ها
 * مصنوعی ساخته می‌شود. هیچ Date.now/Side-effectی اینجا نیست.
 *
 * قواعد موعد (همه «از عصر» — ساعت ≥۱۷ تهران؛ تلاش تا پایان همان روز ادامه دارد):
 *  weekly   : هر جمعه → «هفته‌ای که گذشت» — بازهٔ شنبه تا جمعه
 *  monthly  : روز ۲۹ هر ماه شمسی → «آذری که گذشت» (اسم ماه) — تجمیع هفتگی‌ها + نوبت‌ها
 *  seasonal : آخرین روز فصل (فردا ماهِ فصل بعد) → «زمستانی که گذشت»
 *  annual   : ۲۹ اسفند → «سالی که گذشت»
 * اولویت: سالانه > فصلی > ماهانه > هفتگی — چرخهٔ بزرگ‌تر موعدِ چرخه‌های کوچک‌ترِ همان
 * روز/دوره را هم می‌سوزاند (علامت می‌خورَند) تا جمعهٔ آخر اسفند چهار گزارش پشت‌سرهم
 * نیاید؛ سالانه همهٔ دورهٔ آن‌ها را پوشش می‌دهد (مستند در keysToMarkOnPublish).
 */
import type { InfoCycle } from './spec';
import type { CalYMD } from '../calendar';

// ---------- فصل‌ها و ماه‌های شمسی ----------

export const JALALI_MONTHS_FA = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
] as const;

/** فصل از ماه شمسی — ۱-۳ بهار / ۴-۶ تابستان / ۷-۹ پاییز / ۱۰-۱۲ زمستان. خالص. */
export function seasonOf(jm: number): { name: string; startMonth: number; months: number[] } {
  if (jm >= 1 && jm <= 3) return { name: 'بهار', startMonth: 1, months: [1, 2, 3] };
  if (jm >= 4 && jm <= 6) return { name: 'تابستان', startMonth: 4, months: [4, 5, 6] };
  if (jm >= 7 && jm <= 9) return { name: 'پاییز', startMonth: 7, months: [7, 8, 9] };
  return { name: 'زمستان', startMonth: 10, months: [10, 11, 12] };
}

// ---------- ساعتِ چرخه (از فراخواننده) ----------

/** ساعت منطقیِ زمان‌بندی — هر ۱۰ دقیقهٔ اجرای ربات یکی از این‌ها را می‌سازد */
export interface CycleClock {
  /** ساعت تهران ۰..۲۳ */
  tehranHour: number;
  /** کلید روز تهران — «2026-12-18» */
  dateKey: string;
  /** روز هفتهٔ فارسی — «جمعه» */
  weekdayFa: string;
  /** جلالیِ امروز */
  j: CalYMD;
  /** جلالیِ فردا — برای تشخیص آخرین روز فصل/سال */
  jTomorrow: CalYMD;
}

/** ساعت شروع موعد — از عصر (خواستهٔ کاربر: «عصر جمعه») */
export const CYCLE_DUE_HOUR = 20; // شامگاهی (خواستهٔ ۱۵ دسامبر: تحلیل‌های دوره‌ای هم‌راستای اسلات شب) — پنجرهٔ تلاش تا پایان روز

/** آیا امروز آخرین روز فصل است؟ — فردا ماهِ فصل بعد یا سال جدید. خالص. */
export function isSeasonEndDay(jTomorrow: CalYMD): boolean {
  return jTomorrow.m === 1 || jTomorrow.m === 4 || jTomorrow.m === 7 || jTomorrow.m === 10;
}

// ---------- کلیدهای ضدتکرار ----------

/** کلید یکتای هر چرخه در «امروزِ» ساعت داده‌شده. خالص.
 *  weekly: «W-<کلید روز جمعه>» | monthly: «M-<سال>-<ماه>» | seasonal: «Q-<سال>-<ماه آغاز فصل>» | annual: «Y-<سال>» */
export function cycleKeyOf(cycle: InfoCycle, clock: CycleClock): string {
  switch (cycle) {
    case 'annual':
      return `Y-${clock.j.y}`;
    case 'seasonal':
      return `Q-${clock.j.y}-${seasonOf(clock.j.m).startMonth}`;
    case 'monthly':
      return `M-${clock.j.y}-${clock.j.m}`;
    case 'weekly':
      return `W-${clock.dateKey}`;
    default:
      return `S-${clock.dateKey}`;
  }
}

/** موعد امروز؟ — چرخهٔ برترِ برآمده یا null. خالص.
 *  ترتیب اولویت: سالانه > فصلی > ماهانه > هفتگی؛ هر موعد فقط وقتی رسیده که هنوز
 *  منتشر/علامت نشده باشد (done[cycle] !== کلید امروز). */
export function dueInfographicCycle(
  clock: CycleClock,
  done: Partial<Record<InfoCycle, string>> | undefined,
): InfoCycle | null {
  const d = done || {};
  const due = (c: InfoCycle, today: boolean): boolean => today && clock.tehranHour >= CYCLE_DUE_HOUR && d[c] !== cycleKeyOf(c, clock);
  // ۲۹ اسفند — سالانه (مستقل از کبیسه؛ خواستهٔ صریح: «روز ۲۹ اسفند هر سال»)
  if (due('annual', clock.j.m === 12 && clock.j.d === 29)) return 'annual';
  // آخرین روز فصل — فردا ماهِ فصل بعد
  if (due('seasonal', isSeasonEndDay(clock.jTomorrow))) return 'seasonal';
  // روز ۲۹ هر ماه شمسی (خواستهٔ صریح: «پایان هر ۲۹ ام هر ماه»)
  if (due('monthly', clock.j.d === 29)) return 'monthly';
  // جمعه — هفتگی
  if (due('weekly', clock.weekdayFa === 'جمعه')) return 'weekly';
  return null;
}

/** کلیدهایی که با انتشار یک چرخه علامت می‌خورند — چرخهٔ خودش + چرخه‌های کوچک‌ترِ
 *  همین دوره (سوزاندن موعد): سالانه، فصلی/ماهانه/هفتگیِ همان روز را می‌سوزاند تا در پایان
 *  اسفند سه گزارش جدا نیاید؛ فصلی، ماهانه/هفتگی را؛ ماهانه، هفتگی را. خالص. */
export function keysToMarkOnPublish(cycle: InfoCycle, clock: CycleClock): Array<[InfoCycle, string]> {
  const smaller: Record<InfoCycle, InfoCycle[]> = {
    annual: ['seasonal', 'monthly', 'weekly'],
    seasonal: ['monthly', 'weekly'],
    monthly: ['weekly'],
    weekly: [],
    shift: [],
  };
  const out: Array<[InfoCycle, string]> = [[cycle, cycleKeyOf(cycle, clock)]];
  for (const c of smaller[cycle]) out.push([c, cycleKeyOf(c, clock)]);
  return out;
}

// ---------- عنوان‌های تحریریه‌ای ----------

/** عنوان اصلی چرخه — «هفته‌ای که گذشت» / «آذری که گذشت» / «زمستانی که گذشت» / «سالی که گذشت». خالص. */
export function cycleHeadline(cycle: InfoCycle, clock: CycleClock): string {
  switch (cycle) {
    case 'weekly':
      return 'هفته‌ای که گذشت';
    case 'monthly':
      return `${JALALI_MONTHS_FA[Math.max(0, Math.min(11, clock.j.m - 1))]}ی که گذشت`;
    case 'seasonal':
      return `${seasonOf(clock.j.m).name}ی که گذشت`;
    case 'annual':
      return `سالی که گذشت — ${String(clock.j.y).replace(/\d/g, (x) => '۰۱۲۳۴۵۶۷۸۹'[Number(x)]!)}`;
    default:
      return 'اینفوگرافیک جامع اخبار';
  }
}

// ---------- بازهٔ پوشش ----------

/** شروع هفتهٔ ایرانی (شنبه) از کلید روز جاری — «شنبه ۱۴ آذر تا جمعه ۲۰ آذر». خالص.
 *  weekdayFa امروز → فاصله تا شنبه؛ جمعه (۶) → ۶ روز پیش = شنبهٔ همین هفته. */
export function weekStartOffsetDays(weekdayFa: string): number {
  const order = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  const i = order.indexOf((weekdayFa || '').trim());
  return i < 0 ? 0 : i;
}

/** بازهٔ جلالی برای فیلتر آرشیو — ماه‌های پوشش‌داده‌شدهٔ این چرخه. خالص.
 *  هفتگی: null → فیلتر تاریخ؛ بقیه: فهرست ماه‌های شمسی همان سال. */
export function jalaliMonthsOfCycle(cycle: InfoCycle, j: CalYMD): number[] | null {
  switch (cycle) {
    case 'seasonal':
      return seasonOf(j.m).months;
    case 'annual':
      return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    case 'monthly':
      return [j.m];
    default:
      return null;
  }
}
