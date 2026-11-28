/**
 * ممیزی ۲۹ نوامبر ۲۰۲۶ — رگرسیون خودترمیمی پس از ریست سندباکس.
 *
 * ریشهٔ حادثه: بوت‌استرپ قبلی با `new URL('/bot/sources.json', process.cwd() + '/')`
 * می‌خواند که TypeError می‌داد (پایهٔ URL نامعتبر) و catch بی‌صدا null می‌داد →
 * «خودترمیمی» بدون واردکردن حتی یک منبع، «موفق» گزارش می‌شد و خط تحلیل خالی می‌ماند.
 *
 * پوشش این تست:
 *  ۱) readCatalogSources واقعاً فایل کاتالوگ را نسبت به cwd می‌خواند (نه null بی‌صدا)؛
 *  ۲) هر اسلگِ موتور قواعد دسته‌بندی (RULE_KEYWORDS) در پایهٔ بازسازی (کمیته‌ها + خودرو)
 *     موجود است — وگرنه دسته‌بندی قاعده‌محور «دسته X در پایگاه نیست» می‌شود؛
 *  ۳) صحت دادهٔ ماژول‌های بازیابی (کاتالوگ، منابع واقعی، خارجی، جهانی) — فیلدهای الزامی؛
 *  ۴) ماژول‌های seed عاری از اثر جانبی هنگام ایمپورت‌اند (گارد import.meta.main).
 */
import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readCatalogSources } from '../src/lib/restore';
import { RULE_KEYWORDS } from '../src/lib/pipeline/rules';
import { CATEGORIES } from '../scripts/global-cats';
import { REAL_SOURCES } from '../scripts/seed-real';
import { SOURCES as FOREIGN_SOURCES } from '../scripts/seed-foreign';
import { MEDIA_SOURCES } from '../scripts/global-sources';
import { PEOPLE_SOURCES } from '../scripts/global-people';

describe('ممیزی ۲۹ — خودترمیمی پس از ریست', () => {
  test('خواندن کاتالوگ نسبت به cwd کار می‌کند (رگرسیون باگ new URL بی‌پایه)', () => {
    // باگ قبلی: new URL('/bot/sources.json', process.cwd() + '/') → TypeError → null بی‌صدا
    const catalog = readCatalogSources();
    expect(Array.isArray(catalog)).toBe(true);
    expect(catalog!.length).toBeGreaterThan(50);
    for (const s of catalog!) {
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.platform.length).toBeGreaterThan(0);
      expect(s.identifier.length).toBeGreaterThan(0);
    }
  });

  test('فایل کاتالوگ واقعاً روی مسیر join(cwd, bot, sources.json) هست', () => {
    expect(existsSync(join(process.cwd(), 'bot', 'sources.json'))).toBe(true);
  });

  test('هر اسلگ موتور قواعد، در پایهٔ بازسازی موجود است (وگرنه «دسته X در پایگاه نیست»)', () => {
    const foundationSlugs = new Set<string>([...CATEGORIES.map((c) => c.slug), 'khodro']);
    const missing = Object.keys(RULE_KEYWORDS).filter((slug) => !foundationSlugs.has(slug));
    expect(missing).toEqual([]);
    // پایهٔ بازسازی باید دقیقاً ۱۲ دستهٔ قاعده‌محور را پوشش دهد
    expect(foundationSlugs.size).toBeGreaterThanOrEqual(12);
  });

  test('منابع واقعی ایرانی: ۷ منبع با فیلدهای الزامی و دسته‌های موجود', () => {
    const foundationSlugs = new Set<string>([...CATEGORIES.map((c) => c.slug), 'khodro']);
    expect(REAL_SOURCES.length).toBe(7);
    for (const s of REAL_SOURCES) {
      expect(s.trustNote.length).toBeGreaterThan(10);
      expect(s.cats.length).toBeGreaterThan(0);
      for (const c of s.cats) expect(foundationSlugs.has(c)).toBe(true);
    }
  });

  test('منابع خارجی/جهانی: شناسهٔ یکتا در هر مجموعه + هم‌پوشانی فقط از طریق همان شناسه (upsert)', () => {
    // ۴ حساب توییتر در هر دو مجموعهٔ seed-foreign و global-people با همان نام/شناسه هستند —
    // در DB فقط یک ردیف می‌سازند (upsert بر کلید platform+identifier؛ دادهٔ جهانی = متأخر، برنده).
    for (const set of [FOREIGN_SOURCES, [...MEDIA_SOURCES, ...PEOPLE_SOURCES]] as const) {
      const seen = new Set<string>();
      for (const s of set) {
        const k = `${s.platform}|${s.identifier}`;
        expect(seen.has(k)).toBe(false);
        seen.add(k);
      }
    }
    expect(FOREIGN_SOURCES.length + MEDIA_SOURCES.length + PEOPLE_SOURCES.length).toBeGreaterThan(80);
    // هم‌پوشانی مجاز فقط وقتی است که همان کلید upsert باشد — نام یکسانِ هر دو سمت را چک می‌کنیم
    const globalKeys = new Map<string, string>([...MEDIA_SOURCES, ...PEOPLE_SOURCES].map((s) => [`${s.platform}|${s.identifier}`, s.name]));
    for (const s of FOREIGN_SOURCES) {
      const k = `${s.platform}|${s.identifier}`;
      const g = globalKeys.get(k);
      if (g !== undefined) expect(s.name).toBe(g); // نه دو منبع متفاوت با یک شناسه
    }
  });

  test('ایمپورت ماژول‌های seed عاری از اثر جانبی است (گارد import.meta.main)', () => {
    // اگر گارد نبود، ایمپورت seed-real در همین تست، PrismaClient می‌ساخت و seed اجرا می‌شد.
    // رسیدن به این خط بدون خطای side-effect اجرایی خودِ گواه است؛ دسترسی به داده صحت‌سنجی می‌شود.
    expect(FOREIGN_SOURCES.length).toBeGreaterThan(10);
    expect(MEDIA_SOURCES.length).toBeGreaterThan(20);
    expect(PEOPLE_SOURCES.length).toBeGreaterThan(10);
    expect(CATEGORIES.length).toBe(11);
  });
});
