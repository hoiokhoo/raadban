/**
 * آزمونهای ۲۳ دسامبر ۲۰۲۶ — «ارتقای بذرهای تلگرام بعد از ۳ روز شاهد (خودکار)» +
 * «هندل‌های توییتر بیشتری (مثلاً OSINTهای معتبر) به بذرها اضافه کن».
 *
 * منطق تازه:
 *  • شمارش «روز شاهد» (countWitnessDay) — روزِ تازهٔ موفقِ پروبِ واقعی t.me/s/ شاهد
 *    می‌شود؛ همان روز دوباره = دوباره شمرده نمی‌شود؛ شکستِ پیاپیِ ۴گانه شاهدِ صفر
 *    (کانال مُرده/خصوصی)؛ هیچ شاهدی بدون پروب واقعی ساخته نمی‌شود.
 *  • قاعدهٔ ارتقا: بذر تلگرامیِ فهرست‌شده با feedOkDays ≥ ۳ و ≥ minDays روز مشاهده
 *    «خودکار» ارتقا می‌گیرد — بدون نیاز به امتیاز ارجاع/جست‌وجو (کانال‌های خبری
 *    تلگرام در ارجاع‌های متنی سایت‌ها کمتر دیده می‌شوند؛ شاهدِ زنده‌بودن خودش شاهد است).
 *    بذرهای ایکس همچنان امتیاز می‌خواهند (۴۲۹ سندیکاسیون «نامعلوم» است نه شاهد).
 *  • بذرهای OSINT معتبر (۷ هندل صحه‌گذاری‌شده) در SOCIAL_SEEDS نشسته‌اند.
 */
import { describe, expect, test } from 'bun:test';
import {
  countWitnessDay,
  shouldPromoteCandidate,
  seedSocialCandidates,
  SOCIAL_SEEDS,
  buildPromotedSource,
  emptyResearchState,
  type Candidate,
} from '../bot/research';

