/**
 * تست‌های چارت‌های روزانه بازار — خواستهٔ کاربر ۱۳ نوامبر ۲۰۲۶:
 * «زیر قیمت‌ها چهار عکس از چارت خطی و روزانهٔ قیمت بیت‌کوین، دلار، نفت و هم‌وزن بورس».
 * پارسرها با فیکسچر واقعی منابع (tgju/CoinGecko/Binance/stooq/Yahoo/tsetmc) آزموده می‌شوند.
 * اجرا: bun test tests/market-chart.test.ts
 */
import { describe, test, expect } from 'bun:test';
import {
  cleanSeries,
  parseTgjuDailyTable,
  parseCoingeckoPrices,
  parseBinanceKlines,
  parseStooqDailyCsv,
  parseYahooDailyChart,
  parseTsetmcIndexHistory,
  pickHamvaznInsCode,
  marketChartSvg,
  faDateLabel,
  type ChartSpec,
} from '../bot/market-chart';

// فیکسچر واقعی tgju (summary-table-data/price_dollar_rl — نو به کهن؛ قیمت ریال)
const TGJU_DOLLAR = {
  data: [
    ['2,607,900', '2,589,000', '2,641,100', '2,640,700', '<span class="high" dir="ltr">41700</span>', '<span class="high" dir="ltr">1.6%</span>', '2026/11/11', '1405/08/20'],
    ['2,623,600', '2,598,600', '2,631,000', '2,620,100', '<span class="high" dir="ltr">39000</span>', '<span class="high" dir="ltr">0.9%</span>', '2026/11/10', '1405/08/19'],
    ['2,600,200', '2,580,000', '2,610,000', '2,575,000', '<span class="high" dir="ltr">31000</span>', '<span class="high" dir="ltr">0.4%</span>', '2026/11/09', '1405/08/18'],
    ['نامعتبر', '', '', '', '', '', 'نامعتبر', ''],
  ],
};

const TGJU_BRENT = {
  data: [
    ['92.0990', '90.3320', '94.5590', '92.4560', '<span class="high" dir="ltr">0.456</span>', '<span class="high" dir="ltr">0.5%</span>', '2026/11/11', '1405/08/20'],
    ['91.6400', '91.2000', '92.0100', '90.9800', '<span class="high" dir="ltr">0.312</span>', '<span class="high" dir="ltr">0.2%</span>', '2026/11/10', '1405/08/19'],
  ],
};

const COINGECKO_BTC = {
  prices: [
    [1791340800000, 82450.12],
    [1791427200000, 83115.1],
    [1791513600000, 81603.65],
    [1791600000000, 82155.53],
  ],
};

const BINANCE_BTC = [
  [1791340800000, '82450.00', '83300.00', '82000.00', '82450.00', '100', 1791427199999, 'x', 10, 'x', 'x', '0'],
  [1791427200000, '82450.10', '84100.00', '81800.00', '83115.20', '120', 1791513599999, 'x', 10, 'x', 'x', '0'],
];

const STOOQ_CSV = 'Date,Open,High,Low,Close,Volume\n2026-11-10,90.5,92.1,90.1,91.64,100000\n2026-11-11,91.0,94.6,91.9,92.099,110000';

const YAHOO_BRENT = {
  chart: {
    result: [
      {
        timestamp: [1791340800, 1791427200, 1791513600],
        indicators: { quote: [{ close: [106.65, null, 96.04] }] },
      },
    ],
  },
};

const TSETMC_HAMVAZN = {
  indexB2: [
    { dEven: 20261109, xNivInuClMresIbs: 1212340, xNivInuPhMresIbs: 1212500, xNivInuPbMresIbs: 1209800 },
    { dEven: 20261110, xNivInuClMresIbs: 1218760, xNivInuPhMresIbs: 1220000, xNivInuPbMresIbs: 1211000 },
    { dEven: 20261111, xNivInuClMresIbs: 1224990, xNivInuPhMresIbs: 1226000, xNivInuPbMresIbs: 1219000 },
  ],
};

// فیکسچر واقعی فهرست شاخص‌های تست‌مسن — متن خام (insCode ۱۷رقمی فراتر از safe-integer است)
const TSETMC_INDEX_LIST_RAW =
  '{"indexB1":[{"insCode":32097828799511390,"lVal30":"شاخص كل"},{"insCode":26398545243918119,"lVal30":"شاخص كل هم وزن"},{"insCode":99999,"lVal30":"شاخص قيمت (هم وزن)"}]}';

describe('cleanSeries — پاک‌سازی سری روزانه', () => {
  test('مرتب‌سازی کهن به نو، حذف نامعتبر/تکراری، برش ۳۰ روز آخر', () => {
    const out = cleanSeries([
      { d: '2026-11-12', v: 92 },
      { d: 'bad-date', v: 10 },
      { d: '2026-11-10', v: 0 },
      { d: '2026-11-09', v: 89.2 },
      { d: '2026-11-08', v: 88.4 },
      { d: '2026-11-11', v: 91.6 },
      { d: '2026-11-10', v: 90.5 },
      { d: '2026-11-11', v: 91.7 }, // تکراری — آخرین مقدار می‌ماند
    ]);
    expect(out).toEqual([
      { d: '2026-11-08', v: 88.4 },
      { d: '2026-11-09', v: 89.2 },
      { d: '2026-11-10', v: 90.5 },
      { d: '2026-11-11', v: 91.7 },
      { d: '2026-11-12', v: 92 },
    ]);
  });

  test('کمتر از ۵ نقطه → null (چارت ناقص هرگز)', () => {
    expect(cleanSeries([{ d: '2026-11-10', v: 1 }, { d: '2026-11-11', v: 2 }])).toBeNull();
    expect(cleanSeries([])).toBeNull();
    expect(cleanSeries(undefined as unknown as never[])).toBeNull();
  });
});

