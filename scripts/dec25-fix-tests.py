#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""۲۵ دسامبر — به‌روزسازی تست‌ها برای بازگشت اخبار ده‌دقیقه‌ای تصویری (اصلاح ۲۳ دسامبر)."""
import sys
from pathlib import Path

ROOT = Path('/home/z/my-project')

def die(msg: str):
    print(f'❌ {msg}')
    sys.exit(1)

def patch(path: str, pairs):
    p = ROOT / path
    src = p.read_text(encoding='utf-8')
    for old, new, label in pairs:
        if old not in src:
            die(f'{path} [{label}]: نشانه در فایل نیست:\n{old[:160]}')
        if new in src and old != new:
            pass  # idempotent-safe: جای‌گزینی تک‌رخداد زیر است
        src = src.replace(old, new, 1)
    p.write_text(src, encoding='utf-8')
    print(f'✅ {path}: {len(pairs)} جای‌گزینی')

# ─────────────────────────── ۱) dec23-nightly-image-digest ───────────────────────────
patch('tests/dec23-nightly-image-digest.test.ts', [
    (
        """  test('درین صف انتشار بدون انتشار — صف هر چرخه «مصرف» علامت و خالی می‌ماند', () => {
    expect(SRC).toContain('درین صف انتشار بدون انتشار');
    expect(SRC).toContain('queue.length = 0');
    expect(SRC).not.toContain('const newsSlotKey = dailyCapReached');
    expect(SRC).not.toContain('if (newsGate &&');
    expect(SRC).not.toContain('runImportanceJury(newsBudget.send');
  });""",
        """  test('اخبار ده‌دقیقه‌ای تصویری بازگشت (۲۵ دسامبر) — اسلات/گیت/داوری زنده؛ درین‌صف حذف', () => {
    expect(SRC).not.toContain('درین صف انتشار بدون انتشار'); // بلوک «مصرف بی‌انتشار» حذف شد
    expect(SRC).toContain('queue.length = 0'); // بازسازی صادقانهٔ صف پس از تحویل
    expect(SRC).toContain('const newsSlotKey = dailyCapReached');
    expect(SRC).toContain('if (newsGate &&');
    expect(SRC).toContain('runImportanceJury(newsBudget.send');
    expect(SRC).toContain('اخبار ده‌دقیقه‌ای تصویری — بازگشت (۲۵ دسامبر');
  });""",
        'test درین‌صف',
    ),
    (
        """  test('ورک‌فلو — خبر فقط ۲۲:۰۰؛ اسلات خبر/سحرگاهی/ژئو حذف', () => {
    expect(YML).toContain("NIGHTLY_HOURS: '22:00'");
    expect(YML).toContain("GEO_HOURS: 'none'");
    expect(YML).not.toContain("DAWN_SUMMARY_HHMM: '");
    expect(YML).not.toContain("NEWS_SLOT_MINUTES: '");
  });""",
        """  test('ورک‌فلو — جمع‌بندی ۲۲:۰۰ + اخبار ده‌دقیقه‌ای؛ سحرگاهی/ژئوِ متنی حذف', () => {
    expect(YML).toContain("NIGHTLY_HOURS: '22:00'");
    expect(YML).toContain("GEO_HOURS: 'none'");
    expect(YML).not.toContain("DAWN_SUMMARY_HHMM: '");
    expect(YML).toContain("NEWS_SLOT_MINUTES: '10'"); // بازگشت ۲۵ دسامبر — حذفِ ۲۳ دسامبر اشتباه بود
  });""",
        'test ورک‌فلو',
    ),
])

