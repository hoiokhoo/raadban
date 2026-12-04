#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dec 5 audit — update tests that asserted old buggy behavior."""
import sys

def patch(path, pairs, label):
    src = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in src:
            print(f'FAIL [{label}]: anchor not found: {old[:60]!r}')
            sys.exit(1)
        src = src.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(src)
    print(f'OK {label}')

# 1. dec3-2 — market card fonts: assert new no-overlap layout
patch('tests/dec3-2-features.test.ts', [(
"""  test('فونت‌های درشت‌تر — نام/بازار ۲۸ (قبلاً ۲۱)، کارخانه ۲۳ (قبلاً ۱۸)', () => {""",
"""  test('چیدمان بدون هم‌پوشانی — ممیزی ۵ دسامبر: هر سلول فقط در بودجهٔ ستونش (فونت‌های همپوشان‌ساز ۲۸ حذف شدند)', () => {"""
), (
"""    expect(svg).toContain('font-size="28"'); // نام/بازار — قبلاً ۲۱
    expect(svg).toContain('font-size="23"'); // کارخانه — قبلاً ۱۸
    expect(svg).toContain('font-size="24"'); // سرستون‌ها — قبلاً ۲۰
    expect(svg).not.toContain('font-size="14"'); // خط اختلاف قدیمی ۱۴ حذف شد
    expect(svg).not.toContain('font-size="16"'); // درصد داخل پرانتز قدیمی ۱۶ حذف شد""",
"""    // ممیزی ۵ دسامبر — فونت ۲۸ در ستون‌های ۱۵۰-۱۸۷px فیزیکاً نمی‌گنجید (نام ۱۳نویسه‌ای = ۲۷۲px!)
    // و متن‌ها روی هم چاپ می‌شدند. چیدمان دوخطیِ بودجه‌محور: ۲۲ نام/بازار، ۱۸ درصد، ۱۹ کارخانه، ۱۵ اختلاف
    expect(svg).toContain('font-size="22"'); // نام (دوخطی) + ارزش بازار
    expect(svg).toContain('font-size="18"'); // درصد ۲۴ساعته (خط دوم بازار)
    expect(svg).toContain('font-size="19"'); // قیمت کارخانه
    expect(svg).toContain('font-size="15"'); // خط اختلاف
    expect(svg).toContain('font-size="24"'); // سرستون‌ها
    expect(svg).not.toContain('font-size="28"'); // فونتِ هم‌پوشانی‌ساز حذف شد
    expect(svg).not.toContain('font-size="23"');"""
)], 'dec3-2 fonts')

# 2. dec1-quiet-special — newsGate + dawn drain
patch('tests/dec1-quiet-special.test.ts', [(
"""    expect(src).toContain('Boolean(newsSlotKey) && !quietNow && queue.length > 0');""",
"""    // ممیزی ۵ دسامبر — گیت در «زمانِ ارسال» می‌سنجد (quietAtGate نه quietNowِ آغاز چرخه):
    // چرخهٔ ۲۳:۵۰ که ۰۰:۰x به گیت می‌رسد دیگر بستهٔ عادی نمی‌فرستد؛ شب هم دیگر پیکرهٔ خالی به مدل نمی‌رود
    expect(src).toContain('Boolean(newsSlotKey) && !quietAtGate && queue.length > 0');"""
), (
"""    expect(src).toContain('state.bundleQueue = [];'); // تخلیهٔ صف‌های شب""",
"""    // ممیزی ۵ دسامبر — تخلیهٔ صادقانه: سرریزِ ناموفق در صف می‌ماند (قبلاً «همه» پاک می‌شد و مازادِ ۷۰+ گم می‌شد)
    expect(src).toContain('state.bundleQueue = overOk ? [] : parts.overNews.slice();');"""
)], 'dec1-quiet-special')

# 3. market-card — header shortened to fitted 'بازار'
patch('tests/market-card.test.ts', [(
"""    expect(svg).toContain('بازار (۲۴ ساعت)');""",
"""    expect(svg).toContain('بازار'); // ممیزی ۵ دسامبر — سرستون کوتاه (نسخهٔ بلند از بودجهٔ ۱۵۰px بیرون می‌زد)"""
)], 'market-card header')

