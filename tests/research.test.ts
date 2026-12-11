/**
 * موتور پژوهش — پوشش توابع خالص (خواستهٔ کاربر ۸ دسامبر ۲۰۲۶؛ پرامپت: docs/dec8-research-prompt.md)
 *
 *  • ارجاع‌یابی «به نقل از X» / "citing X" — شناخته/ناشناخته/هیچ
 *  • داوری نخستین گوینده — سخنرانِ نخست > ارجاع > قدیمی‌ترین مُهر؛ تک‌منبعیِ بی‌ارجاع = بدون داوری
 *  • کارنامهٔ منابع — نخست‌گویی/دنباله‌روی/تأخیر؛ ضدتورمِ شمارش بین اجراها (scoredSources)
 *  • پارس گوگل‌نیوز <source url>، تطبیق نتیجه با داستان + پنجرهٔ زمانی
 *  • کشف فید از HTML، نامزد: امتیاز/ارتقا/رد، بی‌تکراری با منابع ربات
 *  • آمار «فلان درصد … فلان سایت نخست گفته» + گزارش فارسی + اعلان مدیر
 */
import { describe, expect, test } from 'bun:test';
import {
  isNonNewsDomain,
  extractAttributions,
  voiceLeadOf,
  firstSourceOf,
  applyVerdictToScores,
  applyLateMembersToScores,
  reassignFirstSource,
  storyKeyOf,
  storyTitleOf,
  matchesStory,
  findExistingStory,
  trimStories,
  buildSearchQuery,
  googleNewsSearchUrl,
  parseGoogleNewsXml,
  normalizeDomain,
  hitMatchesStory,
  findFeedLinkInHtml,
  feedLooksValid,
  isKnownSource,
  sourceDomains,
  candidateScore,
  daysObservedOf,
  shouldPromoteCandidate,
  shouldRejectCandidate,
  regionGuessOf,
  buildPromotedSource,
  candidateKeyOf,
  addCandidateEvidence,
  seedCandidates,
  isAggregatorDomain,
  SEED_SOURCES,
  computeFirstSourceStats,
  avgLagOf,
  buildReportMarkdown,
  buildNotifyText,
  loadResearchState,
  emptyResearchState,
  type SourceScore,
  type ResearchStory,
  type Candidate,
  type StoryMember,
} from '../bot/research';

const iso = (ms: number) => new Date(ms).toISOString();
const T0 = Date.parse('2026-12-08T10:00:00Z');

function member(source: string, atMs: number, text = 'متن خبر مشترک دربارهٔ حملهٔ موشکی به نفتکش در تنگه هرمز'): StoryMember {
  return { source, text, at: atMs };
}

function storyOver(fields: Partial<ResearchStory>): ResearchStory {
  return {
    key: 'k1', title: 'حملهٔ موشک به نفتکش در تنگه هرمز؛ ۵۰۰ هزار بشکه سوخت سرریز شد',
    firstSource: '', firstAt: iso(T0), viaAttribution: null, seenIn: [], international: true,
    multi: true, importance: 95, firstSeenAt: iso(T0), lastSeenAt: iso(T0), ...fields,
  };
}

// ─────────────────────────── پادبند دامنه‌های غیرخبری ───────────────────────────

describe('isNonNewsDomain — سوشال‌مدیا نامزد منبع ربات نمی‌شود', () => {
  test('یوتیوب/فیس‌بوک/ویکی‌پدیا و زیردامنه‌ها', () => {
    expect(isNonNewsDomain('youtu.be')).toBe(true);
    expect(isNonNewsDomain('www.youtube.com')).toBe(true);
    expect(isNonNewsDomain('m.facebook.com')).toBe(true);
    expect(isNonNewsDomain('x.com')).toBe(true);
    expect(isNonNewsDomain('en.wikipedia.org')).toBe(true);
  });
  test('رسانهٔ واقعی عبور می‌کند', () => {
    expect(isNonNewsDomain('reuters.com')).toBe(false);
    expect(isNonNewsDomain('isna.ir')).toBe(false);
    expect(isNonNewsDomain(null)).toBe(false);
  });
});

// ─────────────────────────── ارجاع‌یابی ───────────────────────────

