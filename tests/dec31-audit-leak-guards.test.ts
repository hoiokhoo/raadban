/**
 * آزمونهای ۳۱ دسامبر ۲۰۲۶ — گاردهای نشت ترجمه (ممیزی شبانهٔ ۳۰ دسامبر):
 *
 * شواهد واقعیِ رفته به بله:
 *  ۱) [۱۶:۵۹] «استخبارات ایران: چهار شبکه تروریستی در سیستان و بلوچستان dismantle کرد و
 *     operatives خارجی را eliminated کرد؛ عملیات در جنوب-estern کشور انجام شد.»
 *  ۲) [۲۱:۰۶] «قطع nhiên، تیم‌های تعمیرات ما، شرکت‌های انرژی و救援 کارکنان، حتماً و قطعاً
 *     تأمین برق را بازیابی می‌کنند…» — نویسهٔ خاوری از مسیر تلاش مجددِ کم‌ترجمه گذشت.
 *
 * گاردها: scatteredForeignWords/hasScatteredForeignLeak (lang) + needsFaPolish/faHardBroken
 * (persons-intel) + سپر روی translateOne/polishFaText/summarizeBatchFa + خودترمیمی ترجمهٔ
 * آلودهٔ ذخیره‌شده + نگه‌داشت توییتِ آلوده (ارسال ممنوع).
 */
import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scatteredForeignWords, hasScatteredForeignLeak } from '../bot/lang';
import { needsFaPolish, faHardBroken } from '../bot/persons-intel';
import { fluentFaText } from '../bot/bot';

const SRC_BOT = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
const SRC_PI = readFileSync(resolve(import.meta.dir, '../bot/persons-intel.ts'), 'utf8');

const LEAKY = 'استخبارات ایران: چهار شبکه تروریستی در سیستان و بلوچستان dismantle کرد و operatives خارجی را eliminated کرد؛ عملیات در جنوب-estern کشور انجام شد.';
const CJKY = 'قطع nhiên، تیم‌های تعمیرات ما، شرکت‌های انرژی و救援 کارکنان، حتماً و قطعاً تأمین برق را بازیابی می‌کنند. زیرساخت حیاتی را بازمی‌گردانند.';
const SRC_PREFIX = 'Iran International مرکز عملیات تجارت دریایی بریتانیا حمله‌ای به نفتکش نزدیکی سواحل عراق گزارش داد؛ هم‌زمان رسانه‌های هندی از حمله به نفتکش در تنگه هرمز خبر دادند و سلامت ۱۶ ملوان ایرانی را تأیید کردند.';
const URGENT_CARD = '🚨 فوری — 𝕏 Volodymyr Zelenskyy ولودیمیر زلنسکی (رئیس‌جمهور اوکراین): هرچه بیشتر می‌خواهد پوتین پایان جنگ را دید، روشنایی‌های اوکراین روشن‌تر شد.';

// ── ۱ — تشخیص واژهٔ بیگانهٔ پراکنده ─────────────────────────────────

describe('۳۱ دسامبر — واژهٔ لاتینِ پراکندهٔ درون‌جمله‌ای', () => {
  test('نمونهٔ واقعی ممیزی: dismantle/operatives/eliminated/estern همه شمرده می‌شوند', () => {
    const w = scatteredForeignWords(LEAKY);
    expect(w).toContain('dismantle');
    expect(w).toContain('operatives');
    expect(w).toContain('eliminated');
    expect(w).toContain('estern'); // «جنوب-estern» — خط‌تیره مانع نیست
    expect(w.length).toBeGreaterThanOrEqual(4);
    expect(hasScatteredForeignLeak(LEAKY)).toBe(true);
  });

  test('پیشوند منبع («Iran International …») attribution است — شمرده نمی‌شود', () => {
    expect(scatteredForeignWords(SRC_PREFIX)).toEqual([]);
    expect(hasScatteredForeignLeak(SRC_PREFIX)).toBe(false);
  });

  test('نام اصلی کنار آوانگاری («𝕏 Volodymyr Zelenskyy ولودیمیر…») شمرده نمی‌شود', () => {
    expect(scatteredForeignWords(URGENT_CARD)).toEqual([]);
    expect(hasScatteredForeignLeak(URGENT_CARD)).toBe(false);
  });

  test('لینک و هشتگ عیناً کنار گذاشته می‌شوند؛ تک‌واژهٔ فنی اشکال ندارد', () => {
    expect(scatteredForeignWords('خبر تازه در https://example.com/news امروز منتشر شد #BREAKING')).toEqual([]);
    expect(scatteredForeignWords('شرکت Apple امروز محصول تازه معرفی کرد')).toEqual(['Apple']); // تک‌واژه
    expect(hasScatteredForeignLeak('شرکت Apple امروز محصول تازه معرفی کرد')).toBe(false);
  });

  test('متن کوتاه/خالی → بی‌خطر', () => {
    expect(scatteredForeignWords('')).toEqual([]);
    expect(scatteredForeignWords('کوتاه')).toEqual([]);
  });
});

