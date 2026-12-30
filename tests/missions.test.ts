/**
 * تست‌های مأموریت‌های پرامپت سودر v2.0:
 * مدارشکن، دسته‌بندی قانون‌محور، استخراج رفرنس، خوشه‌بندی/خط زمانی
 */
import { describe, test, expect } from 'bun:test';
import { tokenize, sim, candidatePairs, UnionFind, buildTimelineNodes, CLUSTER_THRESHOLD, isDigestPost } from '../src/lib/pipeline/clustering';
import { ruleCategorize, ruleImportance, RULE_KEYWORDS } from '../src/lib/pipeline/rules';
import { extractReferences } from '../src/lib/pipeline/references';

// ---------- خوشه‌بندی قطعی ----------

describe('خوشه‌بندی قطعی', () => {
  test('توکن‌سازی: فارسی نرمال، حذف اعداد و لینک', () => {
    const t = tokenize('مذاکرات وین https://example.com/x ۱۴۰۴ درباره ایران');
    expect(t.has('مذاکرات')).toBe(true);
    expect(t.has('وین')).toBe(true);
    expect([...t].some((w) => /^\d+$/.test(w))).toBe(false);
  });

  test('شباهت: یکسان=۱، بی‌ربط=۰', () => {
    const a = tokenize('توافق هسته‌ای ایران و آمریکا در ژنو');
    expect(sim(a, a)).toBe(1);
    expect(sim(a, tokenize('بازار سهام بورس تهران قیمت دلار'))).toBe(0);
    expect(sim(new Set(), a)).toBe(0);
  });

  test('candidatePairs: فقط جفت‌های دارای واژه نادر مشترک', () => {
    const items = [
      { id: 'a', tokens: tokenize('حمله موشکی ایران به پایگاه') },
      { id: 'b', tokens: tokenize('حمله موشکی ایران به پایگاه نظامی') },
      { id: 'c', tokens: tokenize('قیمت دلار در بازار آزاد') },
    ];
    const pairs = candidatePairs(items);
    expect(pairs.some(([x, y]) => (x === 'a' && y === 'b') || (x === 'b' && y === 'a'))).toBe(true);
    expect(pairs.some(([x, y]) => x === 'c' || y === 'c')).toBe(false);
  });

  test('Union-Find: ادغام و گروه‌بندی', () => {
    const uf = new UnionFind();
    ['a', 'b', 'c', 'd'].forEach((x) => uf.add(x));
    uf.union('a', 'b');
    uf.union('b', 'c');
    const groups = uf.groups();
    const g = groups.get(uf.find('a'))!;
    expect(g.sort()).toEqual(['a', 'b', 'c']);
    expect(groups.get(uf.find('d'))).toEqual(['d']);
  });

  test('دایجست گوگل‌نیوز: فهرست چندپیوندی خبر واحد نیست', () => {
    const digest = 'عنوان یکی - منبع\n<a href="https://news.google.com/rss/articles/AAA">۱</a>\n<a href="https://news.google.com/rss/articles/BBB">۲</a>';
    expect(isDigestPost(digest)).toBe(true);
    const single = 'سرقة 6.3 مليار دولار من بينانس - العربية\n<a href="https://news.google.com/rss/articles/CCC">لینک</a>';
    expect(isDigestPost(single)).toBe(false);
    expect(isDigestPost('خبر بدون هیچ پیوندی درباره اقتصاد ایران')).toBe(false);
  });

  test('خط زمانی: کهن‌ترین = منشأ، یال نقل = بیشینه شباهت با پیشین‌ها', () => {
    const base = 'سازمان ملل خواستار توقف فوری درگیری‌ها در غزه شد و آتش‌بس فوری خواستار توقف شد';
    const posts = [
      {
        id: 'p2', content: base + ' با تغییرات جزئی دیگر', publishedAt: new Date('2026-01-02T10:00:00Z'),
        sourceId: 's2', sourceName: 'منبع دوم', platform: 'telegram', url: null, language: 'fa',
      },
      {
        id: 'p1', content: base, publishedAt: new Date('2026-01-02T09:00:00Z'),
        sourceId: 's1', sourceName: 'منبع اول', platform: 'rss', url: 'http://x', language: 'fa',
      },
      {
        id: 'p3', content: 'خبر کاملاً متفاوت درباره اقتصاد و تورم و دلار', publishedAt: new Date('2026-01-02T11:00:00Z'),
        sourceId: 's3', sourceName: 'منبع سوم', platform: 'web', url: null, language: 'fa',
      },
    ];
    const nodes = buildTimelineNodes(posts);
    expect(nodes[0].postId).toBe('p1'); // کهن‌ترین
    expect(nodes[0].isOrigin).toBe(true);
    expect(nodes[1].postId).toBe('p2');
    expect(nodes[1].isOrigin).toBe(false);
    expect(nodes[1].quoteFromPostId).toBe('p1'); // نقل از منبع اول
    expect(nodes[1].quoteSim!).toBeGreaterThanOrEqual(CLUSTER_THRESHOLD);
    expect(nodes[1].delayMin).toBe(60);
    // p3 بی‌ربط: یال نقل ندارد
    expect(nodes[2].quoteFromPostId).toBeNull();
  });
});