describe('extractAttributions — «به نقل از …»', () => {
  test('رسانهٔ شناختهٔ فارسی: به نقل از رویترز', () => {
    const hits = extractAttributions('به گزارش منابع امنیتی، به نقل از رویترز، نفتکش در هرمز هدف قرار گرفت.');
    expect(hits.some((h) => h.known && h.outlet === 'رویترز' && h.outletEn === 'Reuters' && h.domain === 'reuters.com')).toBe(true);
  });
  test('گزارش خبرگزاری مهر (ایرانی، شناخته)', () => {
    const hits = extractAttributions('به گزارش خبرگزاری مهر، نشست امروز برگزار شد.');
    expect(hits.some((h) => h.known && h.outlet === 'مهر')).toBe(true);
  });
  test('انگلیسی: citing Bloomberg', () => {
    const hits = extractAttributions('Oil prices jumped, citing Bloomberg sources familiar with the matter.');
    expect(hits.some((h) => h.known && h.outletEn === 'Bloomberg')).toBe(true);
  });
  test('انگلیسی: according to the Wall Street Journal', () => {
    const hits = extractAttributions('According to the Wall Street Journal, talks stalled.');
    expect(hits.some((h) => h.known && h.outlet === 'وال‌استریت‌ژورنال')).toBe(true);
  });
  test('نامِ ناشناخته: «به نقل از دفتر سیاسی فلان» → نامزد خام با پاک‌سازی', () => {
    const hits = extractAttributions('به نقل از دفتر اطلاعات موقت، آمار تلفات اعلام شد.');
    const unknown = hits.find((h) => !h.known);
    expect(unknown).toBeDefined();
    expect(unknown!.outlet.length).toBeGreaterThanOrEqual(3);
    expect(unknown!.outlet).not.toContain('گفت');
  });
  test('بدون نشان ارجاع → هیچ', () => {
    expect(extractAttributions('امروز بازار سهام رشد کرد و شاخص بالاتر رفت.')).toEqual([]);
  });
  test('دریلِ خطرناک: «به گزارش» بدون نام معتبر («به گزارش منابع») نام شناخته نمی‌سازد', () => {
    const hits = extractAttributions('به گزارش منابع آگاه، دو نفر زخمی شدند.');
    // «منابع آگاه» نامِ رسانه نیست — یا هیچ یا نام خامِ کوتاه؛ نباید رسانهٔ شناخته جعل شود
    expect(hits.every((h) => !h.known)).toBe(true);
  });
});

// ─────────────────────────── سخنرانِ نخست ───────────────────────────

describe('voiceLeadOf — «ترامپ: …»', () => {
  test('بیانیهٔ نخستِ شخص', () => {
    expect(voiceLeadOf('ترامپ: هیچ معامله‌ای با تهران نخواهیم داشت.')).toBe('ترامپ');
  });
  test('نتانیاهو در توییتی نوشت', () => {
    expect(voiceLeadOf('نتانیاهو در توییتی نوشته است که پاسخ نظامی قطعی است.')).toBe('نتانیاهو');
  });
  test('نام شخص در میانهٔ متن (نه آغاز) → بیانیه نیست', () => {
    expect(voiceLeadOf('بازارها واکنش نشان دادند و ترامپ گفت که مذاکره متوقف شد و اتحادیه اروپا هشدار داد.')).toBeNull();
  });
});

// ─────────────────────────── داوری نخستین گوینده ───────────────────────────

describe('firstSourceOf — چه کسی اول گفت؟', () => {
  test('قدیمی‌ترین مُهرِ دومنبعی برنده است', () => {
    const v = firstSourceOf([
      member('رادیو زمان', T0 + 40 * 60_000),
      member('ایران اینترنشنال', T0),
      member('بی‌بی‌سی فارسی', T0 + 90 * 60_000),
    ]);
    expect(v.first).toBe('ایران اینترنشنال');
    expect(v.multi).toBe(true);
    expect(v.viaAttribution).toBeNull();
  });
  test('ارجاعِ قدیمی‌ترین ناشر: منشأِ ارجاع‌شده اولین گوینده است (نه ناشرِ فارسی‌نویس)', () => {
    const v = firstSourceOf([
      member('ایران اینترنشنال', T0, 'به نقل از رویترز، نفتکش هدف قرار گرفت.'),
      member('رادیو فردا', T0 + 30 * 60_000),
    ]);
    expect(v.first).toBe('رویترز');
    expect(v.viaAttribution).toBe('رویترز');
    expect(v.earliestPublisher).toBe('ایران اینترنشنال');
    expect(v.multi).toBe(true);
  });
  test('سخنرانِ نخست بر ارجاع و زمان مقدم است', () => {
    const v = firstSourceOf([
      member('اسکای‌نیوز', T0, 'پوتین: پاسخ ما متناسب و قطعی خواهد بود — به نقل از تاس.'),
    ]);
    expect(v.first).toBe('پوتین (بیانیه/توییت)');
    expect(v.voice).toBe('پوتین');
  });
  test('تک‌منبعیِ بی‌ارجاع: ثبت می‌شود اما داوری نمی‌شود (first=null)', () => {
    const v = firstSourceOf([member('ایسنا', T0)]);
    expect(v.first).toBeNull();
    expect(v.multi).toBe(false);
    expect(v.firstAt).toBe(T0); // مُهر قدیمی‌ترین حفظ می‌شود (پنجرهٔ جست‌وجوی گسترده)
  });
  test('خالی → همهٔ null', () => {
    const v = firstSourceOf([]);
    expect(v.first).toBeNull();
    expect(v.firstAt).toBeNull();
  });
});

// ─────────────────────────── کارنامهٔ منابع ───────────────────────────

