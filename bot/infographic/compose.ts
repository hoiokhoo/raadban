/**
 * 🧩 ترکیب تحریریه‌ای — چرخهٔ پردازش خبر پرامپت استاد (بند ۲): جمع‌آوری → ادغام تکراری‌ها →
 * اعتبارسنجی → تفکیک تأییدشده/ادعا → رتبه‌بندی اهمیت/اثر/فوریت → دسته‌بندی موضوعی →
 * تیتر کوتاه → استخراج اطلاعات کلیدی → چشم‌انداز. همهٔ توابع خالص‌اند؛ هیچ مدلی اینجا
 * «می‌نویسد» — هر تیتر از خودِ خبرِ تأییدشده بریده می‌شود (بند ۹.۶: «تیتر نباید از محتوای
 * واقعی خبر اغراق‌آمیزتر باشد» و ۹.۵: «خبر تأییدنشده واقعیت قطعی نمایش داده نمی‌شود» —
 * خبرِ بدون تیک چندمنبعی با برچسب تک‌منبعی می‌آید، نه با عنوان قطعی).
 *
 * دو سازنده: نوبتِ روزانه (از رویدادهای بازه) و تجمیعی (از آرشیو رکوردها — «ماهی که گذشت
 * با تجمیع هفتکی‌ها»). هر دو یک InfographicSpec خالص می‌سازند که رندر از آن می‌خواند.
 */
import {
  DIGEST_DEFAULT_THRESHOLD,
  DIGEST_MIN_KEEP,
  type DigestEvent,
  type ScoredDigestEvent,
  pickDigestEvents,
  digestCategoryBreakdown,
  digestHourlyRhythm,
  digestTopSources,
  digestSourceCount,
  digestStatTiles,
  digestWindowLabel,
  digestHeadlineLines,
  tehranHmOf,
} from '../digest-infographic';
import { CAT_LABELS, type CatKey } from '../categories';
import { stripCardEmoji } from '../news-card';
import { dateKeyOf, tripleDateOf, weekdayFaOf } from '../calendar';
import { faDigits } from '../daily';
import type { LearnedTopic } from '../news-intake';
import { CYCLE_ORDER, type InfoCycle, type InfographicSpec, type InfoStory, type InfoTopicPanel, type InfoCatRow, type InfoKeyNumber, type InfoRhythmRow } from './spec';
import { JALALI_MONTHS_FA } from './cycles';
import { INFO_RECORD_TOP_CAP, type ArchivedStory, type InfographicRecord, type MergedCorpus } from './archive';

const TZ = 'Asia/Tehran';

/** سقف خبرهای هر گزارش — نوبت ۹ (۳ صفحه×۳)؛ تجمیعی ۱۲ (۴ صفحه×۳) */
export const SHIFT_MAX_STORIES = 9;
export const AGG_MAX_STORIES = 12;
/** سقف پنل موضوعی — شبکهٔ ۲×۲ صفحهٔ موضوعات */
export const MAX_TOPIC_PANELS = 4;
/** نکات کلیدی جلد */
export const MAX_KEY_POINTS = 4;

// ---------- سربرگ ----------

/** ورودی سربرگ — از فراخواننده (تاریخ/شناسه/نسخه آماده است) */
export interface ComposeMasthead {
  headline: string;
  daypart: string;
  dateLine: string;
  timeLabel: string;
  reportId: string;
  edition: number;
  cycle: InfoCycle;
  brand?: string;
}

// ---------- برش و تیتر (بند ۶: «متن را قبل از تولید تصویر خلاصه و ویرایش کن») ----------

/** خط کوتاه از متن خبر — ایموجی کارت حذف، برش مرز واژه (نه میان‌واژه). خالص. */
export function factLine(text: string, maxChars = 76): string {
  const t = stripCardEmoji(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= maxChars) return t;
  const cut = t.slice(0, maxChars);
  const sp = cut.lastIndexOf(' ');
  return (sp > maxChars * 0.55 ? cut.slice(0, sp) : cut).trim() + '…';
}

/** «۱۹ آذر ۱۴۰۵» → «۱۹ آذر» (سال جدا می‌افتد — در خط تاریخ سربرگ هست). خالص. */
function shamsiNoYear(shamsi: string): string {
  return shamsi.replace(/\s[\u06F0-\u06F9]{4}$/, '').trim();
}

