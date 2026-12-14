/**
 * موتور اینفوگرافیک تحریریه‌ای — پرامپت استاد ۱۲ دسامبر (عصر):
 * «سامانهٔ هوشمند تولید اینفوگرافیک خبری» + خواسته‌های چرخه‌ای کاربر:
 *  «همشون ذخیره بشن؛ عصر جمعهٔ هر هفته "هفته‌ای که گذشت"؛ پایان هر ۲۹ ماه با تجمیع
 *   هفتکی‌ها گزارش ماهانه؛ پایان هر فصل گزارش جامع فصل؛ روز ۲۹ اسفند گزارش سالانه».
 *
 * آزمون‌ها (همهٔ لایه‌های bot/infographic):
 *  ۱) spec — شناسهٔ گزارش، نسخه، کپشن کوتاه (بند ۹.۱۰)
 *  ۲) cycles — موعدِ چرخه‌ها، کلید ضدتکرار، سوزاندن موعد، عنوان‌های «…ی که گذشت»
 *  ۳) archive — ذخیره/هرس/ادغام رکوردها (تجمیع هفتکی‌ها → ماهانه)
 *  ۴) compose — ترکیب نوبت/تجمیعی: نکات کلیدی، موضوعات، چشم‌انداز، وضعیت تأیید
 *  ۵) svg — صفحات شش‌بخشی عمودی ۴:۵، شماره‌گذاری پیوسته، شناسه در پانوشت همهٔ صفحات
 *  ۶) render — PNG همه-یا-هیچ
 */
import { describe, expect, test } from 'bun:test';
import {
  buildIssueCaption, editionLabel, reportIdOf, CYCLE_LABEL,
  type InfoCycle, type InfographicSpec, type InfoStory,
} from '../bot/infographic/spec';
import {
  dueInfographicCycle, cycleKeyOf, keysToMarkOnPublish, cycleHeadline,
  weekStartOffsetDays, jalaliMonthsOfCycle, seasonOf, isSeasonEndDay,
  type CycleClock,
} from '../bot/infographic/cycles';
import {
  appendInfographicRecord, nextEditionOf, mergeRecordsForCycle, trimInfographicArchive,
  type InfographicRecord,
} from '../bot/infographic/archive';
import {
  composeShiftSpec, composeAggregateSpec, buildIssueRecord, factLine, pickOutlookLines,
  fallbackOutlook, keyPointsFromStories, storiesFromArchive, topicPanelsFromStories,
  verifiedOfStories, SHIFT_MAX_STORIES, AGG_MAX_STORIES,
  type ComposeMasthead,
} from '../bot/infographic/compose';
import { paginateSpecSvg, storyRowHeight } from '../bot/infographic/svg';
import { renderInfographicPages } from '../bot/infographic/render';
import type { DigestEvent } from '../bot/digest-infographic';

// ---------- ورودی نمونه — بازهٔ ۱۱ دسامبر ۰۹:۰۰ تا ۱۷:۳۰ تهران ----------

const SINCE = Date.parse('2026-12-11T05:30:00Z');
const UNTIL = Date.parse('2026-12-11T14:00:00Z');
const atAfter = (m: number) => new Date(SINCE + m * 60_000).toISOString();

const war = 'حملهٔ اسرائیل به تهران در جنگ غزه؛ نیروهای دفاعی ایران موشک‌های مقاصد را رهگیری کردند و خسارت گزارش شد.';
const economy = 'دلار در بازار آزاد تهران به ۹۲ هزار تومان رسید و بانک مرکزی مداخله کرد؛ اقتصاد ایران تحت فشار تحریم است.';

