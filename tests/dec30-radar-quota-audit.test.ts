/**
 * آزمونهای ۳۰ دسامبر ۲۰۲۶ — «بخش رادار هواشناسی رو چک کن — من دیدمش ۲۴ ساعته نیست»
 *
 * یافتههای چک اساسی (لاگهای Actions + state روی bot-state):
 *  • اسلات هواشناسی/رادار = ۲۱:۳۰ تهران هر شب؛ آخرین رادارِ ارسالشده = ۲۹ دسامبر ۲۱:۳۲
 *    (گیف ماهوارهای GIBS/GPM). یعنی رادار هر شب میرود — ولی نه رادارِ اصلی.
 *  • رادار اصلی (گیف ۲۴ساعتهٔ Open-Meteo با بلورهای رادار و نام استانها) از ۲۵ دسامبر
 *    هر شب ۴۲۹ خورده: state.lastForecastMapKey = ۲۴ دسامبر و در هر شب همهٔ پلههای
 *    نردبان (۰٫۲۵/۰٫۴/۰٫۸/۱٫۲°) — دو تلاش — HTTP 429. ریشه: هر متغیر در سهمیهٔ
 *    Open-Meteo وزن دارد (۱۰٬۰۰۰ فراخوانی/روز بهازای IP) و IP مشترکِ رانرهای گیتاهب
 *    در ۲۱:۳۰ تهران (~۱۸:۰۰ UTC، میانهٔ روز سهمیه) تمام شده است؛ حتی درشتترین پله (وزن ~۴۵)
 *    شکست میخورد و هشت درخواستِ محکوم در هر چرخه سوزانده میشد. نتیجه: هر شب فقط پشتیبان
 *    ماهوارهای ارسال میشد و «بخش رادار» برای کاربر عوض/محو شده بود.
 *  • ممیزی شبانه هم کور بود: مسیر sendAnimation هیچ ردی در send-audit.jsonl نداشت —
 *    ارسال رادار (موفق یا ناموفق) در ممیزی دیده نمیشد.
 *
 * پوشش این فایل:
 *  ۱) وزن سهمیه و پلههای خریدنی: openMeteoWeight + affordableForecastSteps — شبِ
 *     سهمیهٔ تمام → صفر پله (یک کاوش، نه هشت درخواست)؛ شبِ تازه → ریزترین پلهٔ خریدنی.
 *  ۲) حذف rain از درخواست (۲۵٪ سبکتر) و بازسازی باران از «بارش − برف».
 *  ۳) ممیزی sendAnimation — گیف رادار هم در send-audit ثبت میشود.
 *  ۴) سیمکشی زنده: probe/affordable در fetchForecastGif + پوستهٔ ممیزی در bot.ts.
 */
import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FORECAST_GRID_LADDER, buildOpenMeteoHourlyUrl, parseHourlyAt,
  openMeteoWeight, affordableForecastSteps, FORECAST_VARS,
} from '../bot/forecast-gif';
import { buildIranGrid } from '../bot/iran-radar';
import { recordSendAudit, type SendAuditEntry } from '../bot/bot';

const SRC_BOT = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
const SRC_FC = readFileSync(resolve(import.meta.dir, '../bot/forecast-gif.ts'), 'utf8');

// ── ۱ — وزن سهمیه و پلههای خریدنی ───────────────────────────────────

describe('۳۰ دسامبر — سهمیهآگاهی رادار در برابر ۴۲۹ پیاپی', () => {
  test('openMeteoWeight — همان فرمول رسمی: max(vars/10, vars/10×days/7)×locations', () => {
    const n = buildIranGrid(1.2).length;
    expect(FORECAST_VARS).toBe(3);
    expect(openMeteoWeight(n)).toBeCloseTo(Math.max(3 / 10, (3 / 10) * (25 / 24) / 7) * n, 8);
    expect(openMeteoWeight(n, 4)).toBeGreaterThan(openMeteoWeight(n)); // هر متغیر وزن دارد
  });

  test('پلهها با درشتشدن سبکتر میشوند — پیششرط انتخاب خریدنی', () => {
    const w = FORECAST_GRID_LADDER.map((s) => openMeteoWeight(buildIranGrid(s).length));
    for (let i = 1; i < w.length; i++) expect(w[i]!).toBeLessThan(w[i - 1]!);
  });

  test('affordableForecastSteps — سهمیهٔ صفر → هیچ پله (یک کاوش، نه هشت درخواست محکوم)', () => {
    expect(affordableForecastSteps(0)).toEqual([]);
    expect(affordableForecastSteps(-5)).toEqual([]);
  });

  test('affordableForecastSteps — فقط پلههای سبکتر از سهمیهٔ باقیمانده، با ترتیب نردبان', () => {
    const w12 = openMeteoWeight(buildIranGrid(1.2).length);
    // آستانهٔ ۰٫۹۵: کمی زیر وزن پله → حذف؛ کمی بالاتر → فقط درشتترین
    expect(affordableForecastSteps(w12 * 0.99)).toEqual([]);
    expect(affordableForecastSteps(w12 / 0.9)).toEqual([1.2]);
    const w08 = openMeteoWeight(buildIranGrid(0.8).length);
    expect(affordableForecastSteps(w08 / 0.9)).toEqual([0.8, 1.2]);
  });

  test('affordableForecastSteps — سهمیهٔ نامعلوم/سهمیهٔ بزرگ → کل نردبان (رفتار پیشین)', () => {
    expect(affordableForecastSteps(null)).toEqual([...FORECAST_GRID_LADDER]);
    expect(affordableForecastSteps(undefined)).toEqual([...FORECAST_GRID_LADDER]);
    expect(affordableForecastSteps(10_000)).toEqual([...FORECAST_GRID_LADDER]);
  });
});