/** برچسب روزِ رویداد تهران — «پنجشنبه ۱۹ آذر» (چرخه‌های تجمیعی). خالص. */
export function dayLabelOf(iso: string): string {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '';
  const dk = dateKeyOf(t, TZ);
  const d = tripleDateOf(dk, TZ, 'umalqura');
  return `${d.weekdayFa} ${shamsiNoYear(d.shamsi)}`;
}

/** دنبالهٔ چشم‌انداز مدل (🔮) — برش ≤۱۱۰ نویسه، حداکثر n. خالص. */
export function pickOutlookLines(items: string[], max = 5): string[] {
  const out: string[] = [];
  for (const raw of items || []) {
    const line = factLine(raw, 110);
    if (line && !out.includes(line)) out.push(line);
    if (out.length >= max) break;
  }
  return out;
}

/** چشم‌انداز پشتیبان — از خودِ داده: پررنگ‌ترین دسته‌ها برای رصد دورهٔ بعد. خالص. */
export function fallbackOutlook(catRows: InfoCatRow[]): string[] {
  const top = (catRows || []).slice(0, 3).filter((r) => r.count > 0);
  if (top.length === 0) return [];
  return [`رصد ادامه‌دار: ${top.map((r) => r.label).join('، ')}`];
}

// ---------- خبرهای نمایشی ----------

/** متن پس از تیتر — لایهٔ متنی پنل بدون تکرار تیتر؛ خالی → undefined. خالص. */
function bodyAfterHeadline(text: string, headline: string[]): string | undefined {
  const body = factLine(text, 190);
  const head = (headline || []).join(' ').trim();
  if (!body || !head) return body || undefined;
  const probe = head.slice(0, 24);
  if (!body.startsWith(probe)) return body;
  const cut = body.lastIndexOf(' ', head.length + 2);
  const rest = cut > 0 ? body.slice(cut).trim() : '';
  return rest.length >= 24 ? rest : undefined;
}

/** از رویدادهای امتیازخوردهٔ نوبت — رتبه + تیتر چیده + ساعت/روز تهران. خالص. */
export function storiesFromScored(scored: ScoredDigestEvent[], max = SHIFT_MAX_STORIES): InfoStory[] {
  return (scored || []).slice(0, max).map((s, i) => {
    const headline = digestHeadlineLines(s.text, 3);
    return {
      rank: i + 1,
      headline,
      body: bodyAfterHeadline(s.text, headline),
      cat: s.cat,
      score: s.score,
      hhmm: s.hhmm || tehranHmOf(s.at || ''),
      at: s.at || '',
      source: s.source || (s.sources || [])[0] || 'رصدبان',
      sources: Array.isArray(s.sources) ? s.sources.filter((x) => x && x.trim()) : s.source ? [s.source] : [],
      sourcesN: Array.isArray(s.sources) ? new Set(s.sources.filter((x) => x && x.trim())).size : 0,
      verified: s.verified === true,
      dayLabel: undefined,
    };
  });
}

/** از خبرهای آرشیوِ ادغام‌شده (تجمیعی) — رتبه از امتیاز نهایی. خالص. */
export function storiesFromArchive(all: ArchivedStory[], max = AGG_MAX_STORIES): InfoStory[] {
  return (all || []).slice(0, max).map((s, i) => {
    const headline = digestHeadlineLines(s.text, 3);
    return {
      rank: i + 1,
      headline,
      body: bodyAfterHeadline(s.text, headline),
      cat: s.cat,
      score: s.score || 0,
      hhmm: tehranHmOf(s.at || ''),
      at: s.at || '',
      source: s.source || 'رصدبان',
      sourcesN: s.sourcesN || 0,
      verified: s.verified === true,
      dayLabel: s.at ? dayLabelOf(s.at) : undefined,
    };
  });
}

// ---------- پنل‌های موضوعی (بخش ۳ ساختار) ----------

/** پنل‌های «تحلیل موضوعات» — پررنگ‌ترین دسته‌ها؛ واقعیت‌ها = برترین خبرهای همان دسته.
 *  counts اختیاری (تجمیعی: شمار واقعی دوره؛ نوبت: از خودِ خبرها). خالص. */