const sampleItems = (): DigestEvent[] => [
  { text: war, source: 'ایسنا', sources: ['ایسنا', 'مهر', 'خبرآنلاین'], at: atAfter(10), verified: true },
  { text: economy, source: 'تجارت‌نیوز', sources: ['تجارت‌نیوز'], at: atAfter(40) },
  { text: 'تیم ملی فوتبال ایران در بازی رفت جام جهانی پیروز شد و هواداران جشن گرفتند.', source: 'ورزش‌سه', at: atAfter(95) },
  { text: 'زلزلهٔ ۵٫۱ ریشتری در استان کرمان احساس شد؛ امداد و نجات به منطقه رسید.', source: 'ایرنا', sources: ['ایرنا', 'ایلنا'], at: atAfter(200), verified: true },
  { text: 'سند چشم‌انداز اقتصادی ایران در مجلس تصویب شد و رئیس‌جمهور امضا کرد.', source: 'خانهٔ ملت', at: atAfter(260) },
  { text: 'قیمت برنت در بازارهای جهانی بعد از نشست اوپک پلاس سه درصد رشد کرد.', source: 'رویترز', at: atAfter(300) },
  { text: 'شرکت بزرگ فناوری مدل جدید هوش مصنوعی خود را معرفی کرد.', source: 'زومیت', at: atAfter(380) },
  { text: 'بارش سنگین برف در استان‌های شمالی باعث قطع جادهٔ هراز شد.', source: 'مهر', at: atAfter(420) },
  { text: 'بانک مرکزی اروپا نرخ بهره را ثابت نگه داشت و دربارهٔ تورم هشدار داد.', source: 'بلومبرگ', sources: ['بلومبرگ', 'رویترز'], at: atAfter(460), verified: true },
  { text: 'وزیر خارجهٔ ایران دربارهٔ مذاکرات هسته‌ای در ژنو گفت به توافق نزدیک هستیم.', source: 'ایرنا', sources: ['ایرنا', 'تسنیم', 'فارس'], at: atAfter(500), verified: true },
];

const baseMasthead = (cycle: InfoCycle, n = 1): ComposeMasthead => ({
  headline: cycle === 'shift' ? 'اینفوگرافیک جامع اخبار — عصرگاهی' : 'هفته‌ای که گذشت',
  daypart: cycle === 'shift' ? 'عصرگاهی' : CYCLE_LABEL[cycle],
  dateLine: 'جمعه ۲۰ آذر ۱۴۰۵ • ۱۱ دسامبر ۲۰۲۶',
  timeLabel: '۱۷:۰۲',
  reportId: reportIdOf(cycle, cycle === 'shift' ? 'S-2026-12-11T17:00' : cycleKeyOf(cycle, clockFriday())),
  edition: n,
  cycle,
});

const shiftSpec = () => composeShiftSpec({
  masthead: baseMasthead('shift', 38),
  items: sampleItems(),
  window: { sinceMs: SINCE, untilMs: UNTIL },
  analysisTitle: 'جنگ و دیپلماسی در یک روز — رهگیری تهران و بازارهای متلاطم',
  aiOutlook: ['رصد ادامهٔ تنش هرمز', 'جزئیات مذاکرات ژنو', 'روند دلار پس از مداخلهٔ بانک مرکزی', 'بودجهٔ نفتی اوپک پلاس'],
});

// ---------- ساعتِ زمان‌بندی نمونه ----------

/** جمعهٔ ۲۰ آذر ۱۴۰۵ (۱۱ دسامبر ۲۰۲۶) ساعت ۱۷ تهران */
function clockFriday(hour = 20): CycleClock { // ۲۰:۰۰ — CYCLE_DUE_HOUR جدید (۱۵ دسامبر)
  return {
    tehranHour: hour,
    dateKey: '2026-12-11',
    weekdayFa: 'جمعه',
    j: { y: 1405, m: 9, d: 20 },
    jTomorrow: { y: 1405, m: 9, d: 21 },
  };
}

// ---------- ۱ — spec: شناسه/نسخه/کپشن ----------