// ---------- دسته‌بندی قانون‌محور ----------

describe('دسته‌بندی قانون‌محور', () => {
  test('خبر نظامی → military', () => {
    const r = ruleCategorize('حمله موشکی ارتش به پایگاه نظامی؛ پهپاد و جنگنده در رزمایش بزرگ شرکت کردند');
    expect(r.best?.slug).toBe('military');
    expect(r.best!.score).toBeGreaterThanOrEqual(4);
  });

  test('خبر اقتصادی → economy', () => {
    const r = ruleCategorize('نرخ تورم و قیمت دلار در بازار اعلام شد؛ بانک مرکزی بودجه سالانه را تصویب کرد');
    expect(r.best?.slug).toBe('economy');
  });

  test('خبر ورزشی → sports', () => {
    const r = ruleCategorize('تیم ملی فوتبال در لیگ قهرمانان با گل بازیکن استقلال به مرحله نیمه نهایی رسید');
    expect(r.best?.slug).toBe('sports');
  });

  test('متن بی‌تطبیق → نامشخص صادقانه (best=null)', () => {
    const r = ruleCategorize('این یک متن ساده بدون کلیدواژه تخصصی است');
    expect(r.best).toBeNull();
  });

  test('امتیاز اهمیت: واژه‌های بحرانی امتیاز می‌دهند و سقف ۵ دارد', () => {
    expect(ruleImportance('حمله و انفجار و کشته و زخمی و ترور و جنگ')).toBe(5);
    expect(ruleImportance('متن ساده خبری بدون رخداد مهم')).toBe(1);
  });

  test('دیکشنری: همه ۱۲ دسته دارای کلیدواژه', () => {
    expect(Object.keys(RULE_KEYWORDS).length).toBe(12);
    for (const [slug, terms] of Object.entries(RULE_KEYWORDS)) {
      expect(terms.length).toBeGreaterThan(5);
      expect(slug).toBeTruthy();
    }
  });
});

// ---------- استخراج رفرنس ----------

describe('استخراج رفرنس', () => {
  test('به نقل از → منبع_نقل‌قول', () => {
    const refs = extractReferences('به نقل از رویترز، توافق امضا شد.');
    expect(refs.some((r) => r.refType === 'منبع_نقل‌قول' && (r.target || '').includes('رویترز'))).toBe(true);
  });

  test('طبق گزارش → آمار_و_گزارش', () => {
    const refs = extractReferences('طبق گزارش آژانس بین‌المللی انرژی، تولید افزایش یافت.');
    expect(refs.some((r) => r.refType === 'آمار_و_گزارش' && (r.target || '').includes('آژانس'))).toBe(true);
  });

  test('در پی → رویداد_تاریخی', () => {
    const refs = extractReferences('در پی حمله هفته گذشته به فرودگاه، پروازها لغو شد.');
    expect(refs.some((r) => r.refType === 'رویداد_تاریخی')).toBe(true);
  });

  test('سال میلادی و شمسی → رویداد_تاریخی سال‌دار', () => {
    const refs = extractReferences('این تصمیم یادآور جنگ ۱۴۰۴ است و شبیه بحران 2020 بود.');
    const yearRefs = refs.filter((r) => (r.target || '').includes('سال'));
    expect(yearRefs.length).toBeGreaterThanOrEqual(2);
  });

  test('متن بدون رفرنس → خروجی خالی', () => {
    expect(extractReferences('هیچ ارجاعی در این جمله نیست.')).toEqual([]);
  });
});