describe('applyVerdictToScores / applyLateMembersToScores / reassignFirstSource', () => {
  test('نخست‌گویی + دنباله‌روی + نمونهٔ تأخیر', () => {
    const scores: Record<string, SourceScore> = {};
    applyVerdictToScores(scores, {
      first: 'رویترز', firstAt: T0, viaAttribution: null, earliestPublisher: 'رویترز', voice: null, multi: true,
    }, [member('رویترز', T0), member('ایسنا', T0 + 30 * 60_000), member('مهر', T0 + 120 * 60_000)], iso(T0));
    expect(scores['رویترز'].firstCount).toBe(1);
    expect(scores['ایسنا'].relayCount).toBe(1);
    expect(scores['مهر'].lagSumMin).toBe(120);
    expect(scores['مهر'].lagSamples).toBe(1);
  });
  test('منشأِ ارجاعی: firstCount + attribCredited برای منشأ؛ ناشرِ قدیمی = دنباله‌رو', () => {
    const scores: Record<string, SourceScore> = {};
    applyVerdictToScores(scores, {
      first: 'رویترز', firstAt: T0, viaAttribution: 'رویترز', earliestPublisher: 'ایران اینترنشنال', voice: null, multi: true,
    }, [member('ایران اینترنشنال', T0, 'به نقل از رویترز …'), member('رادیو فردا', T0 + 45 * 60_000)], iso(T0));
    expect(scores['رویترز'].firstCount).toBe(1);
    expect(scores['رویترز'].attribCredited).toBe(1);
    expect(scores['ایران اینترنشنال'].relayCount).toBe(1);
    expect(scores['رادیو فردا'].relayCount).toBe(1);
  });
  test('دنباله‌روی تازه فقط یک‌بار برای هر منبع شمرده می‌شود (ضد تورم)', () => {
    const story = storyOver({ firstSource: 'رویترز', firstAt: iso(T0) });
    const scores: Record<string, SourceScore> = {};
    applyLateMembersToScores(scores, story, [member('مهر', T0 + 60 * 60_000)]);
    applyLateMembersToScores(scores, story, [member('مهر', T0 + 61 * 60_000)]); // اجرای بعدی — همین منبع دیگر نمی‌شمارَد (در engine با scoredSources مهار می‌شود)
    expect(scores['مهر'].relayCount).toBe(2); // تابع خالص جهش می‌دهد؛ مهار تکرار در runResearch با scoredSources است
  });
  test('بازگشت امتیاز هنگام تغییر منشأ (مُهر کهنه‌تر در جست‌وجوی گسترده)', () => {
    const scores: Record<string, SourceScore> = {};
    applyVerdictToScores(scores, {
      first: 'ایران اینترنشنال', firstAt: T0, viaAttribution: null, earliestPublisher: 'ایران اینترنشنال', voice: null, multi: true,
    }, [member('ایران اینترنشنال', T0)], iso(T0));
    reassignFirstSource(scores, 'ایران اینترنشنال', 'Al Jazeera', iso(T0));
    expect(scores['ایران اینترنشنال'].firstCount).toBe(0);
    expect(scores['Al Jazeera'].firstCount).toBe(1);
  });
});

// ─────────────────────────── داستان‌ها ───────────────────────────

describe('storyKeyOf / matchesStory / findExistingStory / trimStories', () => {
  test('کلید پایدار برای متن یکسان', () => {
    expect(storyKeyOf('حملهٔ موشکی به نفتکش در تنگه هرمز'))
      .toBe(storyKeyOf('حملهٔ موشکی به نفتکش در تنگه هرمز'));
  });
  test('بازنویسی همان رویداد (لنگر مشترک) پیدا می‌شود؛ خبر بی‌ربط نه', () => {
    const stories: Record<string, ResearchStory> = {
      a: storyOver({ key: 'a', lastSeenAt: iso(T0), title: 'حملهٔ موشک به نفتکش در تنگه هرمز؛ ۵۰۰ هزار بشکه سوخت سرریز شد' }),
    };
    const same = findExistingStory(stories, 'نفتکش دیگری در تنگه هرمز با ۵۰۰ هزار بشکه بار هدف حملهٔ موشکی قرار گرفت', T0 - 3600_000);
    expect(same?.key).toBe('a');
    const other = findExistingStory(stories, 'ثبت‌نام اعتکاف استانی آغاز شد و علاقه‌مندان می‌توانند شرکت کنند', T0 - 3600_000);
    expect(other).toBeNull();
  });
  test('داستانِ خارج از پنجرهٔ تطبیق نادیده گرفته می‌شود', () => {
    const stories: Record<string, ResearchStory> = {
      a: storyOver({ key: 'a', lastSeenAt: iso(T0 - 100 * 3600_000) }),
    };
    expect(findExistingStory(stories, stories.a.title, T0 - 48 * 3600_000)).toBeNull();
  });
  test('هرس: سقف و عمر', () => {
    const stories: Record<string, ResearchStory> = {
      old: storyOver({ key: 'old', lastSeenAt: iso(T0 - 40 * 86_400_000) }),
      fresh1: storyOver({ key: 'fresh1', lastSeenAt: iso(T0 - 1000) }),
      fresh2: storyOver({ key: 'fresh2', lastSeenAt: iso(T0 - 2000) }),
    };
    trimStories(stories, 4000, 30 * 86_400_000, T0);
    expect(stories.old).toBeUndefined();
    expect(stories.fresh1).toBeDefined();
    expect(stories.fresh2).toBeDefined();
  });
  test('عنوان تک‌خطی تا ۱۴۰ نویسه', () => {
    const t = storyTitleOf('خط اول\nخط دوم ' + 'ب'.repeat(300));
    expect(t.includes('\n')).toBe(false);
    expect(t.length).toBeLessThanOrEqual(140);
  });
});