describe('۱۲ دسامبر (عصر) — شناسهٔ گزارش و کپشن کوتاه (بند ۹.۱۰)', () => {
  test('شناسه — کد چرخه + کلید؛ پیشوند تکرار نمی‌شود', () => {
    expect(reportIdOf('shift', 'S-2026-12-11T17:00')).toBe('RB-S-20261211T1700');
    expect(reportIdOf('weekly', 'W-2026-12-11')).toBe('RB-W-20261211');
    expect(reportIdOf('annual', 'Y-1405')).toBe('RB-Y-1405');
  });

  test('نسخه — رقم فارسی', () => {
    expect(editionLabel(38)).toBe('نسخهٔ ۳۸');
    expect(editionLabel(0)).toBe('نسخهٔ ۱');
  });

  test('کپشن — عنوان/تاریخ/ساعت/وضعیت تأیید/منابع/شناسه؛ بدون بازنویسی خبر', () => {
    const spec = shiftSpec();
    const cap = buildIssueCaption(spec, 7);
    expect(cap).toContain('اینفوگرافیک جامع اخبار — عصرگاهی');
    expect(cap).toContain('جمعه ۲۰ آذر ۱۴۰۵');
    expect(cap).toContain('وضعیت تأیید');
    expect(cap).toContain('منابع اصلی');
    expect(cap).toContain(`شناسهٔ گزارش: ${spec.masthead.reportId}`);
    expect(cap).toContain('نسخهٔ ۳۸');
    expect(cap.split('\n').length).toBeLessThanOrEqual(6);
    expect(cap).not.toContain(war.slice(0, 20)); // بازنویسی خبر در کپشن ممنوع
  });
});

// ---------- ۲ — cycles: موعد و کلید ----------

describe('۱۲ دسامبر (عصر) — زمان‌بندی چرخه‌های تجمیعی', () => {
  test('هفتگی — جمعه از ساعت ۱۷؛ زیر ۱۷ موعد نیست؛ کلید = کلید روز جمعه', () => {
    expect(dueInfographicCycle(clockFriday(19), {})).toBeNull(); // پیش از ساعت موعد (۲۰)
    expect(dueInfographicCycle(clockFriday(20), {})).toBe('weekly');
    expect(cycleKeyOf('weekly', clockFriday())).toBe('W-2026-12-11');
    // منتشرشده → دیگر مورد نیست
    expect(dueInfographicCycle(clockFriday(21), { weekly: 'W-2026-12-11' })).toBeNull();
    // غیرجمعه → موعد نیست
    expect(dueInfographicCycle({ ...clockFriday(), weekdayFa: 'شنبه', j: { y: 1405, m: 9, d: 14 } }, {})).toBeNull();
  });

  test('ماهانه — روز ۲۹ هر ماه شمسی؛ اولویت بر هفتگی', () => {
    // آذر ۲۹ — فردا آذر ۳۰ (پایان فصل نیست) → فقط موعد ماهانه
    const c: CycleClock = { tehranHour: 20, dateKey: '2026-12-20', weekdayFa: 'یکشنبه', j: { y: 1405, m: 9, d: 29 }, jTomorrow: { y: 1405, m: 9, d: 30 } };
    expect(dueInfographicCycle(c, {})).toBe('monthly');
    expect(cycleKeyOf('monthly', c)).toBe('M-1405-9');
    // ۲۹ِ جمعه: ماهانه برنده — سوزاندن موعد هفتگی هم‌روز
    const fri29: CycleClock = { ...c, weekdayFa: 'جمعه' };
    const marks = keysToMarkOnPublish('monthly', fri29);
    expect(marks).toContainEqual(['monthly', 'M-1405-9']);
    expect(marks).toContainEqual(['weekly', 'W-2026-12-20']);
  });

  test('فصلی — آخرین روز فصل (فردا ماه فصل بعد)', () => {
    const c: CycleClock = { tehranHour: 20, dateKey: '2026-06-21', weekdayFa: 'شنبه', j: { y: 1405, m: 3, d: 31 }, jTomorrow: { y: 1405, m: 4, d: 1 } };
    expect(isSeasonEndDay(c.jTomorrow)).toBe(true);
    expect(dueInfographicCycle(c, {})).toBe('seasonal');
    expect(cycleKeyOf('seasonal', c)).toBe('Q-1405-1');
    // وسط فصل مورد نیست
    expect(isSeasonEndDay({ y: 1405, m: 5, d: 1 })).toBe(false);
  });

  test('سالانه — ۲۹ اسفند؛ موعد فصلی/ماهانه/هفتگی همان روز را می‌سوزاند', () => {
    const c: CycleClock = { tehranHour: 20, dateKey: '2027-03-20', weekdayFa: 'جمعه', j: { y: 1405, m: 12, d: 29 }, jTomorrow: { y: 1406, m: 1, d: 1 } };
    expect(dueInfographicCycle(c, {})).toBe('annual');
    const marks = keysToMarkOnPublish('annual', c);
    expect(marks).toContainEqual(['annual', 'Y-1405']);
    expect(marks).toContainEqual(['seasonal', 'Q-1405-10']);
    expect(marks).toContainEqual(['monthly', 'M-1405-12']);
    expect(marks).toContainEqual(['weekly', 'W-2027-03-20']);
    // روز دیگر اسفند مورد نیست — نه جمعه و نه ۲۹ و نه پایان فصل
    expect(dueInfographicCycle({ ...c, weekdayFa: 'دوشنبه', j: { y: 1405, m: 12, d: 15 }, jTomorrow: { y: 1405, m: 12, d: 16 } }, {})).toBeNull();
  });

  test('عنوان‌ها — «…ی که گذشت» + فصل‌ها + بازهٔ ماه‌ها', () => {
    expect(cycleHeadline('weekly', clockFriday())).toBe('هفته‌ای که گذشت');
    expect(cycleHeadline('monthly', clockFriday())).toBe('آذری که گذشت');
    expect(cycleHeadline('seasonal', { ...clockFriday(), j: { y: 1405, m: 10, d: 29 } })).toBe('زمستانی که گذشت');
    expect(cycleHeadline('annual', { ...clockFriday(), j: { y: 1405, m: 12, d: 29 } })).toBe('سالی که گذشت — ۱۴۰۵');
    expect(seasonOf(2).name).toBe('بهار');
    expect(seasonOf(11).name).toBe('زمستان');
    expect(jalaliMonthsOfCycle('seasonal', { y: 1405, m: 11, d: 5 })).toEqual([10, 11, 12]);
    expect(jalaliMonthsOfCycle('annual', { y: 1405, m: 11, d: 5 })).toHaveLength(12);
    expect(jalaliMonthsOfCycle('weekly', { y: 1405, m: 11, d: 5 })).toBeNull();
    expect(weekStartOffsetDays('جمعه')).toBe(6);
    expect(weekStartOffsetDays('شنبه')).toBe(0);
  });
});

