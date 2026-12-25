/**
 * موتور خط خبری مفهومی + منابع سوشال — خواستهٔ کاربر ۲۲ دسامبر ۲۰۲۶:
 * «۱) منابع جدید از توییتر و تروث‌سوشال و کانال‌های تلگرامی معروف پیدا و اضافه شود؛
 *  ۲) اخبار رصد و سرشاخه‌ها و دیتِ اول‌ها با این ورک‌فلوی پژوهش خودکار به ربات اضافه شود؛
 *  ۳) خبرِ دستکاری‌شدهٔ کمیِ بازنشرشده، مفهوماً در همان خط خبری دنبال شود.»
 *
 * پوشش توابع خالص:
 *  • newsline — کلید/مفهوم/شباهت واژگانی، عضویت خط (ضد تکرار + اصلاح نخستین گوینده)،
 *    پالایش کاندید سست، هرس، پرامپت تطبیق مفهومی، پارس پاسخ مدل (JSON/null/نرده/خارج از بازه)
 *  • ارجاع‌یابی سوشال — پیوندهای t.me/x.com/truthsocial + اشاره‌های «@X در تلگرام/توییتر/تروث»،
 *    مسیرهای غیرکانالی/غیرحسابی رد؛ کلید نامزد سوشال (tg:/tw:/ts:)؛ کاشت بذر سوشال (ایدمپوتنت،
 *    ضد تکرار با منابع ربات و چرخهٔ توییت)
 *  • ارتقای پلتفرم‌آگاه — مدخل تلگرام/ایکس/تروث؛ پنج شرط ارتقا برای سوشال (feedOk آزموده‌شده)
 *  • آمار خاموشی — منبعِ degraded (۴۲۹ سندیکاسیون) شمرده نمی‌شود
 *  • ذخیره/بارگذاری state با خطوط خبری (lines)
 */
import { describe, expect, test } from 'bun:test';
import {
  extractSocialRefs,
  socialCandidateKey,
  socialDisplayName,
  addCandidateEvidence,
  seedSocialCandidates,
  buildPromotedSource,
  isKnownSource,
  shouldPromoteCandidate,
  loadResearchState,
  emptyResearchState,
  existingSocialKeys,
  SOCIAL_SEEDS,
  type ResearchState,
  type Candidate,
} from '../bot/research';
import {
  lineKeyOf,
  conceptOf,
  lexicalSimOf,
  newNewsLine,
  recordLineMember,
  lineShortlist,
  trimLines,
  topNewsLines,
  buildLineMatchPrompt,
  parseLineMatch,
  buildNewsLinesSection,
  LINE_MATCH_SYSTEM,
  LEXICAL_BRIDGE,
  type NewsLine,
  type LineMember,
} from '../bot/newsline';
import { updateSourceHealth, type SourceHealth } from '../bot/admin-alerts';

const iso = (ms: number) => new Date(ms).toISOString();
const T0 = Date.parse('2026-12-22T10:00:00Z');

// ═══════════════════════ موتور خط خبری (newsline.ts) ═══════════════════════

describe('خط خبری — کلید، مفهوم و شباهت واژگانی', () => {
  test('کلید خط از مفهوم پایدار است و مفهوم ۱۴۰ نویسه‌ای می‌شود', () => {
    const long = 'عنوان بسیار طولانی که باید کوتاه شود چون مفهوم نمایشی خط خبری حداکثر صد و چهل نویسه است و ادامه ندارد';
    expect(lineKeyOf('مفهوم')).toBe(lineKeyOf('مفهوم'));
    expect(lineKeyOf('مفهوم')).not.toBe(lineKeyOf('مفهوم دیگر'));
    expect(conceptOf(long).length).toBeLessThanOrEqual(140);
  });

  test('شباهت واژگانی: متن یکسان = ۱؛ ویرایش سنگین = پایین؛ بی‌ربط = ۰', () => {
    const a = 'حملهٔ موشکی به نفتکش در تنگه هرمز امروز صبح';
    const same = 'حملهٔ موشکی به نفتکش در تنگه هرمز امروز صبح';
    const edited = 'گزارش: حملهٔ موشکی به نفتکش در تنگه هرمز';
    const other = 'قیمت خودرو در بازار تهران امروز افزایش یافت';
    expect(lexicalSimOf(a, same)).toBeCloseTo(1, 1);
    expect(lexicalSimOf(a, edited)).toBeGreaterThan(0.5);
    expect(lexicalSimOf(a, other)).toBeLessThan(0.15);
  });
});