// ── ۲ — needsFaPolish / faHardBroken ────────────────────────────────

describe('۳۱ دسامبر — گیت ویرایش فارسی، نشت‌ها را می‌گیرد', () => {
  test('نمونهٔ CJK و نمونهٔ dismantle → ویرایش لازم', () => {
    expect(needsFaPolish(CJKY)).toBe(true);
    expect(needsFaPolish(LEAKY)).toBe(true);
  });

  test('متن سالم با پیشوند منبع → ویرایش لازم نیست', () => {
    expect(needsFaPolish(SRC_PREFIX)).toBe(false);
    expect(needsFaPolish(URGENT_CARD)).toBe(false);
  });

  test('رفتار پیشین حفظ است: پایان آویزان و لفظ ساختگی', () => {
    expect(needsFaPolish('وزیر خارجه امروز دیدار کرد؛')).toBe(true); // پایان آویزان
    expect(needsFaPolish('بیانیهٔ والامقام پادشاه امروز صادر شد و تأکید بر همکاری شد.')).toBe(true);
    expect(needsFaPolish('وزیر خارجه امروز دیدار کرد و اعلامیهٔ مشترک داد.')).toBe(false);
  });

  test('faHardBroken — نشت سخت است؛ پایان آویزان نیست', () => {
    expect(faHardBroken(CJKY)).toBe(true);
    expect(faHardBroken(LEAKY)).toBe(true);
    expect(faHardBroken(SRC_PREFIX)).toBe(false);
    expect(faHardBroken('وزیر خارجه امروز دیدار کرد؛')).toBe(false); // زیبایی‌شناختی، نه نشت
  });
});

// ── ۳ — fluentFaText (مسیر خبر) ─────────────────────────────────────

describe('۳۱ دسامبر — fluentFaText ترجمهٔ آلوده را نمی‌پذیرد', () => {
  test('ترجمهٔ نشت‌دار → null (ارسال ممنوع؛ چرخهٔ بعد بازنویسی می‌شود)', () => {
    const g = { primary: { language: 'en', content: 'Iranian intelligence dismantled four terror networks in Sistan', translationFa: LEAKY } };
    expect(fluentFaText(g)).toBeNull();
  });

  test('ترجمهٔ دارای نویسهٔ خاوری → null (رفتار ۲۶ دسامبر حفظ)', () => {
    const g = { primary: { language: 'en', content: 'Power will be restored soon', translationFa: CJKY } };
    expect(fluentFaText(g)).toBeNull();
  });

  test('ترجمهٔ سالم و محتوای فارسی مستقیم → همان‌طور', () => {
    const g1 = { primary: { language: 'en', content: 'US officials met in Washington', translationFa: 'مقام‌های آمریکایی در واشنگتن دیدار کردند' } };
    expect(fluentFaText(g1)).toBe('مقام‌های آمریکایی در واشنگتن دیدار کردند');
    const g2 = { primary: { language: 'fa', content: SRC_PREFIX, translationFa: undefined } };
    expect(fluentFaText(g2)).toBe(SRC_PREFIX);
  });
});

// ── ۴ — سیم‌کشی سپرها ───────────────────────────────────────────────

describe('۳۱ دسامبر — سیم‌کشی سپرهای نشت', () => {
  test('translateOne و polishFaText خروجی آلوده را رد می‌کنند', () => {
    expect(SRC_BOT).toContain('if (!fa || needsTranslation(fa) || hasCjkChars(fa) || hasScatteredForeignLeak(fa)) return null;');
    expect(SRC_BOT).toContain('if (hasCjkChars(fa) || hasScatteredForeignLeak(fa)) return null;');
  });
  test('summarizeBatchFa واژهٔ پراکنده را هم نمی‌پذیرد', () => {
    expect(SRC_BOT).toContain('!hasCjkChars(e.fa) && !hasScatteredForeignLeak(e.fa)');
  });
  test('خودترمیمی ترجمهٔ آلودهٔ ذخیره‌شده + نگه‌داشت توییت آلوده', () => {
    expect(SRC_BOT).toContain('hasCjkChars(storedFa) || hasScatteredForeignLeak(storedFa)');
    expect(SRC_BOT).toContain('if (faHardBroken(fa)) {');
    expect(SRC_BOT).toContain('متن آلوده دارد');
  });
  test('persons-intel: needsFaPolish و faHardBroken هر دو گارد نشت دارند', () => {
    expect(SRC_PI).toContain('if (hasCjkChars(t)) return true; // نشت خاوری — صفررواداری (۳۱ دسامبر)');
    expect(SRC_PI).toContain('if (hasScatteredForeignLeak(t)) return true; // نشت لاتینِ درون‌جمله‌ای (۳۱ دسامبر)');
    expect(SRC_PI).toContain('export function faHardBroken');
  });
});
