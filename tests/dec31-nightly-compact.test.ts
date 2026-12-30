/**
 * آزمونهای ۳۱ دسامبر ۲۰۲۶ — ممیزی شبانهٔ ۳۰ دسامبر (جاب ۵۸۷۹۹۳، ۲۳:۰۰ تهران)
 *
 * یافتههای زنده (لاگ Actions ۱۸:۲۱Z–۲۰:۵۱Z + state روی bot-state):
 *  • adminHealth.failStreak = ۱۲ از ۱۸:۳۶Z؛ هشدارهای «۳/۵/۷/۹/۱۱ چرخهٔ پیاپی ناموفق» هر ۲۰ دقیقه.
 *  • ریشه: تا عصر سهمیهٔ روزانهٔ همهٔ ۵ کلید جمینی ۴۲۹ میشود (از ~۱۶:۰۰ تهران تا صبح) و
 *    «زنجیرهٔ تحلیل شبانه» (اسلات ۲۲:۰۰) هر ۱۰ دقیقه تا نیمهشب دوباره تلاش میکند و میشکند:
 *      openrouter ۴۲۹ free-models-per-day؛ pollinations ۴۱۳ (پیام ~۴۴هزار نویسه، سقف ۱۶هزار)؛
 *      zai «Configuration file not found» (SDK فقط فایل .z-ai-config میخواند — در رانر نیست).
 *    نتیجه: تحلیل شبانه از ۲۰ نوامبر تقریباً هر شب ناموفق — فقط ۱۲–۲۴ و ۱۲–۲۹ در حافظه است.
 *  • گزارش چرخه «sent: ۱۴/۲۲» میداد در حالی که ممیزی هیچ ارسالی نداشت — در حالت بست، صفگذاری
 *    هم در sent شمرده میشد (queued در sendForategory درست شمرده میشد، sent نه).
 *
 * پوشش این فایل:
 *  ۱) fitNightlyCompact — بودجهٔ نویسه، رتبهٔ اهمیت، ترتیب زمانی، حداقل رویداد، بودجهٔ منفی.
 *  ۲) شبیهسازی اندازهٔ واقعی: پرامپت ۵۶۴۱ + قاب ~۹۰۰ → پیام فشرده ≤ ۱۶۰۰۰−۱۲۰۰.
 *  ۳) isSmallContextProvider.
 *  ۴) سیمکشی chainCall contentFor — pollinations پیام فشرده، تأمینکنندهٔ دیگر پیام کامل.
 *  ۵) ensureZaiConfigFromEnv — نوشتن ~/.z-ai-config از ZAI_API_KEY/ZAI_BASE_URL؛ نبود → بدون فایل؛
 *     موجود → بازنویسی نمیشود؛ کلید هرگز در لاگ.
 *  ۶) sent در حالت بست شمرده نمیشود (سیمکشی منبع) + env های ZAI در workflow.
 */
import { describe, test, expect, afterEach, beforeEach } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  fitNightlyCompact, isSmallContextProvider, SMALL_CONTEXT_CHAR_LIMIT, SMALL_CONTEXT_SAFETY_CHARS,
  COMPACT_NIGHTLY_MIN_ITEMS, DEFAULT_SYSTEM_NIGHTLY, type NightlyAnalysis,
} from '../bot/nightly';
import { buildHourlyCorpus, type MergedItem } from '../bot/hourly';
import { chainCall, ensureZaiConfigFromEnv, resetQuotaCooldown, buildChain, zaiConfigFileExists } from '../bot/bot';

const SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
const YML = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

function item(i: number, text: string, at = `2026-12-30T${String(8 + Math.floor(i / 12)).padStart(2, '0')}:${String((i * 5) % 60).padStart(2, '0')}:00Z`): MergedItem {
  return { id: `id-${i}`, source: `منبع ${i}`, text, at, ids: [`id-${i}`], sources: [`منبع ${i}`], verified: false };
}