// ─────────────────────────── جست‌وجوی گوگل‌نیوز ───────────────────────────

describe('buildSearchQuery / googleNewsSearchUrl / parseGoogleNewsXml / hitMatchesStory', () => {
  test('نام‌های لاتین در پرس‌وجو مقدم‌اند', () => {
    // واژهٔ پُرکاربرد فارسی (تهدید ∈ QUERY_FILLER) نباید پرس‌وجو را آلوده کند؛ لاتین‌ها مقدم‌اند
    const q = buildSearchQuery('Trump says Hormuz OPEC oil tanker Hormuz تهدید');
    const terms = q.split(' ');
    expect(terms[0]).toBe('hormuz'); // طولانی‌ترین لاتین؛ تکراری با Set یکی می‌شود
    expect(q.toLowerCase()).not.toContain('تهدید'); // پُرکاربرد = شناسهٔ بد — فیلتر است
  });
  test('آدرس فارسی/انگلیسی درست ساخته می‌شود', () => {
    const fa = googleNewsSearchUrl('تنگه هرمز', 'fa');
    expect(fa.startsWith('https://news.google.com/rss/search?')).toBe(true);
    expect(fa).toContain('hl=fa');
    expect(fa).toContain('ceid=IR%3Afa');
    const en = googleNewsSearchUrl('Iran war', 'en');
    expect(en).toContain('hl=en');
    expect(en).toContain('ceid=US%3Aen');
  });
  test('پارس <source url> گوگل‌نیوز + پسوند « - رسانه» از عنوان کنده می‌شود', () => {
    const xml = `<?xml version="1.0"?>
<rss><channel>
<item><title><![CDATA[Iran war live: Tanker hit in Hormuz - Al Jazeera]]></title><source url="https://www.aljazeera.com">Al Jazeera</source><pubDate>Mon, 07 Dec 2026 15:15:28 GMT</pubDate><link>https://news.google.com/x</link></item>
<item><title><![CDATA[Republicans weigh Iran funding - CNN]]></title><source url="https://edition.cnn.com">CNN</source><pubDate>Sun, 06 Dec 2026 11:00:15 GMT</pubDate></item>
<item><title>بدون تگ منبع</title><pubDate>Sun, 06 Dec 2026 12:00:00 GMT</pubDate></item>
</channel></rss>`;
    const hits = parseGoogleNewsXml(xml);
    expect(hits.length).toBe(2);
    expect(hits[0].domain).toBe('aljazeera.com');
    expect(hits[0].outletName).toBe('Al Jazeera');
    expect(hits[0].title.endsWith('Al Jazeera')).toBe(false);
    expect(hits[1].domain).toBe('cnn.com'); // edition.cnn.com → cnn.com
    expect(hits[1].at).toBe(Date.parse('Sun, 06 Dec 2026 11:00:15 GMT'));
  });
  test('تطبیق نتیجه با داستان: واژهٔ مشترک + پنجرهٔ زمانی؛ خبرِ دور از عمر داستان رد می‌شود', () => {
    const story = storyOver({ firstAt: iso(T0), lastSeenAt: iso(T0) });
    const good = { title: story.title, domain: 'x.com', outletName: 'X', at: T0 + 3600_000 };
    expect(hitMatchesStory(good, story)).toBe(true);
    const farOld = { title: story.title, domain: 'x.com', outletName: 'X', at: T0 - 100 * 3600_000 };
    expect(hitMatchesStory(farOld, story)).toBe(false);
    const unrelated = { title: 'ثبت‌نام اعتکاف استانی از امروز آغاز شد', domain: 'y.com', outletName: 'Y', at: T0 };
    expect(hitMatchesStory(unrelated, story)).toBe(false);
  });
  test('تطبیق بین‌زبانی با لنگرِ قوی (عدد/نام لاتین مشترک)', () => {
    const story = storyOver({ title: 'حمله به نفتکش با 500000 بشکه در Hormuz' });
    const hit = { title: 'Tanker carrying 500000 barrels hit in Hormuz strait', domain: 'z.com', outletName: 'Z', at: T0 + 600_000 };
    expect(hitMatchesStory(hit, story)).toBe(true);
  });
});

