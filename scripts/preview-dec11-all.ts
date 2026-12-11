/**
 * پیش‌نمایش رندر همهٔ کارت‌های مربعی ۱۱ دسامبر — خواستهٔ «ابعاد مربعی + اینفوگرافیک پوستری».
 * خروجی: /tmp/prev/*.jpg (کوچک‌شده برای بازبینی) + PNG تمام‌مقیاس.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  makeUrgentTweetBannerSvg, type UrgentTweetBannerInput,
} from '../bot/urgent-tweet-card';
import {
  makeNewsCardSvg, makeTweetCardSvg, makeBreakingCardSvg, makeBreakingBatchSvg, makeWarBatchSvg,
  paginateNewsItemsForSquare, type NewsCardItem, type TweetCardItem, type BreakingBatchItem,
} from '../bot/news-card';
import { makeMarketCardSvg, paginateCarsForSquare, renderMarketCardPng, type MarketCardInput } from '../bot/market-card';
import { makeAssetsCardSvg, assetsSectionsOf, paginateAssetsSectionsForSquare, renderAssetsCardPng, type AssetsCardInput } from '../bot/assets-card';
import { makeWeatherCardSvg, type WeatherCardInput } from '../bot/weather-card';
import { makeFullTextCardSvg } from '../bot/fulltext-card';
import { makeAssetsChartSvg } from '../bot/assets-chart';
import { renderAnalysisCardPages, parseAnalysisSections, type AnalysisCardInput } from '../bot/analysis-card';
import { tripleDateOf } from '../bot/calendar';
import type { Quote } from '../bot/market';

const OUT = '/tmp/prev';
mkdirSync(OUT, { recursive: true });
const sharp = (await import('sharp')).default;
const DATE = tripleDateOf('2026-12-11', 'Asia/Tehran', 'umalqura');

async function saveSvg(name: string, svg: string) {
  if (!svg) { console.log(`— ${name}: SVG خالی`); return; }
  const png = await sharp(Buffer.from(svg), { density: 144 }).png().toBuffer();
  writeFileSync(`${OUT}/${name}.png`, png);
  await sharp(png).resize(520, 520, { fit: 'inside' }).jpeg({ quality: 82 }).toFile(`${OUT}/${name}.jpg`);
  const m = svg.match(/width="(\d+)" height="(\d+)"/);
  console.log(`✓ ${name} ${m?.[1]}×${m?.[2]} (${png.length}B)`);
}

// ---------- ۱. توییت فوری (تک + چند) ----------
const urgentSingle: UrgentTweetBannerInput = {
  items: [{ source: '𝕏 Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)' }],
  date: DATE,
};
const urgentMulti: UrgentTweetBannerInput = {
  items: [
    { source: '𝕏 Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)' },
    { source: '𝕏 Benjamin Netanyahu', faName: 'بنیامین نتانیاهو (نخست‌وزیر رژیم اشغالگر)' },
    { source: '𝕏 Khamenei.ir', faName: 'دفتر مقام معظم رهبری' },
    { source: '𝕏 Marco Rubio', faName: 'مارکو روبیو (وزیر خارجه آمریکا)' },
  ],
  date: DATE,
};
const { makeUrgentTweetBannerSvg } = await import('../bot/urgent-tweet-card');
await saveSvg('urgent-single', makeUrgentTweetBannerSvg(urgentSingle));
await saveSvg('urgent-multi', makeUrgentTweetBannerSvg(urgentMulti));

// ---------- ۲. بستهٔ خبری ----------
const newsItems: NewsCardItem[] = [
  { text: 'مذاکرات غیرمستقیم ایران و آمریکا در مسقط با وساطت عمان وارد مرحلهٔ تازه‌ای شد و دو طرف بر ادامهٔ گفت‌وگوها توافق کردند.', tick: true, source: 'الجزیره', section: '⚔️ جنگ و امنیت' },
  { text: 'سپاه پاسداران در رزمایش پدافندی استان بوشهر از رهگیری پهپادهای مهاجم رونمایی کرد.', tick: true, source: 'تسنیم', section: '⚔️ جنگ و امنیت' },
  { text: 'نرخ دلار در بازار آزاد تهران امروز با رشد ملایم معاملات آغاز شد و بانک مرکزی از مداخله خبر داد.', tick: false, source: 'بورس', section: '💼 اقتصاد' },
  { text: 'تیم ملی ایران در دیدار تدارکاتی با برد به راند بعد صعود کرد.', tick: false, source: 'ورزش سه', section: '⚽ ورزشی' },
  { text: 'پژوهشگران ایرانی موفق به ساخت باتری خورشیدی نسل جدید شدند.', tick: false, source: 'ایسنا', section: '🔬 علمی' },
];
const newsPages = paginateNewsItemsForSquare(newsItems);
await saveSvg('news-page1', makeNewsCardSvg({ date: DATE, items: newsPages[0]!, total: 12, moreAfter: 12 - newsPages[0]!.length, moreLabel: 'دیگر در کارت‌های بعدی', part: { no: 1, of: newsPages.length } }));

// ---------- ۳. کارت توییت عادی ----------
const twItems: TweetCardItem[] = [
  { source: '𝕏 Javad Zarif', fa: 'ترجمهٔ توییت دربارهٔ مذاکرات ایران و آمریکا و مسیر دیپلماسی که متن نسبتاً بلندی دارد و چند خط می‌شود', faName: 'محمدجواد ظریف' },
];
await saveSvg('tweet-page1', makeTweetCardSvg({ date: DATE, items: twItems }));

// ---------- ۴. فوری تک + بسته + شبانگاهی ----------
await saveSvg('breaking-single', makeBreakingCardSvg({ source: 'خبرگزاری تسنیم', text: 'پدافند هوایی کشور چند پهپاد متجاوز را در آسمان استان هرمز منهدم کرد.', date: DATE }));
const brItems: BreakingBatchItem[] = [
  { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا', text: 'نیروهای ما در حال رصد جنگنده‌ها هستند.' },
  { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شد.' },
];
await saveSvg('breaking-batch', makeBreakingBatchSvg({ items: brItems, date: DATE }));
await saveSvg('war-batch', makeWarBatchSvg({ items: brItems, date: DATE }));

// ---------- ۵. بازار خودرو ----------
const carQuotes: Quote[] = Array.from({ length: 30 }, (_, i) => ({
  key: `car:model${i}`,
  title: `خودروی آزمایشی مدل ${i}`,
  value: 150_000_000 + i * 30_000_000,
  unit: 'toman' as const,
  srcLabel: 'باما',
  emoji: '',
  officialToman: 140_000_000 + i * 30_000_000,
  changePct: Number(((i % 7) - 3).toFixed(1)),
}));
const mktInput: MarketCardInput = { date: DATE, slotLabel: 'گزارش روزانه (ساعت ۱۵)', quotes: carQuotes };
const carPages = paginateCarsForSquare(carQuotes);
const mktPng = await renderMarketCardPng({ ...mktInput, quotes: carPages[0]!, part: { no: 1, of: carPages.length }, moreHint: 9 });
if (mktPng) {
  writeFileSync(`${OUT}/market-1.png`, mktPng.png);
  await sharp(mktPng.png).resize(520, 520, { fit: 'inside' }).jpeg({ quality: 82 }).toFile(`${OUT}/market-1.jpg`);
  console.log(`✓ market-1 ${mktPng.width}×${mktPng.height}`);
}

// ---------- ۶. دارایی‌ها ----------
const assetQuotes: Quote[] = [
  { key: 'geram18', title: 'طلای ۱۸ عیار', value: 90_000_000, unit: 'toman', srcLabel: 'tgju', changePct: 0.4, emoji: '' },
  { key: 'sekee', title: 'سکهٔ بهار آزادی', value: 180_000_000, unit: 'toman', srcLabel: 'tgju', changePct: -0.2, emoji: '' },
  { key: 'usd', title: 'دلار آمریکا', value: 1_150_000, unit: 'toman', srcLabel: 'نوبیتکس', changePct: 0.1, officialToman: 1_000_000, emoji: '' },
  { key: 'tedpix', title: 'شاخص بورس', value: 2_400_000, unit: 'index', srcLabel: 'بورس', changePct: -0.8, emoji: '' },
  { key: 'btc', title: 'بیت‌کوین', value: 3_900_000_000, unit: 'toman', srcLabel: 'نوبیتکس', changePct: 1.2, emoji: '' },
  { key: 'btc_global', title: 'بیت‌کوین جهانی', value: 102_000, unit: 'usd', srcLabel: 'کوین‌گیکو', changePct: 0.9, emoji: '' },
  { key: 'oil_brent', title: 'نفت برنت', value: 74.5, unit: 'usd', srcLabel: 'market', changePct: -0.5, emoji: '' },
  { key: 'oil_wti', title: 'نفت WTI', value: 70.2, unit: 'usd', srcLabel: 'market', changePct: -0.4, emoji: '' },
];
const macro = { inflationYoy: { pct: 38.8, periodFa: 'آبان ۱۴۰۵' }, inflationMom: { pct: 2.1, periodFa: 'آبان ۱۴۰۵' }, housingTehran: { tomanPerM2: 180_000_000, periodFa: 'پاییز ۱۴۰۵' } };
const assetInput: AssetsCardInput = { date: DATE, slotLabel: 'گزارش روزانه (ساعت ۱۵)', quotes: assetQuotes, macro };
const assetSections = assetsSectionsOf(assetQuotes, macro);
const assetPages = paginateAssetsSectionsForSquare(assetSections);
for (let i = 0; i < assetPages.length; i++) {
  await saveSvg(`assets-${i + 1}`, makeAssetsCardSvg({ ...assetInput, pageSections: assetPages[i]!, part: { no: i + 1, of: assetPages.length } }));
}

// ---------- ۷. هواشناسی ----------
const hours = Array.from({ length: 12 }, (_, i) => ({
  time: `2026-12-12T${String(6 + i).padStart(2, '0')}:00`,
  hhmm: `${String(6 + i).padStart(2, '0')}:00`,
  temp: 8 + (i % 5),
  feels: 7 + (i % 5),
  precipProb: i % 30,
  windKmh: 10 + i,
  code: i % 3,
}));
const wInput: WeatherCardInput = { city: 'تهران', tomorrow: DATE, weatherHour: '21:00', hours };
await saveSvg('weather', makeWeatherCardSvg(wInput));

// ---------- ۸. متن کامل ----------
await saveSvg('fulltext', makeFullTextCardSvg({
  date: DATE,
  items: [{ source: 'رویترز', name: 'خبر اقتصادی', text: 'متن کامل خبری که از سه خط بلندتر بود و در کارت بنفش مستقل می‌آید تا هیچ بریدگی رخ ندهد.' }],
}));

// ---------- ۹. نمودار دارایی‌ها ----------
const panel = (title: string, unit: 'usd' | 'toman', pct: number) => ({
  title, unit, pct,
  values: [10, 11, 10.5, 12, 13, 12.6, 14, 13.6, 15, 15.4, 15.1, 16],
  firstDate: '2026-11-29', lastDate: '2026-12-11',
});
await saveSvg('assets-chart', makeAssetsChartSvg({ date: DATE, panels: [
  panel('نفت برنت', 'usd', -0.5), panel('بیت‌کوین جهانی', 'usd', 0.9),
  panel('طلای ۱۸ عیار', 'toman', 0.4), panel('دلار آزاد', 'toman', 0.1),
] }));

// ---------- ۱۰. تحلیل (رندر واقعی چندصفحه‌ای) ----------
const SAMPLE = `🧭 روزی از مذاکره و موشک

📌 رویدادهای کلیدی
۱. ایران و آمریکا در مسقط گفت‌وگو کردند؛ توافق در دسترس توصیف شد.
۲. حوثی‌ها یک پهپاد رهگیری کردند؛ خسارتی گزارش نشد.
۳. ارتش ایران رزمایش پدافندی را در استان بوشهر آغاز کرد.

🔍 تحلیل و پیامدها
• مسیر مسقط می‌تواند به شروع مذاکرات فنی برگردد؛ فاصلهٔ روایت دو طیف بر سر «توافق نزدیک» است.

🗞 منابع: رویترز، الجزیره، تسنیم، ایرنا`;
const parsed = parseAnalysisSections(SAMPLE);
const aInput: AnalysisCardInput = {
  headline: 'خلاصه اخبار سحرگاهی',
  date: DATE,
  analysisTitle: parsed.title,
  sections: parsed.sections.map((s) => ({ header: s.header || 'تحلیل', icon: s.icon, items: s.items.map((t, i) => ({ text: t, num: s.items.length > 1 ? String(i + 1) : undefined })) })),
};
const aCards = await renderAnalysisCardPages(aInput, { maxLinesPerItem: 4 });
for (let i = 0; i < aCards.length; i++) {
  writeFileSync(`${OUT}/analysis-${i + 1}.png`, aCards[i]!.png);
  await sharp(aCards[i]!.png).resize(520, 520, { fit: 'inside' }).jpeg({ quality: 82 }).toFile(`${OUT}/analysis-${i + 1}.jpg`);
  console.log(`✓ analysis-${i + 1} ${aCards[i]!.width}×${aCards[i]!.height}`);
}
console.log('پایان — همهٔ پیش‌نمایش‌ها در /tmp/prev');