# ─────────────────────────── ۲) dec10-iran-focus ───────────────────────────
patch('tests/dec10-iran-focus.test.ts', [
    (
        """  test('بستهٔ خبری حذف شد (۲۳ دسامبر) — NEWS_SLOT_MINUTES دیگر نیست؛ خبر فقط جمع‌بندی ۲۲:۰۰', () => {
    expect(wf).not.toContain("NEWS_SLOT_MINUTES: '"); // «کلا بسته خبری رو حذف کن»
    expect(wf).toContain("NIGHTLY_HOURS: '22:00'"); // «بجاش ساعت ده هر شب … در قالب یه عکس»
  });""",
        """  test('اخبار ده‌دقیقه‌ای بازگشت (۲۵ دسامبر) — NEWS_SLOT_MINUTES=10؛ جمع‌بندی ۲۲:۰۰ هم‌زمان', () => {
    expect(wf).toContain("NEWS_SLOT_MINUTES: '10'"); // «من نگفته بودم اخبار ده دقیقه ای عکسدار رو حذف کنی!!!!»
    expect(wf).toContain("NIGHTLY_HOURS: '22:00'"); // «بجاش ساعت ده هر شب … در قالب یه عکس»
  });""",
        'test ورک‌فلو',
    ),
])

# ─────────────────────────── ۳) dec3-2-features ───────────────────────────
patch('tests/dec3-2-features.test.ts', [
    (
        """    expect(SRC).toContain('newsSlotMinutes'); // config خالص مانده (مرده) — انتشار حذف شد (۲۳ دسامبر)
    expect(YML).not.toContain("NEWS_SLOT_MINUTES: '"); // «کلا بسته خبری رو حذف کن» — ۲۳ دسامبر (کامنتِ یادداشت می‌ماند)""",
        """    expect(SRC).toContain('newsSlotMinutes'); // دورهٔ اسلات — زنده (بازگشت ۲۵ دسامبر)
    expect(YML).toContain("NEWS_SLOT_MINUTES: '10'"); // بازگشت ۲۵ دسامبر — حذف ۲۳ دسامبر اشتباه بود""",
        'test دورهٔ اسلات',
    ),
    (
        """  test('مسیر عکس خودِ خبر حذف شد (۲۳ دسامبر) — با بستهٔ خبری؛ جمع‌بندی ۲۲:۰۰ تنها انتشار خبری است', () => {
    // «کلا بسته خبری رو حذف کن» — عکس خودِ خبر جزو آن بسته بود؛ توییتهای کلیدواژه‌ای/فوری
    // و اطلاعیهٔ فروش (عکس‌دار) مستقل ماندند.
    expect(SRC).not.toContain('sendBalePhotoLadder(CFG.token, t, ph.imageUrl, cap)');
    expect(SRC).not.toContain('const img = mergedItems[g.matchIdx]?.imageUrl');
    expect(SRC).toContain('renderNightlyImagePng('); // انتشار تصویری یک‌صفحه‌ای ۲۲:۰۰
  });""",
        """  test('مسیر عکس خودِ خبر بازگشت (۲۵ دسامبر) — «من نگفته بودم اخبار ده دقیقه ای عکسدار رو حذف کنی»', () => {
    // عکس خودِ خبر + کپشن خلاصهٔ ۳خطی — مسیر اصلی اخبار ده‌دقیقه‌ای؛ توییتهای کلیدواژه‌ای/فوری
    // و اطلاعیهٔ فروش (عکس‌دار) نیز مستقل ماندند.
    expect(SRC).toContain('sendBalePhotoLadder(CFG.token, t, ph.imageUrl, cap)');
    expect(SRC).toContain('const img = mergedItems[g.matchIdx]?.imageUrl');
    expect(SRC).toContain('renderNightlyImagePng('); // انتشار تصویری یک‌صفحه‌ای ۲۲:۰۰ — هم‌زمان
  });""",
        'test عکس خود خبر',
    ),
    (
        """  test('هیچ بست خام در مسیر خبر (۲۳ دسامبر) — بستهٔ خبری کلاً حذف؛ درین صف بی‌انتشار، تحلیل مدل فقط ۲۲:۰۰', () => {
    const saleStart = SRC.indexOf('export async function runSaleAlerts');
    expect(SRC).not.toContain('const newsSlotKey = dailyCapReached'); // اسلات انتشار حذف شد
    expect(SRC).not.toContain('renderFullTextCardPages(overview'); // کارت بنفش سرریز بسته حذف
    expect(SRC).toContain('«مصرف» علامت خورد'); // درین صف بدون هیچ خام‌ارسالی
    expect(saleStart).toBeGreaterThan(0); // اطلاعیهٔ فروش مستقل ماند
  });""",
        """  test('هیچ بست خام در مسیر خبر — اسلات انتشار زنده؛ تحلیل مدل هر اسلات + کارت‌های تصویری', () => {
    const saleStart = SRC.indexOf('export async function runSaleAlerts');
    expect(SRC).toContain('const newsSlotKey = dailyCapReached'); // اسلات انتشار زنده (بازگشت ۲۵ دسامبر)
    expect(SRC).not.toContain('renderFullTextCardPages(overview'); // کارت بنفش سرریز بسته حذف ماند
    expect(SRC).not.toContain('درین صف انتشار بدون انتشار'); // درین‌صف (مصرف بی‌انتشار) حذف شد
    expect(saleStart).toBeGreaterThan(0); // اطلاعیهٔ فروش مستقل ماند
  });""",
        'test بست خام',
    ),
])