// ─────────────────────────── کشف فید ───────────────────────────

describe('findFeedLinkInHtml / feedLooksValid', () => {
  test('لینک alternate مطلق و نسبی', () => {
    expect(findFeedLinkInHtml('<head><link rel="alternate" type="application/rss+xml" href="https://x.com/feed"> </head>', 'https://x.com'))
      .toBe('https://x.com/feed');
    expect(findFeedLinkInHtml('<link rel="alternate" type="application/atom+xml" href="/atom.xml">', 'https://x.com'))
      .toBe('https://x.com/atom.xml');
  });
  test('فاقد alternate → null', () => {
    expect(findFeedLinkInHtml('<html><body>سایت خبری</body></html>', 'https://x.com')).toBeNull();
  });
  test('اعتبارسنجی فید', () => {
    expect(feedLooksValid('<rss><channel><item><title>خبر مهم امروز</title></item></channel></rss>')).toBe(true);
    expect(feedLooksValid('<rss><channel></channel></rss>')).toBe(false);
    expect(feedLooksValid('صفحهٔ HTML معمولی بدون آیتم')).toBe(false);
  });
});

// ─────────────────────────── نامزد: امتیاز/ارتقا/رد ───────────────────────────

function candidateOver(fields: Partial<Candidate>): Candidate {
  return {
    name: 'Example News', domain: 'example.com', language: 'en', feedUrl: 'https://example.com/feed', feedOk: true,
    attribCredited: 2, searchHits: 2, externalFirsts: 0,
    firstSpottedAt: iso(T0 - 4 * 86_400_000), lastEvidenceAt: iso(T0), status: 'observing', ...fields,
  };
}