function founderMember(storyKey: string, atMs: number, source = 'ایرنا'): LineMember {
  return { storyKey, source, at: iso(atMs), title: 'حملهٔ موشکی به نفتکش در تنگه هرمز', lexicalSim: 1, joinedBy: 'lexical', joinedAt: iso(T0) };
}

describe('خط خبری — عضویت و اصلاح نخستین گوینده', () => {
  test('عضو بنیان‌گر خط را می‌سازد؛ عضو تکراری دوباره شمرده نمی‌شود', () => {
    const line = newNewsLine('حملهٔ موشکی به نفتکش', 'ایرنا', iso(T0), founderMember('k1', T0), iso(T0));
    expect(line.members.length).toBe(1);
    expect(line.semanticJoins).toBe(0);
    const again = recordLineMember(line, founderMember('k1', T0 + 3600_000));
    expect(again.added).toBe(false);
    expect(line.members.length).toBe(1);
  });

  test('اتصال مفهومیِ سست (شباهت زیر پل واژگانی) شمارندهٔ semanticJoins را می‌بَرد؛ ویرایش کم نه', () => {
    const line = newNewsLine('حملهٔ موشکی به نفتکش', 'ایرنا', iso(T0), founderMember('k1', T0), iso(T0));
    // شباهت پایین = بازنشرِ دستکاری‌شده‌ای که خوشه‌بندی واژگانی از دستش می‌انداخت
    recordLineMember(line, { ...founderMember('k2', T0 + 3600_000, 'مهر'), lexicalSim: 0.1, joinedBy: 'semantic' });
    expect(line.semanticJoins).toBe(1);
    // ویرایش کم (شباهت بالا) شمارندهٔ مفهومی نمی‌گیرد — خوشه‌بندی خودش می‌گرفت
    recordLineMember(line, { ...founderMember('k3', T0 + 7200_000, 'ایسنا'), lexicalSim: 0.6, joinedBy: 'semantic' });
    expect(line.semanticJoins).toBe(1);
    expect(line.members.length).toBe(3);
    expect(LEXICAL_BRIDGE).toBeGreaterThan(0.2); // مرز «ویرایش سنگین» معنادار است
  });

  test('عضوِ کهنه‌تر نخستین گویندهٔ خط را اصلاح می‌کند', () => {
    const line = newNewsLine('حملهٔ موشکی به نفتکش', 'ایرنا', iso(T0), founderMember('k1', T0), iso(T0));
    const res = recordLineMember(line, { ...founderMember('k0', T0 - 5400_000, 'ایلنا'), joinedBy: 'semantic', lexicalSim: 0.3 });
    expect(res.firstChanged).toBe(true);
    expect(line.firstSource).toBe('ایلنا');
    expect(Date.parse(line.firstAt!)).toBe(T0 - 5400_000);
  });
});