export function topicPanelsFromStories(
  stories: InfoStory[],
  counts?: Array<[CatKey, number]>,
  max = MAX_TOPIC_PANELS,
): InfoTopicPanel[] {
  const byCat = new Map<CatKey, InfoStory[]>();
  for (const s of stories || []) {
    const arr = byCat.get(s.cat) || [];
    arr.push(s);
    byCat.set(s.cat, arr);
  }
  const catCount = new Map<CatKey, number>();
  if (counts && counts.length > 0) {
    for (const [c, n] of counts) if (n > 0) catCount.set(c, Math.max(n, byCat.get(c)?.length || 0));
  }
  for (const [c, arr] of byCat) catCount.set(c, Math.max(catCount.get(c) || 0, arr.length));
  const ordered = [...catCount.entries()]
    .filter(([c]) => byCat.has(c))
    .sort((a, b) => b[1] - a[1])
    .slice(0, max);
  return ordered.map(([cat, n]) => ({
    cat,
    label: stripCardEmoji(CAT_LABELS[cat] || 'سایر').trim(),
    count: n,
    facts: (byCat.get(cat) || []).slice(0, 3).map((s) => factLine(s.headline.join(' '), 74)),
  }));
}

// ---------- نکات کلیدی جلد ----------

/** «نکات کلیدی این شماره» — درشت‌ترین خبرها در یک خط. خالص. */
export function keyPointsFromStories(stories: InfoStory[], max = MAX_KEY_POINTS): string[] {
  const out: string[] = [];
  for (const s of stories || []) {
    const line = factLine(s.headline.join(' '), 68);
    if (line && !out.includes(line)) out.push(line);
    if (out.length >= max) break;
  }
  return out;
}

// ---------- نمودارها (بخش ۴ ساختار) ----------

/** توزیع دسته‌ها از شمارهای دوره — سهم گردشده. خالص. */
export function catRowsFromCounts(cats: Array<[CatKey, number]>, max = 5): InfoCatRow[] {
  const rows = (cats || []).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, max);
  const total = rows.reduce((a, [, n]) => a + n, 0);
  return rows.map(([cat, count]) => ({
    cat,
    label: stripCardEmoji(CAT_LABELS[cat] || 'سایر').trim(),
    count,
    share: total > 0 ? Math.round((count / total) * 100) : 0,
  }));
}

/** ریتم روزانه — برچسب روز هفته؛ برای هفتگی «ریتم روزانهٔ هفته». خالص. */
export function rhythmFromDayTotals(dayTotals: Array<[string, number]>, max = 7): InfoRhythmRow[] {
  return (dayTotals || []).slice(-max).map(([dateKey, n]) => ({ label: weekdayFaOf(dateKey, TZ), count: n }));
}

/** ریتم ماهانه — برچسب ماه شمسی؛ برای ماهانه/فصلی/سالانه. خالص. */
export function rhythmFromMonthTotals(monthTotals: Array<[number, number]>, months?: number[]): InfoRhythmRow[] {
  const rows = months && months.length > 0
    ? (monthTotals || []).filter(([m]) => months.includes(m))
    : monthTotals || [];
  return rows.map(([m, n]) => ({ label: JALALI_MONTHS_FA[m - 1] || String(m), count: n }));
}

// ---------- وضعیت تأیید (بند ۹.۱۰ کپشن) ----------

/** سهم تأییدِ خبرهای منتخب — فقط از خودِ صفحه‌ها؛ خالص. */
export function verifiedOfStories(stories: InfoStory[]): { of: number; total: number; share: number } {
  const total = (stories || []).length;
  const of = (stories || []).filter((s) => s.verified).length;
  return { of, total, share: total > 0 ? Math.round((of / total) * 100) : 0 };
}

// ---------- سازندهٔ نوبتِ روزانه ----------

