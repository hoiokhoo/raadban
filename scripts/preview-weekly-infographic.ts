/** پیش‌نمایش اینفوگرافیک تجمیعی هفتگی — «هفته‌ای که گذشت» از آرشیو رکوردها (۱۲ دسامبر) */
import {
  composeAggregateSpec, mergeRecordsForCycle, renderInfographicPages, reportIdOf,
  cycleHeadline, cycleKeyOf, type CycleClock, type InfographicRecord,
} from '../bot/infographic';
import { writeFileSync, mkdirSync } from 'node:fs';

const themes = [
  ['حملهٔ اسرائیل به مناطق مرکزی تهران در جنگ غزه؛ رهگیری گستردهٔ موشک‌ها و خسارت محدود در چند منطقه.', 'war', 100, 4, true],
  ['شلیک به تانکر بریتانیایی در خلیج فارس؛ آتش مهار شد و خدمه سالم‌اند.', 'war', 88, 2, false],
  ['دلار در بازار آزاد تهران به ۹۲ هزار تومان رسید و بانک مرکزی مداخله کرد.', 'economy', 78, 2, false],
  ['وزیر خارجهٔ ایران در ژنو گفت به توافق هسته‌ای نزدیک هستیم و تحریم‌ها باید برداشته شوند.', 'politics', 74, 3, true],
  ['قیمت برنت پس از نشست اوپک پلاس سه درصد رشد کرد و به ۷۸ دلار رسید.', 'economy', 70, 2, true],
  ['زلزلهٔ ۵٫۱ ریشتری کرمان؛ امداد رسیده و تلفات گزارش نشده.', 'incidents', 66, 2, true],
  ['بارش سنگین برف استان‌های شمالی جادهٔ هراز را قطع کرد و راهداری هشدار سفر داد.', 'society', 60, 1, false],
  ['مدل جدید هوش مصنوعی با استدلال چندزبانه معرفی شد.', 'tech', 58, 1, false],
] as const;

const mkTop = (dayIdx: number, at: string) => themes.map(([text, cat, score, sn, v], i) => ({
  text: `${text} (روز ${String(dayIdx + 1)})`,
  cat: cat as never,
  score: score as number,
  at,
  source: i % 2 === 0 ? 'ایسنا' : 'رویترز',
  sourcesN: sn as number,
  verified: v as boolean,
}));

const mkRec = (id: string, dateKey: string, at: string, d: number, extra: Partial<InfographicRecord>): InfographicRecord => ({
  id, cycle: 'shift', key: `S-${dateKey}`, at, dateKey, jy: 1405, jm: 9, jd: d,
  label: 'صبحگاهی', headline: 'اینفوگرافیک جامع اخبار — صبحگاهی',
  outlook: ['رصد تنش هرمز و امنیت تانکرها', 'جزئیات مذاکرات ژنو', 'روند دلار پس از مداخلهٔ بانک مرکزی'],
  total: 38, kept: 9, sourcesN: 14, verifiedN: 4,
  cats: [['war', 4], ['economy', 2], ['politics', 2], ['society', 1]],
  topSources: [['ایسنا', 3], ['مهر', 2], ['رویترز', 2], ['الجزیره', 1]],
  top: [],
  ...extra,
});

const days = [
  ['2026-12-05', '2026-12-05T05:40:00.000Z', 14],
  ['2026-12-06', '2026-12-06T10:40:00.000Z', 15],
  ['2026-12-07', '2026-12-07T14:40:00.000Z', 16],
  ['2026-12-08', '2026-12-08T10:40:00.000Z', 17],
  ['2026-12-09', '2026-12-09T14:40:00.000Z', 18],
  ['2026-12-10', '2026-12-10T10:40:00.000Z', 19],
  ['2026-12-11', '2026-12-11T14:40:00.000Z', 20],
] as const;

const archive = days.map(([dk, at, jd], i) => mkRec(`RB-S-202612${String(i + 5).padStart(2, '0')}`, dk, at, jd, {
  kept: 8 - (i % 3),
  top: mkTop(i, at),
}));

const clock: CycleClock = { tehranHour: 17, dateKey: '2026-12-11', weekdayFa: 'جمعه', j: { y: 1405, m: 9, d: 20 }, jTomorrow: { y: 1405, m: 9, d: 21 } };
const corpus = mergeRecordsForCycle(archive, { cycle: 'weekly', sinceDateKey: '2026-12-05' });
console.log('ادغام:', corpus.recordsN, 'رکورد /', corpus.stories.length, 'خبر یکتا / مجموع kept:', corpus.kept);

const spec = composeAggregateSpec({
  masthead: {
    headline: cycleHeadline('weekly', clock),
    daypart: 'گزارش جامع هفتگی',
    dateLine: 'جمعه ۲۰ آذر ۱۴۰۵ • ۱۱ دسامبر ۲۰۲۶',
    timeLabel: '۱۷:۰۲',
    reportId: reportIdOf('weekly', cycleKeyOf('weekly', clock)),
    edition: 1,
    cycle: 'weekly',
  },
  corpus,
  windowLabel: 'شنبه ۱۴ آذر تا جمعه ۲۰ آذر ۱۴۰۵',
});

const pages = await renderInfographicPages(spec);
console.log('صفحات:', pages.length);
mkdirSync('/home/z/my-project/scripts/preview', { recursive: true });
pages.forEach((c, i) => {
  const p = `/home/z/my-project/scripts/preview/weekly-${i + 1}.png`;
  writeFileSync(p, c.png);
  console.log('نوشته شد:', p, `${(c.png.length / 1024).toFixed(0)}KB`);
});