describe('خط خبری — پالایش کاندید، هرس، برترها', () => {
  const lines: Record<string, NewsLine> = {};
  lines[lineKeyOf('حملهٔ موشکی به نفتکش در تنگه هرمز')] = newNewsLine('حملهٔ موشکی به نفتکش در تنگه هرمز', 'ایلنا', iso(T0), founderMember('k1', T0), iso(T0));
  lines[lineKeyOf('نشست سران در ژنو دربارهٔ تجارت')] = newNewsLine('نشست سران در ژنو دربارهٔ تجارت', 'رویترز', iso(T0), founderMember('k2', T0), iso(T0));
  lines[lineKeyOf('قیمت خودرو در بازار تهران')] = newNewsLine('قیمت خودرو در بازار تهران', 'ایلنا', iso(T0), founderMember('k3', T0), iso(T0));

  test('پالایش سست: هم‌حوله می‌آید، بی‌ربط نمی‌آید؛ پنجرهٔ زمانی رعایت می‌شود', () => {
    const got = lineShortlist('حملهٔ پهپادی به نفتکش در تنگه هرمز امروز', lines, T0 - 48 * 3600_000);
    expect(got.map((l) => l.concept)).toContain('حملهٔ موشکی به نفتکش در تنگه هرمز');
    expect(got.map((l) => l.concept)).not.toContain('قیمت خودرو در بازار تهران');
    // پنجرهٔ بسته — خط کهنه کاندید نمی‌شود
    expect(lineShortlist('حملهٔ پهپادی به نفتکش در تنگه هرمز', lines, T0 + 10 * 86_400_000).length).toBe(0);
  });

  test('هرس: کهنسال‌ها می‌روند؛ سقف تعداد نگه داشته می‌شود', () => {
    const bag: Record<string, NewsLine> = {};
    for (let i = 0; i < 5; i++) {
      const k = lineKeyOf(`خط ${i} ${Math.random()}`);
      bag[k] = newNewsLine(`خط ${i}`, 'ایرنا', iso(T0), founderMember(`k${i}`, T0 - i * 86_400_000), iso(T0));
    }
    trimLines(bag, 3, 3 * 86_400_000, T0 + 3 * 86_400_000);
    expect(Object.keys(bag).length).toBeLessThanOrEqual(3);
    const old: Record<string, NewsLine> = {};
    old[lineKeyOf('کهنه')] = newNewsLine('کهنه', 'ایرنا', iso(T0), { ...founderMember('kx', T0), joinedAt: iso(T0 - 40 * 86_400_000) }, iso(T0));
    old[lineKeyOf('کهنه')].lastAt = iso(T0 - 40 * 86_400_000);
    trimLines(old, 10, 30 * 86_400_000, T0);
    expect(Object.keys(old).length).toBe(0);
  });

  test('برترها: فقط چندعضویِ فعالِ بازه — مرتب بر حسب اعضا', () => {
    const two = newNewsLine('دو عضوی', 'ایرنا', iso(T0), founderMember('a', T0), iso(T0));
    recordLineMember(two, { ...founderMember('b', T0 + 3600_000, 'مهر'), joinedBy: 'semantic', lexicalSim: 0.2 });
    const one = newNewsLine('تک‌عضوی', 'ایسنا', iso(T0), founderMember('c', T0), iso(T0));
    const bag: Record<string, NewsLine> = { [lineKeyOf('دو عضوی')]: two, [lineKeyOf('تک‌عضوی')]: one };
    const top = topNewsLines(bag, T0 - 86_400_000, 2, 12);
    expect(top.length).toBe(1);
    expect(top[0].concept).toBe('دو عضوی');
  });
});

describe('خط خبری — پرامپت و پارس داوری مدل', () => {
  test('پرامپت: خبر تازه + خطوط شماره‌دار + دستور مرز مفهوم', () => {
    const { system, user } = buildLineMatchPrompt('حملهٔ پهپادی به نفتکش در تنگه هرمز', ['حملهٔ موشکی به نفتکش', 'نشست ژنو']);
    expect(system).toBe(LINE_MATCH_SYSTEM);
    expect(system).toContain('JSON');
    expect(user).toContain('حملهٔ پهپادی به نفتکش در تنگه هرمز');
    expect(user).toContain('1. حملهٔ موشکی به نفتکش');
    expect(user).toContain('2. نشست ژنو');
  });

  test('پارس: شمارهٔ معتبر؛ null؛ نردهٔ کد؛ خارج از بازه و زباله = null', () => {
    expect(parseLineMatch('{"match": 2}', 3)).toBe(2);
    expect(parseLineMatch('```json\n{"match": 1}\n```', 3)).toBe(1);
    expect(parseLineMatch('{ "match" : null }', 3)).toBeNull();
    expect(parseLineMatch('{"match": 9}', 3)).toBeNull(); // خارج از بازه
    expect(parseLineMatch('مدل جواب نامعتبر داد', 3)).toBeNull();
    expect(parseLineMatch('', 3)).toBeNull();
    expect(parseLineMatch('{"match": 2}', 0)).toBeNull();
  });

  test('بخش گزارش خطوط خبری — جدول زنجیره + اتصال مفهومی', () => {
    const line = newNewsLine('حملهٔ موشکی به نفتکش', 'ایلنا', iso(T0), founderMember('k1', T0), iso(T0));
    recordLineMember(line, { ...founderMember('k2', T0 + 3600_000, 'مهر'), joinedBy: 'semantic', lexicalSim: 0.12 });
    const md = buildNewsLinesSection([line], 7);
    expect(md).toContain('۴) خطوط خبری');
    expect(md).toContain('| ۲ |');
    expect(md).toContain('ایرنا → مهر');
    expect(md).toContain('اتصال مفهومی');
    expect(buildNewsLinesSection([], 7)).toContain('هنوز خط چندعضوی');
  });
});

