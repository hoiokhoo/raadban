/**
 * خواستهٔ کاربر ۱۰ دسامبر ۲۰۲۶ — بستهٔ سوم (تست‌های ساختاری و خالص):
 *  ۱) «قیمت جهانی نفت/بیت‌کوین میخوام باشه» — بیت‌کوین جهانی (دلار) + نفت WTI کنار برنت،
 *     در پیام متنی گزارش بازار و کارت دارایی‌ها.
 *  ۲) «برای هوشمندی هر چیز بیشتر ربات و یا ارتقای ربات هر پیشنهادی داره اعمال کن» —
 *     خنک‌سازی تأمین‌کنندگان AI کم‌سهمیه تا پایان چرخه + هرس کهنگی صف انتشار (TTL).
 *  ۳) «اطلاعیه فروش خودرو و هواشناسی از حالت عکس در اومدن! درستشون کن» —
 *     ترنسکد PNG بزرگ به JPEG پیش از آپلود (ریشهٔ timeout هواشناسی) + بازگشت کارت
 *     اطلاعیهٔ فروش + صداقت ثبت viaCard.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCoinGeckoBtc, parseCoinbaseSpot, parseStooqClose, formatMarketMessage, type Quote } from '../bot/market';
import { pruneStaleBundleItems, isStaleBundleItem, type BundleItem } from '../bot/bundle';
import { assetsSectionsOf } from '../bot/assets-card';
import { isQuotaExhaustedError, effectiveChain, planPhotoTranscode, PHOTO_JPEG_TRANSCODE_MIN } from '../bot/bot';

const SRC = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
const YML = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

// ---------- (۱) قیمت جهانی نفت/بیت‌کوین — پارسرهای خالص ----------

describe('پارسرهای قیمت جهانی — کوین‌گیکو/کوین‌بیس/stooq (خواستهٔ ۱۰ دسامبر)', () => {
  test('کوین‌گیکو — قیمت + درصد ۲۴ساعته', () => {
    const g = parseCoinGeckoBtc('{"bitcoin":{"usd":123456.78,"usd_24h_change":2.31}}');
    expect(g).not.toBeNull();
    expect(g!.usd).toBeCloseTo(123456.78, 2);
    expect(g!.changePct24h).toBeCloseTo(2.31, 2);
    expect(g!.srcLabel).toBe('CoinGecko');
  });

  test('کوین‌گیکو — پاسخ خراب/خالی → null صادقانه', () => {
    expect(parseCoinGeckoBtc('{"bitcoin":{}}')).toBeNull();
    expect(parseCoinGeckoBtc('not json')).toBeNull();
    expect(parseCoinGeckoBtc('{"bitcoin":{"usd":0}}')).toBeNull();
  });

  test('کوین‌بیس — پشتیبان بدون درصد', () => {
    const c = parseCoinbaseSpot('{"data":{"amount":"119000.5"}}');
    expect(c).not.toBeNull();
    expect(c!.usd).toBeCloseTo(119000.5, 2);
    expect(c!.srcLabel).toBe('Coinbase');
    expect(c!.changePct24h).toBeUndefined();
    expect(parseCoinbaseSpot('{"data":{"amount":"-3"}}')).toBeNull();
  });

  test('stooq CSV — close برنت (cb.f) و WTI (cl.f)', () => {
    const csv = 'Symbol,Date,Time,Open,High,Low,Close,Volume\ncb.f,2026-12-10,17:00,73.2,74.1,72.8,73.95,0\n';
    expect(parseStooqClose(csv)).toBeCloseTo(73.95, 2);
    expect(parseStooqClose('only header')).toBeNull();
    expect(parseStooqClose('a,b,c,d,e,f,g,h\ncl.f,,,-1,-1,-1,0.2,0')).toBeNull(); // ۰٫۲ دلار نفت = دادهٔ خراب
  });
});

describe('گزارش بازار — ردیف‌های جهانی در پیام متنی و کارت دارایی‌ها', () => {
  const quotes: Quote[] = [
    { key: 'btc_global', title: 'بیت‌کوین جهانی', value: 123456.78, unit: 'usd', srcLabel: 'CoinGecko', emoji: '🌐', changePct: 2.31 },
    { key: 'oil_wti', title: 'نفت WTI (خام آمریکا)', value: 70.12, unit: 'usd', srcLabel: 'stooq', emoji: '🛢' },
    { key: 'oil_brent', title: 'نفت برنت', value: 73.95, unit: 'usd', srcLabel: 'tgju', emoji: '🛢' },
    { key: 'usd', title: 'دلار', value: 260_000, unit: 'toman', srcLabel: 'نوبیتکس', emoji: '💵' },
  ];

  test('پیام متنی — بیت‌کوین جهانی و WTI هر دو می‌آیند', () => {
    const msg = formatMarketMessage(quotes);
    expect(msg).toContain('بیت‌کوین جهانی');
    expect(msg).toContain('۱۲۳٬۴۵۷ دلار'); // قالب دلاری
    expect(msg).toContain('نفت WTI (خام آمریکا)');
    expect(msg).toContain('۷۰٫۱۲ دلار');
    expect(msg).toContain('نفت برنت');
  });

  test('کارت دارایی‌ها — بخش «ارز، بورس و کریپتو» ردیف‌های جهانی را دارد', () => {
    const sections = assetsSectionsOf(quotes, {});
    const fx = sections.find((s) => s.title === 'ارز، بورس و کریپتو');
    expect(fx).toBeDefined();
    const titles = fx!.rows.map((r) => r.title);
    expect(titles).toContain('بیت‌کوین جهانی');
    expect(titles).toContain('نفت WTI (خام آمریکا)');
  });

  test('ردیف غایب صادقانه نمی‌آید — هیچ عدد ساختگی', () => {
    const msg = formatMarketMessage([{ key: 'usd', title: 'دلار', value: 260_000, unit: 'toman', srcLabel: 'نوبیتکس', emoji: '💵' }]);
    expect(msg).not.toContain('بیت‌کوین جهانی');
    expect(msg).not.toContain('WTI');
  });
});

// ---------- (۲) خنک‌سازی تأمین‌کنندگان AI کم‌سهمیه ----------

describe('خنک‌سازی تأمین‌کنندگان کم‌سهمیه — تا پایان چرخه (۱۰ دسامبر)', () => {
  test('تشخیص خطای «اتمام سهمیه»', () => {
    expect(isQuotaExhaustedError('HTTP 429: {"error":{"message":"You exceeded your current quota, please check your plan and billing details."}}')).toBe(true);
    expect(isQuotaExhaustedError('RESOURCE_EXHAUSTED: daily limit')).toBe(true);
    expect(isQuotaExhaustedError('HTTP 500: internal')).toBe(false);
    expect(isQuotaExhaustedError(undefined)).toBe(false);
  });

  test('زنجیرهٔ مؤثر — خنک‌شده‌ها رد؛ همه مرده → زنجیرهٔ کامل (قفل‌ناپذیر)', () => {
    const chain = [{ id: 'gemini' }, { id: 'gemini-2' }, { id: 'pollinations' }, { id: 'zai' }];
    const dead = new Set(['gemini', 'gemini-2']);
    expect(effectiveChain(chain, dead).map((p) => p.id)).toEqual(['pollinations', 'zai']);
    expect(effectiveChain(chain, new Set(chain.map((p) => p.id))).map((p) => p.id)).toEqual(['gemini', 'gemini-2', 'pollinations', 'zai']);
    expect(effectiveChain(chain, new Set(['چهیست'])).length).toBe(4); // خنکِ ناشناخته بی‌اثر
  });

  test('سیم‌کشی — خنک‌ساز در chainCall علامت می‌خورد و در آغاز چرخه پاک می‌شود', () => {
    expect(SRC).toContain('quotaDeadProviders.add(p.id)');
    expect(SRC).toContain('resetQuotaCooldown();');
    expect(SRC).toContain('effectiveChain(chain, quotaDeadProviders)');
  });
});

// ---------- (۳) هرس کهنگی صف انتشار ----------

describe('هرس کهنگی صف انتشار — TTL ۱۲ ساعت (۱۰ دسامبر)', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const mk = (iso: string, text = 'خبر'): BundleItem =>
    ({ kind: 'news', text, ids: [], titleKeys: [], titleTexts: [], queuedAt: iso });

  test('مورد کهنه حذف، تازه می‌ماند — ترتیب حفظ', () => {
    const items = [
      mk('2026-12-09T10:00:00Z', 'کهنه ۲۶ ساعته'),
      mk('2026-12-10T06:00:00Z', 'تازه ۶ ساعته'),
      mk('2026-12-09T23:30:00Z', 'مرزی ۱۲٫۵ ساعته'),
      mk('2026-12-10T11:59:00Z', 'تازه‌ترین'),
    ];
    const r = pruneStaleBundleItems(items, 12, now);
    expect(r.dropped).toBe(2);
    expect(r.kept.map((k) => k.text)).toEqual(['تازه ۶ ساعته', 'تازه‌ترین']);
  });

  test('مورد بدون مُهر queuedAt = کهنده (state نسخه‌های قدیمی یک‌جا پاک می‌شود)', () => {
    const noStamp = { ...mk('', 'بی‌مهر') };
    expect(isStaleBundleItem(noStamp, 12, now)).toBe(true);
  });

  test('TTL صفر = هرس خاموش', () => {
    expect(isStaleBundleItem(mk('2026-12-01T00:00:00Z'), 0, now)).toBe(false);
    expect(pruneStaleBundleItems([mk('2026-12-01T00:00:00Z')], 0, now).dropped).toBe(0);
  });

  test('سیم‌کشی — هرس TTL با بستهٔ خبری حذف شد (۲۳ دسامبر)؛ توابع خالص می‌مانند + ورک‌فلو مستند', () => {
    // «کلا بسته خبری رو حذف کن» — صف انتشار هر چرخه بی‌انتشار درین می‌شود؛ TTL بی‌کار است.
    expect(SRC).not.toContain('pruneStaleBundleItems(queue, CFG.newsQueueTtlHours)');
    // تابع خالص در bot/bundle.ts صادر می‌ماند — همین فایل تست همان توابع را می‌سنجد (بالا)
    expect(YML).toContain("NEWS_QUEUE_TTL_HOURS: '12'"); // مستند (بی‌اثر) — سند معماری
  });
});

// ---------- (۴) بازگشت به حالت عکس — هواشناسی و اطلاعیهٔ فروش ----------

describe('رفع ریشه‌ای timeout آپلود — PNG بزرگ → JPEG (یافتهٔ ۹ دسامبر)', () => {
  test('تصمیم ترنسکد — فقط PNG بزرگ', () => {
    expect(planPhotoTranscode(PHOTO_JPEG_TRANSCODE_MIN, 'image/png')).toBe(true);
    expect(planPhotoTranscode(6_000_000, 'image/png')).toBe(true);
    expect(planPhotoTranscode(100_000, 'image/png')).toBe(false); // کارت کوچک — PNG بدون افت
    expect(planPhotoTranscode(6_000_000, 'image/jpeg')).toBe(false); // ژپگِ دانلودی دست‌نخورده
    expect(planPhotoTranscode(6_000_000, 'image/gif')).toBe(false);
  });

  test('سیم‌کشی — ترنسکد در sendBalePhotoBytes + تایم‌آوت ۶۰ ثانیه', () => {
    const start = SRC.indexOf('export async function sendBalePhotoBytes');
    const block = SRC.slice(start, SRC.indexOf('export async function sendBaleAnimationBytes', start));
    expect(block).toContain('planPhotoTranscode(bytes.length, mime)');
    expect(block).toContain("jpeg({ quality: 92, mozjpeg: true })");
    expect(block).toContain('60_000');
  });
});

describe('صداقت ثبت viaCard هواشناسی — عکس واقعاً رسید؟ (باگ ۹ دسامبر)', () => {
  test('viaCard فقط پس از موفقیت ارسال عکس ثبت می‌شود', () => {
    const start = SRC.indexOf('if (dSettings.weatherEnabled)');
    const block = SRC.slice(start, SRC.indexOf('// ---------- گیف متحرک وضعیت غالب', start));
    expect(block).toContain('viaCard = true; // فقط حالا که عکس واقعاً رسید — ثبت صادقانه');
    // علامت قدیمیِ پیش از ارسال حذف شده
    expect(block).not.toMatch(/viaCard = true;\s*\n\s*for \(const t of CFG\.targets\)/);
  });
});

describe('کارت اطلاعیهٔ فروش — بازگشت عکس + کپشن لینک‌ها (خواستهٔ ۱۰ دسامبر)', () => {
  test('کارت تصویری اول + پشتیبان متنی', () => {
    const start = SRC.indexOf('export async function runSaleAlerts');
    const end = SRC.indexOf('// ---------- پیام‌های روزانه', start);
    const block = SRC.slice(start, end);
    expect(block).toContain('renderFullTextCardPages({ date: saleDate, title: \'اطلاعیه فروش خودرو\'');
    expect(block).toContain('saleCardOk = true; sentOk = true;');
    expect(block).toContain('if (!saleCardOk) {');
  });
});