// ---------- ۳ — archive: ذخیره/هرس/ادغام ----------

const rec = (over: Partial<InfographicRecord>): InfographicRecord => ({
  id: 'RB-S-1', cycle: 'shift', key: 'S-2026-12-05T09:00', at: '2026-12-05T05:40:00.000Z',
  dateKey: '2026-12-05', jy: 1405, jm: 9, jd: 14,
  label: 'صبحگاهی', headline: 'اینفوگرافیک جامع اخبار — صبحگاهی',
  outlook: ['رصد مذاکرات'],
  total: 40, kept: 8, sourcesN: 12, verifiedN: 3,
  cats: [['war', 3], ['economy', 2]], topSources: [['ایسنا', 2], ['مهر', 1]],
  top: [{ text: war.slice(0, 120), cat: 'war', score: 100, at: '2026-12-05T06:00:00.000Z', source: 'ایسنا', sourcesN: 3, verified: true }],
  ...over,
});

describe('۱۲ دسامبر (عصر) — آرشیو: ذخیره/هرس/ادغام رکوردها', () => {
  test('افزودن — ضدتکرار با شناسه؛ نسخهٔ بعدی شمارش می‌شود', () => {
    const a = appendInfographicRecord([], rec({}));
    const b = appendInfographicRecord(a, rec({}));
    expect(b).toHaveLength(1); // همان شناسه → دوباره ننشیند
    expect(nextEditionOf(b, 'shift')).toBe(2);
  });

  test('هرس — نوبت ۱۳۰ روز؛ تجمیعی ۵۰۰ روز؛ سالانه همیشه', () => {
    const now = Date.parse('2026-12-11T14:00:00Z');
    const oldShift = rec({ at: '2026-04-01T00:00:00.000Z', id: 'RB-S-old' }); // ~۲۵۰ روز
    const oldWeekly = rec({ at: '2026-05-01T00:00:00.000Z', id: 'RB-W-old', cycle: 'weekly', key: 'W-2026-05-01' }); // ~۲۲۴ روز
    const oldAnnual = rec({ at: '2024-03-20T00:00:00.000Z', id: 'RB-Y-old', cycle: 'annual', key: 'Y-1403' }); // خیلی قدیمی
    const kept = trimInfographicArchive([oldShift, oldWeekly, oldAnnual], now);
    expect(kept.map((r) => r.id)).toEqual(['RB-W-old', 'RB-Y-old']); // نوبتِ کهنه رفت؛ هفتگی و سالانه ماندند
  });

  test('ادغام هفتگی — فقط نوبت‌های داخل هفته؛ ضدتکرار خبرها؛ جمع آمارها', () => {
    const list = [
      rec({ id: 'RB-S-a', key: 'S-a', at: '2026-12-05T05:40:00.000Z', dateKey: '2026-12-05', kept: 8, total: 40 }), // شنبه
      rec({ id: 'RB-S-b', key: 'S-b', at: '2026-12-10T10:10:00.000Z', dateKey: '2026-12-10', kept: 6, total: 30, top: [{ text: war.slice(0, 120), cat: 'war', score: 90, at: '2026-12-10T10:00:00.000Z', source: 'مهر', sourcesN: 2, verified: false }] }),
      rec({ id: 'RB-W-0', cycle: 'weekly', key: 'W-2026-12-04', at: '2026-12-04T14:00:00.000Z', dateKey: '2026-12-04' }), // هفتگیِ قبلی → خارج از بازه/لایه
    ];
    const m = mergeRecordsForCycle(list, { cycle: 'weekly', sinceDateKey: '2026-12-05' });
    expect(m.recordsN).toBe(2);
    expect(m.stories).toHaveLength(1); // متنِ تکرارِ war یکی شد — برترین (score ۱۰۰) ماند
    expect(m.stories[0]!.score).toBe(100);
    expect(m.total).toBe(70);
    expect(m.kept).toBe(14);
    expect(m.dayTotals).toEqual([['2026-12-05', 8], ['2026-12-10', 6]]);
    expect(m.lastRecord!.id).toBe('RB-S-b'); // آخرین رکورد = تازه‌ترین
  });

  test('ادغام ماهانه — هفتکی‌ها + نوبت‌های همان ماه شمسی؛ ماه‌های دیگر کنار', () => {
    const list = [
      rec({ id: 'RB-S-9', key: 'S-9', at: '2026-11-25T05:40:00.000Z', dateKey: '2026-11-25', jm: 9 }),
      rec({ id: 'RB-W-9', cycle: 'weekly', key: 'W-9', at: '2026-12-04T14:00:00.000Z', dateKey: '2026-12-04', jm: 9, kept: 10 }),
      rec({ id: 'RB-S-8', key: 'S-8', at: '2026-11-10T05:40:00.000Z', dateKey: '2026-11-10', jm: 8 }), // آبان — بیرون
      rec({ id: 'RB-M-8', cycle: 'monthly', key: 'M-8', at: '2026-11-19T15:00:00.000Z', dateKey: '2026-11-19', jm: 8 }), // ماهانه آبان — لایهٔ برابر، بیرون
    ];
    const m = mergeRecordsForCycle(list, { cycle: 'monthly', jy: 1405, months: [9] });
    expect(m.recordsN).toBe(2);
    expect(m.monthTotals).toEqual([[9, 18]]);
    expect(m.lastRecord!.id).toBe('RB-W-9');
  });
});