/** ورودی composeShiftSpec */
export interface ComposeShiftInput {
  masthead: ComposeMasthead;
  /** همهٔ رویدادهای بازه (کانال + آرشیو) */
  items: DigestEvent[];
  window: { sinceMs: number; untilMs: number };
  learned?: { topics?: LearnedTopic[] } | null;
  /** عنوان تحلیلی مدل (🧭) */
  analysisTitle?: string;
  /** چشم‌انداز مدل (🔮) — رشته‌های خام */
  aiOutlook?: string[];
}

/** اینفوگرافیک یک نوبت — الگوریتم گزینش همان گیت انتشار (آستانهٔ ۵۵ + پاداش چندمنبعی)؛
 *  روزِ کم‌خبر هرگز گرسنه نمی‌ماند. خالص. */
export function composeShiftSpec(p: ComposeShiftInput): InfographicSpec {
  const picked = pickDigestEvents(p.items || [], {
    threshold: DIGEST_DEFAULT_THRESHOLD,
    minKeep: DIGEST_MIN_KEEP,
    maxStories: SHIFT_MAX_STORIES,
    learned: p.learned,
  });
  const stories = storiesFromScored(picked.top, SHIFT_MAX_STORIES);
  const kept = picked.kept;
  const catRows = digestCategoryBreakdown(kept, 5).map((r) => ({ ...r }));
  const topics = topicPanelsFromStories(stories, catRows.map((r) => [r.cat, r.count] as [CatKey, number]));
  const ver = verifiedOfStories(stories);
  const sources = digestTopSources(kept, 6).map((s) => s.name);
  const outlook = pickOutlookLines(p.aiOutlook || [], 5);
  return {
    masthead: { brand: p.masthead.brand || 'رصدبان', ...p.masthead },
    windowLabel: digestWindowLabel(p.window.sinceMs, p.window.untilMs),
    analysisTitle: p.analysisTitle ? factLine(p.analysisTitle, 96) : undefined,
    keyPoints: keyPointsFromStories(stories),
    stories,
    topics,
    keyNumbers: digestStatTiles((p.items || []).length, kept.length, new Set(kept.map((k) => k.cat)).size, digestSourceCount(kept)),
    catRows,
    rhythm: digestHourlyRhythm(p.items || [], p.window.sinceMs, p.window.untilMs),
    rhythmTitle: 'ریتم ساعتی بازه',
    outlook: outlook.length > 0 ? outlook : fallbackOutlook(catRows),
    sources,
    verifiedShare: ver.share,
    verifiedOf: ver.of,
    verifiedTotal: ver.total,
    stats: {
      total: (p.items || []).length,
      kept: kept.length,
      sourcesN: digestSourceCount(kept),
      catCounts: catRows.map((r) => [r.cat, r.count] as [CatKey, number]),
      topSourceCounts: digestTopSources(kept, 6).map((s) => [s.name, s.n] as [string, number]),
    },
  };
}

// ---------- سازندهٔ تجمیعی (هفتگی/ماهانه/فصلی/سالانه) ----------

/** ورودی composeAggregateSpec */
export interface ComposeAggregateInput {
  masthead: ComposeMasthead;
  corpus: MergedCorpus;
  /** برچسب بازه — «شنبه ۱۴ آذر تا جمعه ۲۰ آذر» */
  windowLabel: string;
  /** ماه‌های پوشش برای ریتم ماهانه (ماهانه/فصلی/سالانه)؛ خالی = هفتگی (ریتم روزانه) */
  months?: number[];
  /** عنوان تحلیلی اختیاری */
  analysisTitle?: string;
}

/** اینفوگرافیک تجمیعی — از آرشیو: نوبت‌ها + لایه‌های تجمیعی کوچک‌تر (ماهانه = هفتگی‌ها
 *  + نوبت‌ها؛ خواستهٔ کاربر: «با تجمیع هفتکی‌ها»). خالص. */