describe('(۱) fitNightlyCompact — برش پیکرهٔ شبانه در بودجهٔ نویسه', () => {
  test('بودجه = سقف − حاشیه − سیستم − قاب؛ پیکره هرگز از بودجه فراتر نمیرود', () => {
    const items = Array.from({ length: 60 }, (_, i) => item(i, `خبر ${i} `.repeat(30))); // ~210 نویسه
    const plan = fitNightlyCompact(items, { systemChars: 5_641, frameChars: 900, buildCorpus: buildHourlyCorpus, score: (t) => Number(t.match(/خبر (\d+)/)?.[1] ?? 0) });
    expect(plan.budget).toBe(SMALL_CONTEXT_CHAR_LIMIT - SMALL_CONTEXT_SAFETY_CHARS - 5_641 - 900);
    expect(plan.corpus.length).toBeLessThanOrEqual(plan.budget);
    expect(plan.usable).toBe(true);
    expect(plan.dropped).toBe(60 - plan.items.length);
    expect(plan.dropped).toBeGreaterThan(0); // ۶۰ رویداد × ~۲۶۰ نویسه در ~۸۲۵۹ نویسه جا نمیشود
    expect(5_641 + 900 + plan.corpus.length).toBeLessThanOrEqual(SMALL_CONTEXT_CHAR_LIMIT - SMALL_CONTEXT_SAFETY_CHARS);
  });

  test('رتبهٔ اهمیت: پرامتیازترینها میمانند؛ خروجی به ترتیب زمانی (روایت روز)', () => {
    const items = Array.from({ length: 40 }, (_, i) => item(i, `خبر ${i} `.repeat(30)));
    const plan = fitNightlyCompact(items, { systemChars: 5_641, frameChars: 900, buildCorpus: buildHourlyCorpus, score: (t) => Number(t.match(/خبر (\d+)/)?.[1] ?? 0) * -1 }); // شمارهٔ کوچکتر = مهمتر
    expect(plan.items.length).toBeLessThan(40);
    const ids = plan.items.map((x) => Number(x.id.slice(3)));
    expect(Math.max(...ids)).toBeLessThan(40); // فقط شمارههای کوچک (پرامتیاز) میمانند
    // پرامتیازترینها دقیقاً همان پیشوند ۰..n−1 هستند (شمارهٔ کوچکتر = مهمتر)
    expect([...ids].sort((a, b) => a - b)).toEqual(Array.from({ length: plan.items.length }, (_, i) => i));
    const times = plan.items.map((x) => x.at);
    expect([...times].sort()).toEqual(times); // ترتیب زمانی
  });

  test('همه جا میشوند → صفر حذف، usable', () => {
    const items = Array.from({ length: 10 }, (_, i) => item(i, `کوتاه ${i}`));
    const plan = fitNightlyCompact(items, { systemChars: 1_000, frameChars: 100, buildCorpus: buildHourlyCorpus });
    expect(plan.dropped).toBe(0);
    expect(plan.items.length).toBe(10);
    expect(plan.usable).toBe(true);
  });

  test('بودجهٔ منفی (پرامپت+قاب بزرگتر از سقف) → unusable و بدون پیکره', () => {
    const plan = fitNightlyCompact([item(1, 'x'.repeat(100))], { systemChars: 20_000, frameChars: 100, buildCorpus: buildHourlyCorpus });
    expect(plan.usable).toBe(false);
    expect(plan.items).toHaveLength(0);
    expect(plan.dropped).toBe(1);
  });

  test('کمتر از حداقل رویداد (۸) → unusable؛ اما روزِ کوچکتر از ۸ رویداد → usable با همه', () => {
    const tight = fitNightlyCompact(Array.from({ length: 30 }, (_, i) => item(i, 'x'.repeat(300))), { systemChars: 5_641, frameChars: 7_500, buildCorpus: buildHourlyCorpus }); // بودجه ≈ ۱۶۵۹ → ~۵ رویداد
    expect(tight.usable).toBe(false);
    expect(tight.items.length).toBeLessThan(COMPACT_NIGHTLY_MIN_ITEMS);
    const smallDay = fitNightlyCompact(Array.from({ length: 4 }, (_, i) => item(i, 'کوتاه')), { systemChars: 100, frameChars: 100, buildCorpus: buildHourlyCorpus });
    expect(smallDay.usable).toBe(true);
    expect(smallDay.items).toHaveLength(4);
  });

  test('maxItems سقف انتخاب است', () => {
    const items = Array.from({ length: 50 }, (_, i) => item(i, 'کوتاه'));
    const plan = fitNightlyCompact(items, { systemChars: 100, frameChars: 100, buildCorpus: buildHourlyCorpus, maxItems: 20 });
    expect(plan.items.length).toBe(20);
    expect(plan.dropped).toBe(30);
  });
});