// ═══════════════════════ ارجاع‌یابی سوشال (research.ts) ═══════════════════════

describe('extractSocialRefs — پیوندها و اشاره‌های متنی', () => {
  test('پیوندهای مستقیم کانال/حساب کاویده می‌شوند', () => {
    const refs = extractSocialRefs('منبع خبر در t.me/mehrnews و https://t.me/isna94 و twitter.com/Reuters و https://x.com/cnnbrk نوشت؛ آرشیو: https://truthsocial.com/@realDonaldTrump');
    const map = new Map(refs.map((r) => [`${r.platform}:${r.handle}`, r.via]));
    expect(map.get('telegram:mehrnews')).toBe('link');
    expect(map.get('telegram:isna94')).toBe('link');
    expect(map.get('twitter:reuters')).toBe('link');
    expect(map.get('twitter:cnnbrk')).toBe('link');
    expect(map.get('truthsocial:realdonaldtrump')).toBe('link');
  });

  test('مسیرهای غیرکانالی/غیرحسابی رد می‌شوند', () => {
    const refs = extractSocialRefs('پیش‌نمایش https://t.me/s/mehrnews و دعوت https://t.me/joinchat/AbCdEf و جست‌وجوی x.com/search?q=news و x.com/i/status/123 و t.me/share/url');
    expect(refs.length).toBe(0);
  });

  test('اشاره‌های متنیِ دارای زمینه: تلگرام/توییتر/تروث — بدون زمینه نادیده', () => {
    const refs = extractSocialRefs('اطلاعیه در @IranIntlEnglish در توییتر منتشر شد؛ سخن در کانال تلگرامی @isna94 آمد؛ بیانیهٔ @realDonaldTrump در تروث سوشال صادر شد.');
    const got = refs.map((r) => `${r.platform}:${r.handle}`);
    expect(got).toContain('twitter:iranintlenglish');
    expect(got).toContain('telegram:isna94');
    expect(got).toContain('truthsocial:realdonaldtrump');
    // اشارهٔ لاتینِ بدون زمینه = نویز → استخراج نمی‌شود
    const bare = extractSocialRefs('کاربر @random_person چنین گفت');
    expect(bare.length).toBe(0);
  });

  test('تکرار پلتفرم+هندل یک‌بار می‌آید و هندل کوچک می‌شود', () => {
    const refs = extractSocialRefs('ببینید t.me/MehrNews و دوباره https://t.me/mehrnews');
    expect(refs.length).toBe(1);
    expect(refs[0].handle).toBe('mehrnews');
  });
});