// ---------- ۴ — compose: ترکیب تحریریه‌ای ----------

describe('۱۲ دسامبر (عصر) — ترکیب نوبت: ساختار شش‌بخشی از خودِ داده', () => {
  const spec = shiftSpec();

  test('نکات کلیدی ≤۴؛ موضوعات ≤۴ با واقعیت؛ کاشی‌ها ۴؛ توزیع ≤۵؛ ریتم ساعتی', () => {
    expect(spec.keyPoints.length).toBeGreaterThan(0);
    expect(spec.keyPoints.length).toBeLessThanOrEqual(4);
    expect(spec.stories.length).toBeGreaterThan(0);
    expect(spec.stories.length).toBeLessThanOrEqual(SHIFT_MAX_STORIES);
    expect(spec.stories.every((s, i) => s.rank === i + 1)).toBe(true);
    expect(spec.topics.length).toBeGreaterThan(0);
    expect(spec.topics.length).toBeLessThanOrEqual(4);
    expect(spec.topics.every((t) => t.facts.length > 0 && t.count > 0)).toBe(true);
    expect(spec.keyNumbers).toHaveLength(4);
    expect(spec.catRows.length).toBeGreaterThan(0);
    expect(spec.catRows.length).toBeLessThanOrEqual(5);
    expect(spec.rhythm.length).toBeGreaterThan(0);
    expect(spec.outlook).toHaveLength(4); // 🔮 خودِ تحلیل
    expect(spec.sources.length).toBeGreaterThan(0);
    expect(spec.analysisTitle).toContain('جنگ و دیپلماسی');
  });

  test('وضعیت تأیید — فقط از خودِ خبرهای منتخب؛ آمار خام درست', () => {
    const v = verifiedOfStories(spec.stories);
    expect(spec.verifiedTotal).toBe(spec.stories.length);
    expect(spec.verifiedOf).toBe(v.of);
    expect(spec.verifiedShare).toBe(v.share);
    expect(spec.stats.total).toBe(sampleItems().length);
    expect(spec.stats.kept).toBeGreaterThan(0);
  });

  test('چشم‌انداز — برش/یکتاسازی/سقف؛ پشتیبان از دسته‌ها', () => {
    const long = 'روند دلار پس از مداخلهٔ بانک مرکزی و واکنش صرافی‌ها به تازگی پولی و مسیر آتی بازار در روزهای کاری پیش رو و نقش دلالان در نوسان‌های اخیر';
    const out = pickOutlookLines(['رصد هرمز', '  رصد هرمز  ', long], 2);
    expect(out).toHaveLength(2);
    expect(out[0]).toBe('رصد هرمز');
    expect(out[1]!.length).toBeLessThanOrEqual(111);
    expect(out[1]!.endsWith('…')).toBe(true);
    const fb = fallbackOutlook([{ cat: 'economy', label: 'اقتصاد و انرژی', count: 5, share: 50 }, { cat: 'war', label: 'جنگ و امنیت', count: 5, share: 50 }]);
    expect(fb[0]).toContain('اقتصاد و انرژی');
  });

  test('factLine — برش مرز واژه + سه‌نقطه؛ برچسب روز تهران', () => {
    const long = 'رصد هرمز و تنگهٔ راهبردی و ادامهٔ تنش‌های پراکنده در آب‌های شمالی خلیج فارس';
    const cut = factLine(long, 20);
    expect(cut.length).toBeLessThanOrEqual(21);
    expect(cut.endsWith('…')).toBe(true);
    expect(factLine('کوتاه', 20)).toBe('کوتاه');
    const dl = storiesFromArchive([{ text: war, cat: 'war', score: 100, at: '2026-12-10T10:00:00.000Z', source: 'ایسنا', sourcesN: 2, verified: true }])[0]!;
    expect(dl.dayLabel).toContain('پنجشنبه');
    expect(dl.dayLabel).toContain('۱۹ آذر');
  });
});