# ─────────────────────────── ۴) dec1-quiet-special ───────────────────────────
patch('tests/dec1-quiet-special.test.ts', [
    (
        """  test('بستهٔ خبری حذف شد (۲۳ دسامبر) — دیگر اسلات/گیت انتشار خبری وجود ندارد؛ صف بدون انتشار درین می‌شود', () => {
    // خواستهٔ ۲۳ دسامبر: «کلا بسته خبری رو حذف کن، بجاش ساعت ده هر شب کل اخبارهای اون روز
    // رو در یک صفحه جمع بندی، یکپارچه و تحلیل کن در قالب یه عکس»
    expect(src).not.toContain('Boolean(newsSlotKey) && !quietAtGate && queue.length > 0');
    expect(src).not.toContain('if (newsSlotKey &&');
    expect(src).toContain('بستهٔ خبری حذف شد');
    expect(src).toContain('if (bundleMode && !quietNow) await runSaleAlerts(state, summary);'); // اطلاعیهٔ فروش خودرو مستقل ماند
  });""",
        """  test('اخبار ده‌دقیقه‌ای تصویری بازگشت (۲۵ دسامبر) — اسلات/گیت انتشار خبری زنده؛ درین‌صف حذف', () => {
    // اصلاح ۲۵ دسامبر: «من نگفته بودم اخبار ده دقیقه ای عکسدار رو حذف کنی!!!!» — حذفِ ماندگار
    // فقط بستهٔ متنی/کهنه است (سحرگاهی ۰۵:۳۰ + تحلیل متنی ژئو ۲۲:۰۰)
    expect(src).toContain('Boolean(newsSlotKey) && !quietAtGate && queue.length > 0');
    expect(src).toContain('if (newsSlotKey &&');
    expect(src).not.toContain('درین صف انتشار بدون انتشار');
    expect(src).toContain('بستهٔ خبری متنی/کهنه حذف ماند'); // یادداشت اصلاح در bot.ts
    expect(src).toContain('if (bundleMode && !quietNow) await runSaleAlerts(state, summary);'); // اطلاعیهٔ فروش خودرو مستقل ماند
  });""",
        'test اسلات بازگشت',
    ),
    (
        """    expect(yml).not.toContain("NEWS_SLOT_MINUTES: '"); // اسلات انتشار خبر حذف — خبر فقط ۲۲:۰۰""",
        """    expect(yml).toContain("NEWS_SLOT_MINUTES: '10'"); // بازگشت ۲۵ دسامبر — اخبار ده‌دقیقه‌ای تصویری""",
        'test ورک‌فلو NEWS_SLOT',
    ),
])