// ── ۲ — درخواست سبکتر و بازسازی باران ──────────────────────────────

describe('۳۰ دسامبر — حذف rain از درخواست گرید', () => {
  test('نشانی درخواست دیگر rain ندارد (۲۵٪ سبکتر برای سهمیه)', () => {
    const url = buildOpenMeteoHourlyUrl([35.7, 32.6], [51.4, 51.7]);
    expect(url).toContain('hourly=precipitation%2Csnowfall%2Ccloud_cover');
    expect(url).not.toContain('%2Crain');
  });

  test('parseHourlyAt — باران از «بارش − برف» بازسازی میشود؛ rain موجود اولویت دارد', () => {
    const noRain = { hourly: { precipitation: [2.5, 3, 0, 1.2], snowfall: [0.5, 0, 0, 0], cloud_cover: [10, 20, 30, 80] } };
    const a = parseHourlyAt(noRain, 0);
    expect(a).not.toBeNull();
    expect(a!.rain).toBeCloseTo(2.0); // ۲٫۵ بارش − ۰٫۵ برف
    expect(a!.precipitation).toBeCloseTo(2.5);
    expect(a!.snowfall).toBeCloseTo(0.5);
    const b = parseHourlyAt(noRain, 1);
    expect(b!.rain).toBeCloseTo(3); // بدون برف → باران = بارش
    const withRain = { hourly: { precipitation: [2.5], rain: [1.9], snowfall: [0.5], cloud_cover: [10] } };
    expect(parseHourlyAt(withRain, 0)!.rain).toBeCloseTo(1.9); // rain در پاسس هست → همان
  });
});

// ── ۳ — ممیزی sendAnimation ─────────────────────────────────────────

describe('۳۰ دسامبر — گیف رادار هم در ممیزی دیده میشود', () => {
  test('recordSendAudit — sendAnimation با کپشن ثبت میشود (موفق و ناموفق)', () => {
    const buf: SendAuditEntry[] = [];
    recordSendAudit('sendAnimation', { chat_id: '1663835599', caption: 'رادار ماهوارهای بارش ایران — GPM/IMERG' }, true, undefined, 1_703_000_000_000, buf);
    expect(buf.length).toBe(1);
    expect(buf[0]!.m).toBe('sendAnimation');
    expect(buf[0]!.c).toBe('1663835599');
    expect(buf[0]!.ok).toBe(true);
    expect(buf[0]!.x).toContain('رادار');
    const buf2: SendAuditEntry[] = [];
    recordSendAudit('sendAnimation', { chat_id: '6182009632', caption: 'رادار' }, false, 'HTTP 429: Too Many Requests', 1_703_000_000_001, buf2);
    expect(buf2[0]!.ok).toBe(false);
    expect(buf2[0]!.e).toContain('429');
  });

  test('سیمکشی — پوستهٔ ممیزی دور sendBaleAnimationBytes (نه در تابعِ خام)', () => {
    expect(SRC_BOT).toContain("recordSendAudit('sendAnimation'");
    expect(SRC_BOT).toContain('async function sendBaleAnimationRaw');
    // نردبان گیف همان تابع ممیزیشده را صدا میزند — هر ارسال گیف رد میگذارد
    expect(SRC_BOT).toContain('const anim = await sendBaleAnimationBytes(token, chatId, bytes, filename, caption, 0, replyMarkup);');
  });
});

// ── ۴ — سیمکشی زندهٔ fetchForecastGif ───────────────────────────────

describe('۳۰ دسامبر — سیمکشی سهمیه در fetchForecastGif', () => {
  test('کاوش پیش از گرید + انتخاب پلههای خریدنی + بهروزرسانی سهمیه از هدر', () => {
    expect(SRC_FC).toContain('const quota = await probeOpenMeteoQuota(');
    expect(SRC_FC).toContain('const steps = affordableForecastSteps(quota?.remaining);');
    expect(SRC_FC).toContain("res.headers.get('x-ratelimit-remaining')");
    expect(SRC_FC).toContain('سهمیهٔ روزانهٔ IP تمام (کاوش ۴۲۹)');
  });

  test('پیام شکست صادقانه — پلههای سبکتر از سهمیه فقط انتخاب میشوند', () => {
    expect(SRC_FC).toContain('openMeteoWeight(grid.length) > remaining * 0.95');
  });
});