# 4. daily — prune removed: old announcements never re-sent
patch('tests/daily.test.ts', [(
"""  test('هرس ۷ روزه', () => {
    const r = parseSaleAnnouncements(posts, { 'Akharin_khodro/8888': Date.parse('2026-10-01T00:00:00Z') }, Date.parse('2026-11-10T08:00:00Z'));
    expect(r.fresh.some((p) => p.dataPost === 'Akharin_khodro/8888')).toBe(true); // یادداشت کهن حذف شد → تازه شمرده می‌شود
  });""",
"""  test('بدون هرس زمانی — اطلاعیهٔ کهنِ هنوز-روی-صفحه دوباره ارسال نمی‌شود (ممیزی ۵ دسامبر)', () => {
    // هرسِ ۷روزه قبلی بعد از یک هفته پستِ صفحهٔ اول را «تازه» می‌کرد و بازارسال می‌شد؛
    // حالا دیده‌شده برای همیشه دیده‌شده می‌ماند (سقف ۳۰۰ مدخل حافظه را می‌بندد)
    const r = parseSaleAnnouncements(posts, { 'Akharin_khodro/8888': Date.parse('2026-10-01T00:00:00Z') }, Date.parse('2026-11-10T08:00:00Z'));
    expect(r.fresh.some((p) => p.dataPost === 'Akharin_khodro/8888')).toBe(false);
  });"""
)], 'daily prune')

# 5. nov19 — factory price: keyword-nearest semantics (not max)
patch('tests/nov19-features.test.ts', [(
"""  test('پیش‌پرداخت کوچک‌تر از قیمت اصلی — بزرگ‌ترین عدد معقول برگردیده می‌شود', () => {
    const p = extractSaleFactoryPrice('پیش پرداخت ۵۰۰٬۰۰۰٬۰۰۰ تومان\\nقیمت کل: ۳٬۲۰۰٬۰۰۰٬۰۰۰ تومان');
    expect(p).toBe(3200000000);
  });""",
"""  test('پیش‌پرداخت کوچک‌تر از قیمت اصلی — عددِ چسبیده به «قیمت کل» برمی‌گردد (ممیزی ۵ دسامبر: نه بزرگ‌ترین عدد — قیمتِ بازار بود که برچسب کارخانه می‌گرفت)', () => {
    const p = extractSaleFactoryPrice('پیش پرداخت ۵۰۰٬۰۰۰٬۰۰۰ تومان\\nقیمت کل: ۳٬۲۰۰٬۰۰۰٬۰۰۰ تومان');
    expect(p).toBe(3200000000);
  });

  test('کارخانه در متن → عددِ همان، نه بزرگ‌ترین (ممیزی ۵ دسامبر)', () => {
    const p = extractSaleFactoryPrice('قیمت کارخانه ۱٬۵۰۰٬۰۰۰٬۰۰۰ تومان است و قیمت بازار ۲٬۱۰۰٬۰۰۰٬۰۰۰ تومان');
    expect(p).toBe(1500000000);
  });"""
)], 'nov19 factory')

# 6. nov24 — inflation pct null + exact sale labels
patch('tests/nov24-features.test.ts', [(
"""    expect(yoy.value).toBe('۸۷٫۹٪');
    expect(yoy.official).toBe('تیر ۱۴۰۵');
    expect(yoy.pct).toBe(-0.7); // ۸۷٫۹ − ۸۸٫۶""",
"""    expect(yoy.value).toBe('۸۷٫۹٪');
    expect(yoy.official).toBe('تیر ۱۴۰۵');
    expect(yoy.pct).toBeNull(); // ممیزی ۵ دسامبر — ستون «تغییر نسبت به دیروز ۱۵» برای تورمِ ماهانه بی‌معناست"""
), (
"""    const fill = resolveSaleAiDraft({ automaker: 'مدیران خودرو', model: 'فیدلیتی الیت ۷نفره', factory_price_toman: 3_350_000_000 }, clean);""",
"""    const fill = resolveSaleAiDraft({ automaker: 'سامانه فروش مدیران خودرو', model: 'فیدلیتی الیت ۷نفره', factory_price_toman: 3_350_000_000 }, clean); // ممیزی ۵ دسامبر — فقط برچسبِ دقیقِ فهرست"""
)], 'nov24 inflation+sale')
print('ALL TEST PATCHES OK')