# ─────────────────────────── ۵) dec10-2-features ───────────────────────────
patch('tests/dec10-2-features.test.ts', [
    (
        """  test('سیم‌کشی کپشن عکس خود خبر حذف شد (۲۳ دسامبر) — با بستهٔ خبری؛ قرارداد منبع داخلی در تابع می‌ماند', () => {
    expect(BOT_SRC).not.toContain('isDomesticSourceName(ph.source)'); // مسیر عکس خودِ خبر حذف شد
    expect(BOT_SRC).not.toContain('const srcShown = isDomesticSourceName(it.source)');
    expect(BOT_SRC).toContain('isDomesticSourceName'); // تابع خالص صادرشده می‌ماند
  });""",
        """  test('سیم‌کشی کپشن عکس خود خبر بازگشت (۲۵ دسامبر) — قرارداد منبع داخلی زنده', () => {
    expect(BOT_SRC).toContain('isDomesticSourceName(ph.source)'); // مسیر عکس خودِ خبر — بازگشت
    expect(BOT_SRC).toContain('const srcShown = isDomesticSourceName(it.source)');
    expect(BOT_SRC).toContain('isDomesticSourceName'); // تابع خالص صادرشده
  });""",
        'test کپشن عکس',
    ),
    (
        """  test('سیم‌کشی — لایهٔ دوگرامی: صف خبر حذف شد (۲۳ دسامبر)؛ توییت همان دوگرامی را دارد', () => {
    expect(BOT_SRC).not.toContain('nearDuplicateFa(it.text, s, { jaccard: 0.55 })'); // مسیر بستهٔ خبری حذف""",
        """  test('سیم‌کشی — لایهٔ دوگرامی: صف خبر زنده (بازگشت ۲۵ دسامبر)؛ توییت همان دوگرامی را دارد', () => {
    expect(BOT_SRC).toContain('nearDuplicateFa(it.text, s, { jaccard: 0.55 })'); // مسیر بستهٔ خبری — بازگشت""",
        'test دوگرامی',
    ),
])

# ─────────────────────────── ۶) dec10-upgrades ───────────────────────────
patch('tests/dec10-upgrades.test.ts', [
    (
        """  test('سیم‌کشی — هرس TTL با بستهٔ خبری حذف شد (۲۳ دسامبر)؛ توابع خالص می‌مانند + ورک‌فلو مستند', () => {
    // «کلا بسته خبری رو حذف کن» — صف انتشار هر چرخه بی‌انتشار درین می‌شود؛ TTL بی‌کار است.
    expect(SRC).not.toContain('pruneStaleBundleItems(queue, CFG.newsQueueTtlHours)');
    // تابع خالص در bot/bundle.ts صادر می‌ماند — همین فایل تست همان توابع را می‌سنجد (بالا)
    expect(YML).toContain("NEWS_QUEUE_TTL_HOURS: '12'"); // مستند (بی‌اثر) — سند معماری
  });""",
        """  test('سیم‌کشی — هرس TTL زنده (بازگشت ۲۵ دسامبر)؛ خبر کهنه هر چرخه صادقانه از صف حذف', () => {
    // سپر ضد خبرِ کهنه — ریشهٔ شکایت ۲۳ دسامبر (خبر «نزدیک شدن به شب چله» دو شب دیر)
    expect(SRC).toContain('pruneStaleBundleItems(queue, CFG.newsQueueTtlHours)');
    // تابع خالص در bot/bundle.ts صادر می‌ماند — همین فایل تست همان توابع را می‌سنجد (بالا)
    expect(YML).toContain("NEWS_QUEUE_TTL_HOURS: '12'"); // زنده — سپر ضد خبرِ کهنه
  });""",
        'test TTL',
    ),
])

# ─────────────────────────── ۷) dec11-features ───────────────────────────
patch('tests/dec11-features.test.ts', [
    (
        """    expect(BOT_SRC).toContain('state.dailyPool = [];');
    expect(BOT_SRC).not.toContain('if (deliveredIdx.has(g.matchIdx) && g.text) markMsg(g.text)');""",
        """    expect(BOT_SRC).toContain('state.dailyPool = [];');
    expect(BOT_SRC).toContain('if (deliveredIdx.has(g.matchIdx) && g.text) markMsg(g.text)'); // بازگشت ۲۵ دسامبر — علامت خلاصهٔ دیده‌شده""",
        'test ضدتکرار',
    ),
])

print('پایان — همهٔ تست‌ها هم‌راستا شدند.')