const T0 = Date.parse('2026-12-20T10:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString();

function tgSeedCandidate(over: Partial<Candidate> = {}): Candidate {
  return {
    name: 'خبرگزاری آزمایشی (کانال تلگرام)',
    domain: null,
    platform: 'telegram',
    handle: 'testchannel',
    language: 'fa',
    region: 'ایران',
    feedUrl: null,
    feedOk: false,
    attribCredited: 0,
    searchHits: 0,
    externalFirsts: 0,
    firstSpottedAt: iso(T0),
    lastEvidenceAt: iso(T0),
    status: 'observing',
    seeded: true,
    ...over,
  };
}

const promoOpts = {
  minScore: 8, minDays: 3, promotedToday: 0, perDay: 5,
  totalSources: 90, maxSources: 220, minScoreSeeded: 6,
  minFeedOkDays: 3,
};

// ── ۱ — شمارش روزهای شاهد ──────────────────────────────────────────────────

describe('۲۳ دسامبر — شمارش «روز شاهد» (countWitnessDay)', () => {
  test('روزهای متمایزِ موفق: ۱، ۲، ۳ — شاهد جمع می‌شود', () => {
    const c = tgSeedCandidate();
    expect(countWitnessDay(c, true, '2026-12-20')).toBe('counted');
    expect(c.feedOk).toBe(true);
    expect(c.feedOkDays).toBe(1);
    expect(countWitnessDay(c, true, '2026-12-21')).toBe('counted');
    expect(c.feedOkDays).toBe(2);
    expect(countWitnessDay(c, true, '2026-12-22')).toBe('counted');
    expect(c.feedOkDays).toBe(3);
  });

  test('همان روز دوباره پروب موفق: شاهد جدید نمی‌سازد (ضد شمارش چندباره)', () => {
    const c = tgSeedCandidate();
    countWitnessDay(c, true, '2026-12-20');
    countWitnessDay(c, true, '2026-12-20');
    countWitnessDay(c, true, '2026-12-20');
    expect(c.feedOkDays).toBe(1);
    expect(c.feedLastOkDay).toBe('2026-12-20');
  });

  test('شکستِ گذرا شاهد را نمی‌ریزد؛ شکستِ پیاپی ۴گانه شاهد صفر + feedOk=false', () => {
    const c = tgSeedCandidate();
    countWitnessDay(c, true, '2026-12-20');
    countWitnessDay(c, true, '2026-12-21');
    expect(c.feedOkDays).toBe(2);
    countWitnessDay(c, false, '2026-12-22'); // شکست گذرا
    expect(c.feedOkDays).toBe(2);
    expect(c.feedOk).toBe(true);
    countWitnessDay(c, true, '2026-12-23');
    expect(c.feedOkDays).toBe(3); // شکستِ گذرا چیزی از بین نبرد
    // اکنون مرگ پیاپی: ۴ شکست پشت‌سرهم
    const d = tgSeedCandidate({ feedOkDays: 3, feedOk: true });
    for (const day of ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']) {
      countWitnessDay(d, false, day);
    }
    expect(d.feedOk).toBe(false);
    expect(d.feedOkDays).toBe(0);
  });

  test('شکستِ سست شمارنده را بالا نمی‌برد و feedOk را فوری نمی‌اندازد', () => {
    const c = tgSeedCandidate();
    expect(countWitnessDay(c, false, '2026-12-20')).toBe('failed');
    expect(c.feedOk).toBe(false);
    expect(c.feedOkDays ?? 0).toBe(0);
  });
});

// ── ۲ — قاعدهٔ ارتقای خودکار بذر تلگرامی ─────────────────────────────────

describe('۲۳ دسامبر — ارتقای بذر تلگرام پس از ۳ روز شاهد (خودکار)', () => {
  test('۳ روز شاهد + ۳ روز مشاهده + feedOk → ارتقا بدون هیچ امتیازی', () => {
    const now = T0 + 4 * 86_400_000; // روز چهارم
    const c = tgSeedCandidate({ feedOkDays: 3, feedOk: true, feedLastOkDay: '2026-12-22' });
    expect(shouldPromoteCandidate(c, now, promoOpts)).toBe(true);
  });

  test('۲ روز شاهد → هنوز نه؛ شاهد ناقص، ارتقا نمی‌گیرد', () => {
    const now = T0 + 4 * 86_400_000;
    const c = tgSeedCandidate({ feedOkDays: 2, feedOk: true, feedLastOkDay: '2026-12-21' });
    expect(shouldPromoteCandidate(c, now, promoOpts)).toBe(false);
  });

  test('۳ روز شاهد اما روزهای مشاهدهٔ ناکافی (تازه‌بذرِ امروز) → نه', () => {
    const now = T0 + 1 * 86_400_000;
    const c = tgSeedCandidate({ feedOkDays: 3, feedOk: true });
    expect(shouldPromoteCandidate(c, now, promoOpts)).toBe(false);
  });

  test('feedOk=false (پروب موفق نیست) → هرگز؛ شاهد باید زنده باشد', () => {
    const now = T0 + 4 * 86_400_000;
    const c = tgSeedCandidate({ feedOkDays: 3, feedOk: false });
    expect(shouldPromoteCandidate(c, now, promoOpts)).toBe(false);
  });

  test('minFeedOkDays سفارشی از env محترم است (مثلاً ۲ روز)', () => {
    const now = T0 + 3 * 86_400_000;
    const c = tgSeedCandidate({ feedOkDays: 2, feedOk: true });
    expect(shouldPromoteCandidate(c, now, { ...promoOpts, minFeedOkDays: 2 })).toBe(true);
    expect(shouldPromoteCandidate(c, now, promoOpts)).toBe(false);
  });

  test('بذر ایکس همچنان امتیاز می‌خواهد — شاهد زنده جای امتیاز را نمی‌گیرد', () => {
    const now = T0 + 4 * 86_400_000;
    const tw = tgSeedCandidate({ platform: 'twitter', feedOkDays: 3, feedOk: true }) as Candidate;
    expect(shouldPromoteCandidate(tw, now, promoOpts)).toBe(false); // امتیاز ۰
    const tw2 = tgSeedCandidate({ platform: 'twitter', feedOkDays: 3, feedOk: true, attribCredited: 2 }) as Candidate;
    expect(shouldPromoteCandidate(tw2, now, promoOpts)).toBe(true); // امتیاز ۶ ≥ آستانهٔ بذر
  });

  test('سقف‌ها همچنان اعمال‌اند — منابع کل و سقف روزانه بذر تلگرامی را هم می‌بندند', () => {
    const now = T0 + 4 * 86_400_000;
    const c = tgSeedCandidate({ feedOkDays: 3, feedOk: true });
    expect(shouldPromoteCandidate(c, now, { ...promoOpts, totalSources: 220 })).toBe(false);
    expect(shouldPromoteCandidate(c, now, { ...promoOpts, promotedToday: 5 })).toBe(false);
    expect(shouldPromoteCandidate(c, now, { ...promoOpts, perDay: 0 })).toBe(false);
  });

  test('buildPromotedSource: مدخل تلگرام با شناسهٔ کانال ساخته می‌شود', () => {
    const c = tgSeedCandidate({ handle: 'mehrnews' });
    const s = buildPromotedSource(c);
    expect(s.platform).toBe('telegram');
    expect(s.identifier).toBe('mehrnews');
    expect(s.url).toBe('https://t.me/mehrnews');
    expect(s.priority).toBe('عادی');
  });
});

// ── ۳ — بذرهای سوشال: OSINTهای تازه ─────────────────────────────────────

describe('۲۳ دسامبر — بذرهای OSINT معتبر در SOCIAL_SEEDS', () => {
  const HANDLES = ['sentdefender', 'osinttechnical', 'iranobserver0', 'auroraintel', 'warmonltor', 'visegrad24', 'geromanat'];

  test('هر ۷ هندل OSINT صحه‌گذاری‌شده نشسته‌اند (پلتفرم ایکس؛ نوع شفاف)', () => {
    for (const h of HANDLES) {
      const s = SOCIAL_SEEDS.find((x) => x.platform === 'twitter' && x.handle.toLowerCase() === h);
      expect(s).toBeDefined();
      expect(s!.kind).toMatch(/OSINT|تحلیل نظامی|خبری\/OSINT/);
    }
    expect(SOCIAL_SEEDS.find((x) => x.handle.toLowerCase() === 'geromanat')!.kind).toContain('تحلیل نظامی');
    expect(SOCIAL_SEEDS.find((x) => x.handle.toLowerCase() === 'iranobserver0')!.kind).toContain('OSINT ایران‌محور');
  });

  test('بذرهای تلگرامی: همهٔ کانال‌ها پلتفرم تلگرام و بدون @ دارند', () => {
    const tgs = SOCIAL_SEEDS.filter((s) => s.platform === 'telegram');
    expect(tgs.length).toBeGreaterThanOrEqual(14);
    for (const s of tgs) expect(s.handle).not.toMatch(/^@/);
  });

  test('seedSocialCandidates: بذر OSINT تازه به صف می‌نشیند؛ تکراری نمی‌نشیند', () => {
    const state = emptyResearchState();
    const osints = SOCIAL_SEEDS.filter((s) => s.platform === 'twitter' && HANDLES.includes(s.handle.toLowerCase()));
    expect(osints.length).toBe(7);
    const n1 = seedSocialCandidates(state, osints, new Set(), new Set(), iso(T0));
    expect(n1).toBe(7);
    expect(Object.keys(state.candidates).length).toBe(7);
    // ایدمپوتنت: اجرای دوباره چیزی اضافه نمی‌کند
    const n2 = seedSocialCandidates(state, osints, new Set(), new Set(), iso(T0));
    expect(n2).toBe(0);
    // از پیش منبع ربات است → نامزد نمی‌نشیند
    const st2 = emptyResearchState();
    const n3 = seedSocialCandidates(st2, osints, new Set(['twitter:sentdefender']), new Set(), iso(T0));
    expect(n3).toBe(6);
    // از پیش در چرخهٔ توییت ربات است → نامزد نمی‌نشیند
    const st3 = emptyResearchState();
    const n4 = seedSocialCandidates(st3, osints, new Set(), new Set(['iranobserver0']), iso(T0));
    expect(n4).toBe(6);
  });
});