describe('۱۲ دسامبر (عصر) — ترکیب تجمیعی + رکورد آرشیو', () => {
  const list = [
    rec({ id: 'RB-S-1', key: 'S-1', at: '2026-12-05T05:40:00.000Z', dateKey: '2026-12-05' }),
    rec({ id: 'RB-S-2', key: 'S-2', at: '2026-12-06T09:40:00.000Z', dateKey: '2026-12-06', top: [{ text: economy, cat: 'economy', score: 80, at: '2026-12-06T09:00:00.000Z', source: 'تجارت‌نیوز', sourcesN: 1, verified: false }] }),
  ];
  const corpus = mergeRecordsForCycle(list, { cycle: 'weekly', sinceDateKey: '2026-12-05' });

  test('هفتگی — ریتم روزانه با نام روز؛ کاشی «گزارش تجمیع‌شده»', () => {
    const spec = composeAggregateSpec({
      masthead: baseMasthead('weekly', 3),
      corpus,
      windowLabel: 'شنبه ۱۴ آذر تا جمعه ۲۰ آذر',
    });
    expect(spec.masthead.headline).toBe('هفته‌ای که گذشت');
    expect(spec.rhythmTitle).toBe('ریتم روزانهٔ هفته');
    expect(spec.rhythm.length).toBe(2);
    expect(spec.rhythm.every((r) => ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'].includes(r.label))).toBe(true);
    expect(spec.keyNumbers.map((k) => k.label)).toContain('گزارش تجمیع‌شده');
    expect(spec.stories.length).toBeLessThanOrEqual(AGG_MAX_STORIES);
    expect(spec.stories[0]!.rank).toBe(1);
  });

  test('ماهانه — ریتم ماهانه با نام ماه شمسی', () => {
    const spec = composeAggregateSpec({
      masthead: baseMasthead('monthly', 2),
      corpus: { ...corpus, monthTotals: [[9, 18]] },
      windowLabel: 'آذر ۱۴۰۵',
      months: [9],
    });
    expect(spec.rhythmTitle).toBe('ریتم ماهانهٔ دوره');
    expect(spec.rhythm).toEqual([{ label: 'آذر', count: 18 }]);
  });

  test('رکورد — سقف خبر نوبت ۸؛ برش ۱۴۰ نویسه؛ چشم‌انداز ≤۴', () => {
    const spec = shiftSpec();
    const record = buildIssueRecord(spec, { key: 'S-2026-12-11T17:00', at: '2026-12-11T13:40:00.000Z', dateKey: '2026-12-11', jy: 1405, jm: 9, jd: 20 });
    expect(record.id).toBe(spec.masthead.reportId);
    expect(record.cycle).toBe('shift');
    expect(record.top.length).toBeLessThanOrEqual(8);
    expect(record.top.every((t) => t.text.length <= 141)).toBe(true);
    expect(record.outlook.length).toBeLessThanOrEqual(4);
    expect(record.jy).toBe(1405);
    // تجمیعی — سقف ۱۲
    const agg = buildIssueRecord(
      composeAggregateSpec({ masthead: baseMasthead('weekly', 3), corpus, windowLabel: '' }),
      { key: 'W-2026-12-11', at: '2026-12-11T14:00:00.000Z', dateKey: '2026-12-11', jy: 1405, jm: 9, jd: 20 },
    );
    expect(agg.top.length).toBeLessThanOrEqual(12);
  });
});

// ---------- ۵ — svg: صفحات شش‌بخشی ----------

describe('۱۲ دسامبر (عصر) — صفحات: جلد/تحولات/موضوعات/داده/چشم‌انداز (۴:۵)', () => {
  const spec = shiftSpec();
  const pages = paginateSpecSvg(spec);

  test('شمار صفحات = ۱ + ⌈تحولات/۳⌉ + ⌈موضوعات/۴⌉ + داده + چشم‌انداز', () => {
    const storyPages = Math.ceil(spec.stories.length / 3);
    const topicPages = Math.ceil(spec.topics.length / 4);
    expect(pages).toHaveLength(1 + storyPages + topicPages + 2);
  });

  test('همهٔ صفحات عمودی ۱۰۸۰×۱۳۵۰ با شناسه در پانوشت', () => {
    for (const svg of pages) {
      expect(svg).toMatch(/width="1080" height="1350"/);
      expect(svg).toContain(spec.masthead.reportId);
      expect(svg).toContain('رصدبان');
    }
  });

  test('ساختار شش‌گانه در صفحات حاضر است و شماره‌گذاری پیوسته', () => {
    expect(pages[0]).toContain('نکات کلیدی این شماره');
    expect(pages[0]).toContain('موضوع تحلیل');
    expect(pages[0]).toContain('در این شماره');
    expect(pages[0]).toContain('بازهٔ پوشش');
    expect(pages[1]).toContain('مهم‌ترین تحولات');
    expect(pages[1]).toContain(`صفحهٔ ${'۲'.repeat(0)}۲ از`);
    const topicsIdx = 1 + Math.ceil(spec.stories.length / 3);
    expect(pages[topicsIdx]).toContain('تحلیل موضوعات');
    expect(pages[topicsIdx]).toContain('رویداد در این دوره');
    expect(pages[topicsIdx]).toContain('تصویرسازی مفهومی'); // صداقت تصویر (بند ۵)
    expect(pages[topicsIdx + 1]).toContain('داده‌ها و اعداد مهم');
    expect(pages[topicsIdx + 1]).toContain('پررنگ‌ترین دسته‌های خبری');
    expect(pages[topicsIdx + 1]).toContain('ریتم ساعتی بازه');
    const last = pages[pages.length - 1]!;
    expect(last).toContain('چشم‌انداز دورهٔ بعد');
    expect(last).toContain('منابع اصلی این گزارش');
    expect(last).toContain('تأیید چندمنبعی');
  });

  test('موضوعات خالی — صفحهٔ موضوعات حذف می‌شود؛ صفحات بی‌پنل هم سالم', () => {
    const sparse = composeShiftSpec({
      masthead: baseMasthead('shift'),
      items: [{ text: economy, source: 'تجارت‌نیوز', at: atAfter(10) }],
      window: { sinceMs: SINCE, untilMs: UNTIL },
    });
    const p2 = paginateSpecSvg(sparse);
    expect(p2.some((s) => s.includes('تحلیل موضوعات'))).toBe(true); // یک دسته → یک پنل
    expect(p2[0]).toContain('نکات کلیدی این شماره');
  });

  test('ارتفاع ردیف با خطوط می‌رود و در صفحه جا می‌شود', () => {
    const one: InfoStory = { rank: 1, headline: [war], cat: 'war', score: 90, hhmm: '۰۹:۱۰', at: atAfter(1), source: 'ایسنا', sourcesN: 1, verified: false };
    const three: InfoStory = { ...one, headline: [war, war, war] };
    expect(storyRowHeight(three)).toBeGreaterThan(storyRowHeight(one));
    expect(storyRowHeight(three) * 3).toBeLessThan(1350);
  });
});

// ---------- ۶ — render: PNG همه-یا-هیچ ----------

describe('۱۲ دسامبر (عصر) — رندر PNG عمودی', () => {
  test('نوبت — همهٔ صفحات PNG عمودی ۴:۵ با حجم درست', async () => {
    const spec = shiftSpec();
    const cards = await renderInfographicPages(spec);
    expect(cards.length).toBeGreaterThanOrEqual(5);
    for (const c of cards) {
      expect(c.png.length).toBeGreaterThan(5000);
      expect(c.width).toBeLessThan(c.height); // عمودی (بند ۳: نسبت ۴:۵)
      expect(Math.round(c.width / c.height * 10)).toBe(8); // 3240/4050 = 0.8
    }
  }, 120_000);

  test('ورودی خالی → صفحات اسکلت صادقانه (جلد + داده + چشم‌انداز)', async () => {
    const empty = composeShiftSpec({
      masthead: baseMasthead('shift'),
      items: [],
      window: { sinceMs: SINCE, untilMs: UNTIL },
    });
    const cards = await renderInfographicPages(empty);
    expect(cards.length).toBe(3); // هیچ تحولاتی/موضوعاتی نیست — جلد/داده/چشم‌انداز
  }, 120_000);
});