describe('(۲) شبیهسازی اندازهٔ واقعی — پیام شبانهٔ ۳۰ دسامبر', () => {
  test('پرامپت ۵۶۴۱ + قاب فشرده ~۹۰۰ + ۱۸۴ رویداد → پیام ≤ سقف−حاشیه و ≥ ۸ رویداد', () => {
    expect(DEFAULT_SYSTEM_NIGHTLY.length).toBeGreaterThan(4_000); // واقعی: ۵۶۴۱
    const items = Array.from({ length: 184 }, (_, i) => item(i, `رویداد روز ${i} `.repeat(24))); // ~۳۳۰ نویسه → برش ۲۲۰
    const frame = 'قاب فشرده '.repeat(80); // ~۹۶۰ نویسه
    const plan = fitNightlyCompact(items, { systemChars: DEFAULT_SYSTEM_NIGHTLY.length, frameChars: frame.length, buildCorpus: buildHourlyCorpus, score: () => 0 });
    expect(plan.usable).toBe(true);
    expect(plan.items.length).toBeGreaterThanOrEqual(COMPACT_NIGHTLY_MIN_ITEMS);
    expect(DEFAULT_SYSTEM_NIGHTLY.length + frame.length + plan.corpus.length).toBeLessThanOrEqual(SMALL_CONTEXT_CHAR_LIMIT - SMALL_CONTEXT_SAFETY_CHARS);
    expect(plan.items.length).toBeGreaterThan(15); // ~۳۰ رویداد کلیدی
    expect(plan.items.length).toBeLessThan(184);
  });
});

describe('(۳) تأمینکنندهٔ کمظرفیت', () => {
  test('pollinations فقط؛ gemini/zai/openrouter نه', () => {
    expect(isSmallContextProvider('pollinations')).toBe(true);
    expect(isSmallContextProvider('gemini-2')).toBe(false);
    expect(isSmallContextProvider('zai')).toBe(false);
    expect(isSmallContextProvider(undefined)).toBe(false);
  });
});