describe('نامزد سوشال — کلید، ثبت شاهد، کاشت بذر، ارتقا', () => {
  test('کلید نامزد سوشال: پیشوند پلتفرمی + هندلِ بدون @', () => {
    expect(socialCandidateKey('telegram', 'MehrNews')).toBe('tg:mehrnews');
    expect(socialCandidateKey('twitter', '@Reuters')).toBe('tw:reuters');
    expect(socialCandidateKey('truthsocial', 'realDonaldTrump')).toBe('ts:realdonaldtrump');
    expect(socialDisplayName('telegram', 'mehrnews')).toContain('کانال تلگرام');
  });

  function freshState(): ResearchState { return emptyResearchState(); }

  test('ثبت شاهد سوشال: نامزد با هندل ساخته می‌شود و شاهد ارجاع می‌شمارَد', () => {
    const st = freshState();
    addCandidateEvidence(st, { name: '@mehrnews (کانال تلگرام)', domain: null, language: 'fa', platform: 'telegram', handle: 'MehrNews', kind: 'attrib', nowIso: iso(T0) });
    const c = st.candidates['tg:mehrnews'];
    expect(c).toBeDefined();
    expect(c.platform).toBe('telegram');
    expect(c.handle).toBe('mehrnews');
    expect(c.attribCredited).toBe(1);
  });

  test('کاشت بذر سوشال: تازه می‌نشیند؛ منبعِ موجود و حسابِ چرخهٔ توییت نمی‌نشیند؛ ایدمپوتنت', () => {
    const st = freshState();
    const existingSocial = new Set(['telegram:khabarnamehir']); // از پیش منبع ربات
    const tweets = new Set(['realdonaldtrump', 'truth/realdonaldtrump', 'mb_ghalibaf']);
    const n1 = seedSocialCandidates(st, SOCIAL_SEEDS, existingSocial, tweets, iso(T0));
    expect(n1).toBeGreaterThan(0);
    // بذر تلگرامِ از-پیش-منبع نمی‌نشیند؛ بذر تلگرامِ تازه می‌نشیند
    expect(st.candidates['tg:khabarnamehir']).toBeUndefined();
    expect(st.candidates['tg:mehrnews']).toBeDefined();
    expect(st.candidates['tw:reuters']).toBeDefined();
    // همهٔ بذرهای ایکسِ تازه آماده‌اند (ایکس بذری با هندل tweets.json ندارد)
    for (const s of SOCIAL_SEEDS) {
      if (s.platform !== 'twitter') continue;
      if (tweets.has(s.handle.toLowerCase())) expect(st.candidates[`tw:${s.handle.toLowerCase()}`]).toBeUndefined();
      else expect(st.candidates[`tw:${s.handle.toLowerCase()}`]).toBeDefined();
    }
    // ایدمپوتنت — کاشت دوباره چیزی اضافه نمی‌کند
    expect(seedSocialCandidates(st, SOCIAL_SEEDS, existingSocial, tweets, iso(T0 + 1000))).toBe(0);
  });

  test('بذر سوشال کلید نامزد از نوع tg/tw دارد و seeded=true است', () => {
    const st = freshState();
    seedSocialCandidates(st, SOCIAL_SEEDS, new Set(), new Set(['realdonaldtrump', 'truth/realdonaldtrump', 'mb_ghalibaf']), iso(T0));
    const c = st.candidates['tg:mehrnews'];
    expect(c.seeded).toBe(true);
    expect(c.feedOk).toBe(false); // آزمایش واقعی هنوز نشده
    expect(c.domain).toBeNull();
  });

  test('مدخل ارتقای پلتفرم‌آوار: تلگرام/ایکس/تروث شناسه و نشانی درست دارند', () => {
    const tg: Candidate = { name: 'مهر (کانال تلگرام)', domain: null, platform: 'telegram', handle: 'mehrnews', language: 'fa', region: 'ایران', feedUrl: null, feedOk: true, attribCredited: 3, searchHits: 1, externalFirsts: 0, firstSpottedAt: iso(T0), lastEvidenceAt: iso(T0), status: 'observing' };
    const s1 = buildPromotedSource(tg);
    expect(s1.platform).toBe('telegram');
    expect(s1.identifier).toBe('mehrnews');
    expect(s1.url).toBe('https://t.me/mehrnews');
    const tw: Candidate = { ...tg, platform: 'twitter', handle: 'Reuters', language: 'en', region: 'بین‌الملل' };
    const s2 = buildPromotedSource(tw);
    expect(s2.platform).toBe('twitter');
    expect(s2.identifier).toBe('reuters');
    expect(s2.url).toBe('https://x.com/Reuters');
    const ts: Candidate = { ...tg, platform: 'truthsocial', handle: 'realDonaldTrump', language: 'en' };
    const s3 = buildPromotedSource(ts);
    expect(s3.platform).toBe('truthsocial');
    expect(s3.url).toBe('https://truthsocial.com/@realDonaldTrump');
    // rss همان رفتار قبلی — identifier فید
    const rss: Candidate = { ...tg, platform: undefined, handle: null, domain: 'example.com', feedUrl: 'https://example.com/feed' };
    expect(buildPromotedSource(rss).identifier).toBe('https://example.com/feed');
  });

  test('پنج شرط ارتقا: سوشالِ feedOk-دار بدون feedUrl هم ردِ پادبند نمی‌شود؛ rss بدون فید رد', () => {
    const base = { minScore: 8, minDays: 3, promotedToday: 0, perDay: 5, totalSources: 10, maxSources: 220 };
    const social: Candidate = { name: '@mehrnews', domain: null, platform: 'telegram', handle: 'mehrnews', language: 'fa', feedUrl: null, feedOk: true, attribCredited: 3, searchHits: 1, externalFirsts: 0, firstSpottedAt: iso(T0 - 4 * 86_400_000), lastEvidenceAt: iso(T0), status: 'observing' };
    expect(shouldPromoteCandidate(social, T0, base)).toBe(true);
    const socialNoFeed: Candidate = { ...social, feedOk: false };
    expect(shouldPromoteCandidate(socialNoFeed, T0, base)).toBe(false);
    const rssNoFeed: Candidate = { ...social, platform: undefined, handle: null, domain: 'example.com', feedUrl: null };
    expect(shouldPromoteCandidate(rssNoFeed, T0, base)).toBe(false);
  });

  test('isKnownSource — تطبیق پلتفرم+هندل سوشالِ تکراری', () => {
    const srcs = [
      { name: 'خبرگزاری مهر (کانال تلگرام)', platform: 'telegram', identifier: 'mehrnews', url: 'https://t.me/mehrnews', language: 'fa', region: 'ایران' },
      { name: 'رویترز (ایکس)', platform: 'twitter', identifier: 'Reuters', language: 'en', region: 'بین‌الملل' },
    ];
    expect(isKnownSource(srcs, { name: 'هر چه', domain: null, feedUrl: null, platform: 'telegram', handle: 'mehrnews' })).toBe(true);
    expect(isKnownSource(srcs, { name: 'هر چه', domain: null, feedUrl: null, platform: 'twitter', handle: 'Reuters' })).toBe(true);
    expect(isKnownSource(srcs, { name: 'هر چه', domain: null, feedUrl: null, platform: 'telegram', handle: 'isna94' })).toBe(false);
  });

  test('existingSocialKeys — کلیدهای «platform:handle» منابع سوشالِ فعلی', () => {
    const keys = existingSocialKeys([
      { name: 'مهر', platform: 'telegram', identifier: 'MehrNews', language: 'fa', region: 'ایران' },
      { name: 'رویترز', platform: 'twitter', identifier: 'reuters', language: 'en', region: 'بین‌الملل' },
      { name: 'بی‌بی‌سی', platform: 'rss', identifier: 'https://feeds.bbci.co.uk/news/rss.xml', language: 'en', region: 'بریتانیا' },
    ] as never);
    expect(keys.has('telegram:mehrnews')).toBe(true);
    expect(keys.has('twitter:reuters')).toBe(true);
    expect(keys.size).toBe(2);
  });
});