describe('پارسرهای منابع', () => {
  test('tgju — نو به کهن → کهن به نو؛ دلار ریال → تومان (÷۱۰)؛ سطر خراب حذف', () => {
    const out = parseTgjuDailyTable(TGJU_DOLLAR, true);
    expect(out).toEqual([
      { d: '2026-11-09', v: 260020 },
      { d: '2026-11-10', v: 262360 },
      { d: '2026-11-11', v: 260790 },
    ]);
  });

  test('tgju برنت — بدون تبدیل (دلار)', () => {
    const out = parseTgjuDailyTable(TGJU_BRENT);
    expect(out![0]).toEqual({ d: '2026-11-10', v: 91.64 });
    expect(out![out!.length - 1]).toEqual({ d: '2026-11-11', v: 92.099 });
  });

  test('tgju پاسخ خراب → null', () => {
    expect(parseTgjuDailyTable({})).toBeNull();
    expect(parseTgjuDailyTable(null)).toBeNull();
    expect(parseTgjuDailyTable({ data: [] })).toBeNull();
  });

  test('CoinGecko — تاریخ با منطقهٔ زمانی تهران', () => {
    const out = parseCoingeckoPrices(COINGECKO_BTC);
    expect(out!.length).toBe(4);
    expect(out![0].v).toBeCloseTo(82450.12, 2);
    expect(out![0].d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('Binance klines — close از ستون ۵', () => {
    const out = parseBinanceKlines(BINANCE_BTC);
    expect(out).toEqual([
      { d: '2026-10-07', v: 82450 },
      { d: '2026-10-08', v: 83115.2 },
    ]);
  });

  test('stooq CSV — بستهٔ روزانه', () => {
    const out = parseStooqDailyCsv(STOOQ_CSV);
    expect(out).toEqual([
      { d: '2026-11-10', v: 91.64 },
      { d: '2026-11-11', v: 92.099 },
    ]);
    expect(parseStooqDailyCsv('garbage')).toBeNull();
  });

  test('Yahoo — سطر null بسته حذف می‌شود', () => {
    const out = parseYahooDailyChart(YAHOO_BRENT);
    expect(out).toEqual([
      { d: '2026-10-07', v: 106.65 },
      { d: '2026-10-09', v: 96.04 },
    ]);
  });

  test('tsetmc indexB2 — dEven شمسی‌ریزی → ISO، مرتب کهن به نو', () => {
    const out = parseTsetmcIndexHistory(TSETMC_HAMVAZN);
    expect(out).toEqual([
      { d: '2026-11-09', v: 1212340 },
      { d: '2026-11-10', v: 1218760 },
      { d: '2026-11-11', v: 1224990 },
    ]);
  });

  test('کد شاخص هم‌وزن — از متن خام (insCode ۱۷رقمی گرد نمی‌شود)؛ بدون هاردکد', () => {
    expect(pickHamvaznInsCode(TSETMC_INDEX_LIST_RAW)).toBe('26398545243918119');
    expect(pickHamvaznInsCode('{"indexB1":[{"insCode":12345678901234,"lVal30":"شاخص کل"}]}')).toBeNull();
    expect(pickHamvaznInsCode('')).toBeNull();
  });
});

describe('faDateLabel — برچسب شمسی', () => {
  test('ISO → «روز ماه فارسی»', () => {
    const label = faDateLabel('2026-11-11');
    expect(label).toContain('آبان');
    expect(label).not.toContain('-');
  });
});

describe('marketChartSvg — ساخت SVG چارت', () => {
  const spec: ChartSpec = {
    title: 'دلار',
    unitLabel: 'تومان',
    color: '#0f766e',
    series: {
      source: 'tgju',
      points: [
        { d: '2026-10-15', v: 255000 },
        { d: '2026-10-16', v: 261500 }, // بیشینه وسط بازه — نشانگر بیشینه می‌آید
        { d: '2026-10-19', v: 254900 }, // کمینه — نشانگر کمینه می‌آید
        { d: '2026-10-20', v: 257800 },
        { d: '2026-10-21', v: 259100 },
        { d: '2026-10-22', v: 260790 },
      ],
    },
  };

  test('عنوان، واحد، منبع، بیشینه/کمینه و ارقام فارسی در SVG است', () => {
    const svg = marketChartSvg(spec);
    expect(svg).toContain('دلار — روند روزانه');
    expect(svg).toContain('تومان');
    expect(svg).toContain('منبع: tgju');
    expect(svg).toContain('بیشینه');
    expect(svg).toContain('کمینه');
    expect(svg).toContain('۲۶۱٬۵۰۰'); // بیشینه
    expect(svg).toContain('۲۵۴٬۹۰۰'); // کمینه
    expect(svg).toContain('۲۶۰٬۷۹۰'); // آخرین قیمت با رقم فارسی و جداکننده
    expect(svg).not.toContain('NaN');
    expect(svg).toContain('<polyline');
  });

  test('روند نزولی → ▼ قرمز؛ صعودی → ▲ سبز', () => {
    expect(marketChartSvg(spec)).toContain('▲');
    const down = marketChartSvg({
      ...spec,
      series: { source: 'tgju', points: spec.series.points.map((p, i) => ({ d: p.d, v: 262000 - i * 2000 })) },
    });
    expect(down).toContain('▼');
  });

  test('سری کوتاه → SVG گارد خالی (بدون خط) — تماس‌کننده پیش‌تر cleanSeries را چک می‌کند', () => {
    const empty = marketChartSvg({ ...spec, series: { ...spec.series, points: [] } });
    expect(empty).not.toContain('<polyline');
  });
});