describe('(۴) سیمکشی chainCall — پیامِ متناسب با ظرفیت تأمینکننده', () => {
  const realFetch = globalThis.fetch;
  const bodies: { url: string; content: string }[] = [];
  beforeEach(() => { resetQuotaCooldown(); bodies.length = 0; });
  afterEach(() => { globalThis.fetch = realFetch; });
  test('pollinations پیام فشرده میگیرد؛ بدون contentFor پیام کامل — و نبودِ تأمینکنندهٔ کمظرفیت در contentFor → پیام کامل', async () => {
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}')) as { messages: Array<{ role: string; content: string }>; model: string };
      bodies.push({ url, content: body.messages[body.messages.length - 1].content });
      return new Response(JSON.stringify({ choices: [{ message: { content: 'پاسخ' } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const full = 'پیام کامل '.repeat(400);
    const compact = 'پیام فشرده کوتاه';
    const r1 = await chainCall('سیستم', full, { contentFor: (p) => (p.id === 'pollinations' ? compact : undefined), timeoutMs: 5_000 });
    expect(r1.ok).toBe(true);
    expect(r1.providerId).toBe('pollinations'); // در محیط تست: بدون کلید جمینی/openrouter → pollinations اولین زنده
    expect(bodies.at(-1)!.content).toBe(compact);
    const r2 = await chainCall('سیستم', full, { timeoutMs: 5_000 });
    expect(r2.ok).toBe(true);
    expect(bodies.at(-1)!.content).toBe(full);
    // تأمینکنندهٔ بزرگ (gemini) از contentFor پیام کامل میگیرد — تابع برای او undefined میدهد
    let asked: string[] = [];
    const r3 = await chainCall('سیستم', full, { timeoutMs: 5_000, contentFor: (p) => { asked.push(p.id); return p.id === 'pollinations' ? compact : undefined; } });
    expect(r3.ok).toBe(true);
    expect(asked.length).toBeGreaterThan(0);
    expect(bodies.at(-1)!.content).toBe(compact);
    // زنجیرهٔ تست بدون کلید: pollinations هست، gemini نیست — سیمکشی منبع در runNightlyAnalysis:
    expect(buildChain().some((p) => p.id === 'pollinations')).toBe(true);
    expect(SRC).toContain("isSmallContextProvider(pr.id) && compactPlan.usable ? compactUserMsg : userMsg");
    expect(SRC).toContain("const r = await rawCall(p, systemPrompt, opts.contentFor?.(p) || userContent,");
    expect(SRC).toContain('compactItems: corpusCount');
  });
});

describe('(۵) ensureZaiConfigFromEnv — پیکربندی GLM از سکرتهای Actions', () => {
  let cur = '';
  beforeEach(() => { cur = mkdtempSync(join(tmpdir(), 'zai-cfg-')); });
  afterEach(() => { rmSync(cur, { recursive: true, force: true }); });
  test('هر دو متغیر → ~/.z-ai-config با JSON درست و مجوز ۶۰۰', async () => {
    const r = await ensureZaiConfigFromEnv({ ZAI_API_KEY: ' key-123 ', ZAI_BASE_URL: 'https://api.example.com/v4' }, cur);
    expect(r).toEqual({ ok: true, reason: 'written' });
    const p = join(cur, '.z-ai-config');
    expect(existsSync(p)).toBe(true);
    expect(JSON.parse(readFileSync(p, 'utf8'))).toEqual({ baseUrl: 'https://api.example.com/v4', apiKey: 'key-123' });
    expect(statSync(p).mode & 0o777).toBe(0o600);
  });
  test('متغیر ناقص → بدون فایل؛ دلیل دقیق', async () => {
    const r1 = await ensureZaiConfigFromEnv({ ZAI_BASE_URL: 'https://api.example.com/v4' }, cur);
    expect(r1).toEqual({ ok: false, reason: 'ZAI_API_KEY' });
    const r2 = await ensureZaiConfigFromEnv({ ZAI_API_KEY: 'k' }, cur);
    expect(r2).toEqual({ ok: false, reason: 'ZAI_BASE_URL' });
    expect(existsSync(join(cur, '.z-ai-config'))).toBe(false);
  });
  test('فایل موجود هرگز بازنویسی نمیشود', async () => {
    writeFileSync(join(cur, '.z-ai-config'), JSON.stringify({ baseUrl: 'https://keep/v1', apiKey: 'keep' }));
    const r = await ensureZaiConfigFromEnv({ ZAI_API_KEY: 'new', ZAI_BASE_URL: 'https://new/v4' }, cur);
    expect(r).toEqual({ ok: true, reason: 'exists' });
    expect(JSON.parse(readFileSync(join(cur, '.z-ai-config'), 'utf8')).apiKey).toBe('keep');
  });
  test('zaiConfigFileExists — سه مسیر SDK: پوشهٔ جاری / خانه / etc', () => {
    const noEtc = join(cur, 'no-etc-config');
    expect(zaiConfigFileExists(cur, cur, noEtc)).toBe(false);
    writeFileSync(join(cur, '.z-ai-config'), '{}');
    expect(zaiConfigFileExists(cur, join(cur, 'nohome'), noEtc)).toBe(true); // پوشهٔ جاری
    expect(zaiConfigFileExists(join(cur, 'nocwd'), cur, noEtc)).toBe(true); // خانه
    const etc = join(cur, 'etc-config');
    writeFileSync(etc, '{}');
    expect(zaiConfigFileExists(join(cur, 'nocwd'), join(cur, 'nohome'), etc)).toBe(true); // etc
  });
  test('سیمکشی: تابع قبل از import SDK صدا میشود؛ کلید در لاگ نمیآید؛ env در workflow', () => {
    expect(SRC).toContain('const cfgEnv = await ensureZaiConfigFromEnv();');
    expect(SRC).not.toMatch(/console\.(log|warn|error)\([^)]*apiKey/);
    expect(YML).toContain('ZAI_API_KEY: ${{ secrets.ZAI_API_KEY }}');
    expect(YML).toContain('ZAI_BASE_URL: ${{ secrets.ZAI_BASE_URL }}');
  });
});

describe('(۶) sent در حالت بست — گزارش صادقانهٔ چرخه', () => {
  test('هر دو فراخوانی sendForCategory در مسیر خبر: sent فقط در غیربست', () => {
    expect(SRC).toContain('if (!bundleMode) summary.sent++;');
    expect(SRC).not.toMatch(/sendForCategory\([^)]*\)\)\) \{ summary\.sent\+\+;/);
    expect(SRC.match(/if \(!bundleMode\) summary\.sent\+\+;/g)?.length).toBe(2);
  });
  test('حافظهٔ شبانه: compactItems اختیاری در سابقه', () => {
    const a: NightlyAnalysis = { dateKey: '2026-12-30', at: 'x', text: 't', items: 184, compactItems: 31 };
    expect(a.compactItems).toBe(31);
  });
});