export function composeAggregateSpec(p: ComposeAggregateInput): InfographicSpec {
  const cyc = p.masthead.cycle;
  const isWeekly = cyc === 'weekly';
  const stories = storiesFromArchive(p.corpus.stories, AGG_MAX_STORIES);
  const catRows = catRowsFromCounts(p.corpus.cats, 5);
  const topics = topicPanelsFromStories(stories, p.corpus.cats.slice(0, 6));
  const ver = verifiedOfStories(stories);
  const sources = (p.corpus.topSources || []).slice(0, 6).map(([n]) => n);
  const outlook = pickOutlookLines(p.corpus.lastRecord?.outlook || [], 5);
  const rhythm = isWeekly
    ? rhythmFromDayTotals(p.corpus.dayTotals, 7)
    : rhythmFromMonthTotals(p.corpus.monthTotals, p.months);
  const keyNumbers: InfoKeyNumber[] = [
    { value: faDigits(String(Math.max(0, p.corpus.total))), label: 'رویداد دوره' },
    { value: faDigits(String(Math.max(0, p.corpus.kept))), label: 'خبر مهم' },
    { value: faDigits(String(Math.max(0, p.corpus.recordsN))), label: 'گزارش تجمیع‌شده' },
    { value: faDigits(String(Math.max(0, p.corpus.verifiedN))), label: 'خبر چندمنبعی' },
  ];
  return {
    masthead: { brand: p.masthead.brand || 'رصدبان', ...p.masthead },
    windowLabel: p.windowLabel,
    analysisTitle: p.analysisTitle ? factLine(p.analysisTitle, 96) : undefined,
    keyPoints: keyPointsFromStories(stories),
    stories,
    topics,
    keyNumbers,
    catRows,
    rhythm,
    rhythmTitle: isWeekly ? 'ریتم روزانهٔ هفته' : 'ریتم ماهانهٔ دوره',
    outlook: outlook.length > 0 ? outlook : fallbackOutlook(catRows),
    sources,
    verifiedShare: ver.share,
    verifiedOf: ver.of,
    verifiedTotal: ver.total,
    stats: {
      total: Math.max(0, p.corpus.total),
      kept: Math.max(0, p.corpus.kept),
      sourcesN: Math.max(0, p.corpus.recordsN),
      catCounts: (p.corpus.cats || []).slice(0, 6),
      topSourceCounts: (p.corpus.topSources || []).slice(0, 6).map(([n, c]) => [n, c] as [string, number]),
    },
  };
}

// ---------- رکورد آرشیو (بند خواسته: «همشون ذخیره بشن») ----------

/** فرادادهٔ آرشیو که فراخواننده می‌سازد (تاریخ/شناسهٔ زمانی انتشار) */
export interface IssueRecordMeta {
  key: string;
  at: string; // ISO
  dateKey: string;
  jy: number; jm: number; jd: number;
}

/** رکورد آرشیو از گزارش — خبرها به ۱۴۰ نویسه بریده می‌شوند. خالص. */
export function buildIssueRecord(spec: InfographicSpec, meta: IssueRecordMeta): InfographicRecord {
  const cap = spec.masthead.cycle === 'shift' ? 8 : INFO_RECORD_TOP_CAP;
  const st = spec.stats;
  return {
    id: spec.masthead.reportId,
    cycle: spec.masthead.cycle,
    key: meta.key,
    at: meta.at,
    dateKey: meta.dateKey,
    jy: meta.jy, jm: meta.jm, jd: meta.jd,
    label: spec.masthead.daypart,
    headline: spec.masthead.headline,
    analysisTitle: spec.analysisTitle,
    outlook: (spec.outlook || []).slice(0, 4).map((o) => factLine(o, 90)),
    total: Math.max(0, st?.total | 0),
    kept: Math.max(0, st?.kept | 0),
    sourcesN: Math.max(0, st?.sourcesN | 0),
    verifiedN: spec.stories.slice(0, cap).filter((s) => s.verified).length,
    cats: (st?.catCounts || []).slice(0, 6),
    topSources: (st?.topSourceCounts || []).slice(0, 5),
    top: spec.stories.slice(0, cap).map((s) => ({
      text: factLine(s.headline.join(' '), 140),
      cat: s.cat,
      score: s.score,
      at: s.at,
      source: s.source,
      sourcesN: s.sourcesN,
      verified: s.verified,
    })),
  };
}

/** کمکی: سقف خبر صفحهٔ تجمیعی از CYCLE_ORDER — فقط برای آزمون‌ها/لاگ */
export function isAggregateCycle(cycle: InfoCycle): boolean {
  return CYCLE_ORDER.indexOf(cycle) >= CYCLE_ORDER.indexOf('weekly');
}