// ═══════════════════════ degraded و ذخیره state ═══════════════════════

describe('آمار خاموشی — منبع degraded شمرده نمی‌شود (۴۲۹ ایکس)', () => {
  test('منبعِ سالم ساعت را رفرش می‌کند؛ degraded نه؛ خط معمولی می‌شمارد', () => {
    const health: SourceHealth = {
      lastOkAt: { 'رویترز (ایکس)': iso(T0 - 2 * 86_400_000), 'فید خراب': iso(T0 - 2 * 86_400_000) },
      alertedAt: {},
    };
    const { health: h1, alerts } = updateSourceHealth(health, [
      { name: 'رویترز (ایکس)', ok: false, degraded: true }, // ۴۲۹ — نامعلوم
      { name: 'فید خراب', ok: false }, // خرابیِ واقعی
      { name: 'ایرنا', ok: true },
    ], new Date(T0 + 3 * 86_400_000), { silentDays: 3, reAlertDays: 3 });
    // منبعِ degraded شمارش خاموشی نمی‌گیرد (آخرین سلامتش می‌مانَد؛ اعلان خاموشی نمی‌گیرد)
    expect(alerts.map((a) => a.name)).not.toContain('رویترز (ایکس)');
    expect(alerts.map((a) => a.name)).toContain('فید خراب');
    expect(h1.lastOkAt?.['ایرنا']).toBe(iso(T0 + 3 * 86_400_000));
  });
});

describe('loadResearchState — خطوط خبری در state می‌مانند', () => {
  test('state بدون فایل از صفر با lines خالی؛ state با lines دورتراز', () => {
    const fresh = loadResearchState('/tmp/definitely-missing-research-state.json');
    expect(fresh.lines).toEqual({});
    // دورتراز: write → load
    const path = '/tmp/dec22-newsline-state-test.json';
    const st = emptyResearchState();
    const line = newNewsLine('حملهٔ موشکی به نفتکش', 'ایلنا', iso(T0), founderMember('k1', T0), iso(T0));
    st.lines[line.key] = line;
    require('node:fs').writeFileSync(path, JSON.stringify(st));
    const back = loadResearchState(path);
    expect(back.lines[line.key].concept).toBe('حملهٔ موشکی به نفتکش');
    expect(back.lines[line.key].members.length).toBe(1);
    require('node:fs').unlinkSync(path);
  });
});