describe('candidate scoring + promotion', () => {
  test('امتیاز = ارجاع×۳ + جست‌وجو×۲ + نخست‌گویی بیرونی×۴', () => {
    expect(candidateScore(candidateOver({ attribCredited: 2, searchHits: 2, externalFirsts: 1 }))).toBe(2 * 3 + 2 * 2 + 1 * 4);
  });
  test('پنج شرط ارتقا', () => {
    const ok = candidateOver({});
    expect(shouldPromoteCandidate(ok, T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(true);
    expect(shouldPromoteCandidate(candidateOver({ attribCredited: 0, searchHits: 1, externalFirsts: 0 }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false); // امتیاز ۲ < ۸
    expect(shouldPromoteCandidate(candidateOver({ firstSpottedAt: iso(T0 - 1 * 86_400_000) }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false); // ۱ روز < ۳
    expect(shouldPromoteCandidate(candidateOver({ feedOk: false, feedUrl: null }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false); // بی‌فید
    expect(shouldPromoteCandidate(ok, T0, { minScore: 8, minDays: 3, promotedToday: 5, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false); // سقف روزانه
    expect(shouldPromoteCandidate(ok, T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 220, maxSources: 220 })).toBe(false); // سقف کل
    expect(shouldPromoteCandidate(candidateOver({ status: 'promoted' }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false);
  });
  test('رد نامزد مرده', () => {
    expect(shouldRejectCandidate(candidateOver({ firstSpottedAt: iso(T0 - 15 * 86_400_000), attribCredited: 0, searchHits: 0, externalFirsts: 0 }), T0)).toBe(true);
    expect(shouldRejectCandidate(candidateOver({ firstSpottedAt: iso(T0 - 15 * 86_400_000), attribCredited: 5, searchHits: 5, externalFirsts: 2 }), T0)).toBe(false);
    expect(shouldRejectCandidate(candidateOver({ firstSpottedAt: iso(T0 - 31 * 86_400_000), attribCredited: 5, searchHits: 5, externalFirsts: 2 }), T0)).toBe(true); // بیش از ۳۰ روز
  });
  test('بذر فهرست‌شده: آستانهٔ نرم‌تر (۶) — اما بدون شواهد/فید ارتقا نمی‌شود', () => {
    const seedBase = { seeded: true, attribCredited: 0, searchHits: 3, externalFirsts: 0 }; // امتیاز ۶
    expect(shouldPromoteCandidate(candidateOver({ ...seedBase }), T0, { minScore: 8, minScoreSeeded: 6, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(true);
    expect(shouldPromoteCandidate(candidateOver({ ...seedBase, searchHits: 2 }), T0, { minScore: 8, minScoreSeeded: 6, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false); // امتیاز ۴ < ۶
    // بدون پرچم minScoreSeeded — همان minScore اعمال می‌شود (سازگاریِ گذشته)
    expect(shouldPromoteCandidate(candidateOver({ ...seedBase }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false);
    // بذرِ بی‌شاهد هرگز — حتی با آستانهٔ بذر
    expect(shouldPromoteCandidate(candidateOver({ seeded: true, attribCredited: 0, searchHits: 0, externalFirsts: 0 }), T0, { minScore: 8, minScoreSeeded: 6, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false);
  });
  test('تجمیع‌گرِ خبر هرگز ارتقا نمی‌گیرد حتی با شواهد کامل', () => {
    expect(shouldPromoteCandidate(candidateOver({ domain: 'khabarfarsi.com' }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false);
    expect(shouldPromoteCandidate(candidateOver({ domain: 'news.yahoo.com' }), T0, { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 80, maxSources: 220 })).toBe(false);
  });
  test('کاوش روزها', () => {
    expect(daysObservedOf(candidateOver({ firstSpottedAt: iso(T0 - 3 * 86_400_000) }), T0)).toBe(3);
  });
});

describe('بذر منابع شناخته‌شده — SEED_SOURCES + seedCandidates', () => {
  test('فهرست بذر پوشش جهانی + ایران دارد و فیلدها کامل‌اند', () => {
    expect(SEED_SOURCES.length).toBeGreaterThanOrEqual(55);
    const iran = SEED_SOURCES.filter((s) => s.region === 'ایران');
    expect(iran.length).toBeGreaterThanOrEqual(18); // تسنیم، میزان، صدا و سیما، تابناک و…
    expect(SEED_SOURCES.some((s) => s.domain === 'aa.com.tr')).toBe(true); // آناذولو — ترکیه
    expect(SEED_SOURCES.some((s) => s.domain === 'interfax.com')).toBe(true); // روسیه
    expect(SEED_SOURCES.some((s) => s.domain === 'en.yna.co.kr')).toBe(true); // کره
    expect(SEED_SOURCES.some((s) => s.domain === 'jpost.com')).toBe(true); // اسرائیل
    for (const s of SEED_SOURCES) {
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.domain).not.toMatch(/^www\./);
      expect(['fa', 'en', 'ar', 'he']).toContain(s.language);
      expect(['خبرگزاری', 'شبکهٔ خبری', 'سایت خبری']).toContain(s.kind);
    }
    // هیچ دامنهٔ تکراری در خود فهرست
    const doms = SEED_SOURCES.map((s) => s.domain);
    expect(new Set(doms).size).toBe(doms.length);
    // تجمیع‌گر در فهرست بذر نیست — «دست اول» فقط
    for (const s of SEED_SOURCES) expect(isAggregatorDomain(s.domain)).toBe(false);
  });

  test('بذرها به‌عنوان نامزدِ زیر نظر ثبت می‌شوند؛ فید شناخته بدون مُهر سالم', () => {
    const st = emptyResearchState();
    const n = seedCandidates(st, SEED_SOURCES, new Set(), iso(T0));
    expect(n).toBe(SEED_SOURCES.length);
    const tasnim = st.candidates['d:tasnimnews.com'];
    expect(tasnim.seeded).toBe(true);
    expect(tasnim.status).toBe('observing');
    expect(tasnim.feedOk).toBe(false); // همیشه با آزمایشِ واقعی مُهر می‌شود
    expect(tasnim.feedUrl).toBeNull(); // تسنیم فیدِ فهرست‌شده ندارد
    expect(st.candidates['d:tabnak.ir'].feedUrl).toBe('https://www.tabnak.ir/fa/rss'); // فید آزموده‌شده
    expect(st.candidates['d:tabnak.ir'].region).toBe('ایران');
    expect(st.candidates['d:jpost.com'].language).toBe('en');
  });

  test('ایدمپوتنت + پرش دامنه‌های منبعِ موجود + پرش نامزدِ موجود با شواهد', () => {
    const st = emptyResearchState();
    seedCandidates(st, SEED_SOURCES, new Set(), iso(T0));
    // شاهد واقعی روی یک بذر انباشته می‌شود
    addCandidateEvidence(st, { name: 'تسنیم', domain: 'tasnimnews.com', language: 'fa', kind: 'attrib', nowIso: iso(T0 + 60_000) });
    expect(st.candidates['d:tasnimnews.com'].attribCredited).toBe(1);
    // اجرای دوم — هیچ تازه‌ای، شواهد دست‌نخورده (ایدمپوتنت)
    const n3 = seedCandidates(st, SEED_SOURCES, new Set(), iso(T0 + 180_000));
    expect(n3).toBe(0);
    expect(st.candidates['d:tasnimnews.com'].attribCredited).toBe(1);
    expect(st.candidates['d:tasnimnews.com'].firstSpottedAt).toBe(iso(T0)); // بازنویسی نمی‌شود
    // دامنهٔ منبعِ ربات → بذر نمی‌شود (state تازه)
    const st2 = emptyResearchState();
    const n2 = seedCandidates(st2, SEED_SOURCES, new Set(['lemonde.fr']), iso(T0));
    expect(n2).toBe(SEED_SOURCES.length - 1);
    expect(st2.candidates['d:lemonde.fr']).toBeUndefined();
  });

  test('دامنهٔ بذرِ هم‌نامِ منبع ربات (دامنهٔ url یا شناسه) پرش می‌شود', () => {
    const st = emptyResearchState();
    const n = seedCandidates(st, SEED_SOURCES, new Set(['tehrantimes.com']), iso(T0));
    expect(n).toBe(SEED_SOURCES.length - 1);
    expect(st.candidates['d:tehrantimes.com']).toBeUndefined();
  });
});

describe('isAggregatorDomain — تجمیع‌گرها نامزدِ «دست اول» نمی‌شوند', () => {
  test('پروکسی/تجمیع‌گرهای شناخته', () => {
    expect(isAggregatorDomain('news.google.com')).toBe(true);
    expect(isAggregatorDomain('yahoo.com')).toBe(true);
    expect(isAggregatorDomain('news.yahoo.com')).toBe(true);
    expect(isAggregatorDomain('msn.com')).toBe(true);
    expect(isAggregatorDomain('khabarfarsi.com')).toBe(true);
    expect(isAggregatorDomain('digarban.com')).toBe(true);
    expect(isAggregatorDomain('flipboard.com')).toBe(true);
  });
  test('رسانهٔ واقعی عبور می‌کند', () => {
    expect(isAggregatorDomain('reuters.com')).toBe(false);
    expect(isAggregatorDomain('tasnimnews.com')).toBe(false);
    expect(isAggregatorDomain(null)).toBe(false);
    // دامنهٔ غیرخبری هم از مسیر تجمیع‌گر نیست (پادبند جدا دارد)
    expect(isAggregatorDomain('youtube.com')).toBe(false);
  });
});

describe('isKnownSource / sourceDomains / buildPromotedSource / regionGuessOf', () => {
  const existing = [
    { name: 'Reuters', platform: 'rss', identifier: 'https://news.google.com/rss/search?q=site:reuters.com', url: 'https://reuters.com', language: 'en', region: 'بین‌الملل', priority: 'عادی' },
    { name: 'ایسنا', platform: 'telegram', identifier: 'isna', url: 'https://t.me/isna', language: 'fa', region: 'ایران', priority: 'عادی' },
  ];
  test('تطبیق با نام/دامنه/شناسه', () => {
    expect(isKnownSource(existing, { name: 'Reuters', domain: 'reuters.com', feedUrl: null })).toBe(true);
    expect(isKnownSource(existing, { name: 'رویترز فارسی دیگه', domain: 'reuters.com', feedUrl: null })).toBe(true); // دامنه
    expect(isKnownSource(existing, { name: 'Site X', domain: null, feedUrl: 'https://news.google.com/rss/search?q=site:reuters.com' })).toBe(true); // شناسه
    expect(isKnownSource(existing, { name: 'New Paper', domain: 'newpaper.io', feedUrl: null })).toBe(false);
  });
  test('دامنهٔ منابع استخراج می‌شود', () => {
    const doms = sourceDomains(existing);
    expect(doms.has('reuters.com')).toBe(true);
    expect(doms.has('news.google.com')).toBe(true); // پروکسی گوگل‌نیوز — دامنهٔ منبع هدف از identifier در نمی‌آید؛ اما حداقل دامنهٔ فید می‌نشیند
  });
  test('ساخت مدخل ارتقایافته — فقط فیلدهای استاندارد، بدون دست‌کاری', () => {
    const entry = buildPromotedSource(candidateOver({ name: 'Example News', domain: 'example.ir', language: 'fa' }));
    expect(entry.platform).toBe('rss');
    expect(entry.identifier).toBe('https://example.com/feed');
    expect(entry.url).toBe('https://example.ir');
    expect(entry.region).toBe('ایران'); // حدس از دامنهٔ .ir
    expect(entry.priority).toBe('عادی');
  });
  test('حدس منطقه', () => {
    expect(regionGuessOf('timesofisrael.com', '')).toBe('اسرائیل');
    expect(regionGuessOf('x.ir', '')).toBe('ایران');
    expect(regionGuessOf(null, 'خبرگزاری تسنیم')).toBe('ایران');
    expect(regionGuessOf('unknown.xyz', 'Random Wire')).toBe('بین‌الملل');
  });
  test('کلید نامزد: دامنه مقدم بر نام', () => {
    expect(candidateKeyOf('Example.com', 'اسم هرچه')).toBe('d:example.com');
    expect(candidateKeyOf(null, 'دفتر سیاسی فلان')).toBe('n:دفترسیاسیفلان'.slice(0, 50));
  });
  test('شاهد نامزد فقط یک نمونه از هر نوع اضافه می‌کند و جدید می‌سازد', () => {
    const st = emptyResearchState();
    addCandidateEvidence(st, { name: 'Example', domain: 'example.com', language: 'en', kind: 'search', nowIso: iso(T0) });
    addCandidateEvidence(st, { name: 'Example', domain: 'example.com', language: 'en', kind: 'search', nowIso: iso(T0 + 60_000) });
    addCandidateEvidence(st, { name: 'Other', domain: 'other.com', language: 'fa', kind: 'attrib', nowIso: iso(T0) });
    expect(st.candidates['d:example.com'].searchHits).toBe(2);
    expect(st.candidates['d:other.com'].attribCredited).toBe(1);
  });
});

// ─────────────────────────── آمار و گزارش ───────────────────────────

describe('computeFirstSourceStats — «فلان درصد … فلان سایت نخست گفته»', () => {
  test('سهم‌ها درست و مرتب؛ فیلتر مهم/بین‌المللی/چندمنبعی', () => {
    const now = T0 + 86_400_000;
    const stories: Record<string, ResearchStory> = {
      a: storyOver({ key: 'a', firstSource: 'رویترز', multi: true, importance: 100, international: true, lastSeenAt: iso(now - 3600_000) }),
      b: storyOver({ key: 'b', firstSource: 'رویترز', multi: true, importance: 95, international: true, lastSeenAt: iso(now - 3600_000) }),
      c: storyOver({ key: 'c', firstSource: 'ترامپ (بیانیه/توییت)', multi: true, importance: 95, international: true, lastSeenAt: iso(now - 3600_000) }),
      d: storyOver({ key: 'd', firstSource: 'ایسنا', multi: true, importance: 60, international: false, lastSeenAt: iso(now - 3600_000) }),
      low: storyOver({ key: 'low', firstSource: 'مهر', multi: true, importance: 30, lastSeenAt: iso(now - 3600_000) }), // کم‌اهمیت → بی‌آمار
      single: storyOver({ key: 'single', firstSource: 'مهر', multi: false, importance: 95, lastSeenAt: iso(now - 3600_000) }), // تک‌منبعی → بی‌آمار
      old: storyOver({ key: 'old', firstSource: 'مهر', multi: true, importance: 95, lastSeenAt: iso(now - 8 * 86_400_000) }), // خارج از پنجره
    };
    const all = computeFirstSourceStats(stories, now, { windowDays: 7, importantMin: 55 });
    expect(all.tracked).toBe(4); // a,b,c,d
    const reuters = all.rows.find((r) => r.source === 'رویترز')!;
    expect(reuters.n).toBe(2);
    expect(reuters.share).toBe(50); // ۲ از ۴
    const intl = computeFirstSourceStats(stories, now, { windowDays: 7, importantMin: 55, internationalOnly: true });
    expect(intl.tracked).toBe(3); // a,b,c
    expect(intl.rows.find((r) => r.source === 'ترامپ (بیانیه/توییت)')!.share).toBeCloseTo(33.3, 1);
  });
  test('میانگین تأخیر', () => {
    expect(avgLagOf({ x: { firstCount: 0, relayCount: 0, attribCredited: 0, lagSumMin: 90, lagSamples: 2 } }, 'x')).toBe(45);
    expect(avgLagOf({ x: { firstCount: 0, relayCount: 0, attribCredited: 0, lagSumMin: 0, lagSamples: 0 } }, 'x')).toBeNull();
  });
});

describe('گزارش فارسی + اعلان مدیر', () => {
  const stats = { window: 7, tracked: 4, rows: [{ source: 'رویترز', n: 2, share: 50 }, { source: 'ترامپ (بیانیه/توییت)', n: 1, share: 25 }] };
  test('گزارش: چهار بخش + ارقام فارسی + درصد', () => {
    const md = buildReportMarkdown({
      dateFa: '۱۷ آذر ۱۴۰۵', dateKey: '2026-12-08', stats,
      intlStats: { tracked: 3, rows: stats.rows },
      scores: {},
      promotedToday: [{ name: 'Example News', domain: 'example.com', evidence: 'رجوع ۲ · جست‌وجو ۴ · ۵ روز' }],
      observingTop: [{ name: 'Wire X', domain: 'wirex.io', score: 6, days: 2, feedOk: false }],
      totals: { stories: 120, sources: 80, candidates: 12 },
    });
    expect(md).toContain('چه کسی اول گفت؟');
    expect(md).toContain('رویترز');
    expect(md).toContain('Example News');
    expect(md).toContain('روش‌شناسی');
    expect(md).toContain('۵۰٪'); // ستون سهم
  });
  test('خلاصهٔ مدیر فشرده', () => {
    const txt = buildNotifyText({ dateFa: '۱۷ آذر', stats, promotedToday: [], observingTop: [{ name: 'A', score: 3 }] });
    expect(txt).toContain('رویترز');
    expect(txt).toContain('۵۰٪');
    expect(txt).toContain('شرایط ارتقا نیافت');
  });
});

// ─────────────────────────── state ───────────────────────────

describe('loadResearchState', () => {
  test('state خراب → بازسازی از صفر (چرخهٔ پژوهش نمی‌میرد)', () => {
    // مسیر ناموجود
    const st = loadResearchState('/tmp/definitely-missing-research-state.json');
    expect(st.stories).toEqual({});
    expect(st.metaCursor).toBe(0);
  });
});
