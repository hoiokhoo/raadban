#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""۷ دسامبر ۲۰۲۶ — همگام‌سازی تست‌ها با بخش «اخبار فوری شبانگاهی»:
پنجرهٔ ۰۰-۰۶، دامنهٔ سه‌گانه، عنوان کارت/آلارم، بدون آلارم متحرک."""
import sys

D1 = '/home/z/my-project/tests/dec1-quiet-special.test.ts'
D2 = '/home/z/my-project/tests/dec2-night-special.test.ts'
D3 = '/home/z/my-project/tests/dec3-2-features.test.ts'

def patch(path, pairs):
    src = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in src:
            print(f'!! NOT FOUND in {path}: {old[:70]!r}'); sys.exit(1)
        src = src.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(src)
    print(f'OK — patched {path} ({len(pairs)} edits)')

# ---------------- dec1 — گیت سه‌گانه + عنوان کارت/آلارم + ساختار ----------------
d1 = open(D1, encoding='utf-8').read()

# ۱) بازنویسی بلوک گیت کلیدواژه — از describe تا describe بعدی
gate_start = d1.index("describe('گیت خبر خاص")
gate_end = d1.index("describe('ساعت سکوت — هندسهٔ خالص")
NEW_GATE = """describe('گیت دامنهٔ «اخبار فوری شبانگاهی» — فقط سه دامنه (خواستهٔ ۷ دسامبر ۲۰۲۶)', () => {
  test('دامنهٔ ۱ — کلیدواژهٔ نظامی + درگیرِ ایران/آمریکا/اسرائیل در همان متن', () => {
    expect(isWarNewsText('آمریکا موشک‌های جدیدی را به منطقه گسیل داشت')).toBe(true); // موشک + آمریکا
    expect(isWarNewsText('پدافند ایران موشک‌های اسرائیل را رهگیری کرد')).toBe(true); // موشک/پدافند + ایران/اسرائیل
    expect(isWarNewsText('جنگنده‌های رژیم صهیونیستی مرز را نقض کردند')).toBe(true); // جنگنده + صهیونیست
    expect(isWarNewsText('پهپاد MQ-9 آمریکا سرنگون شد')).toBe(true); // mq9/سرنگون + آمریکا
    expect(isWarNewsText('پهپاد ام‌کیو۹ آمریکا')).toBe(true); // ام‌کیو فارسی + آمریکا
    expect(isWarNewsText('بمباران مواضع ایرانیان ادامه دارد')).toBe(true); // بمب(بمباران) + ایران(ایرانیان)
    expect(isWarNewsText('نیروی هوافضای سپاه پاسداران بیانیه داد')).toBe(true); // هوافضا + سپاه پاسداران
    expect(isWarNewsText('وضعیت جنگ ایران و آمریکا تشدید شد')).toBe(true); // جنگ + ایران/آمریکا
    expect(isWarNewsText('تحریم‌های آمریکا علیه برنامهٔ موشکی ایران')).toBe(true); // کاندیدای ارزان — داوری نهایی با تحلیلگر AI
  });

  test('کلیدواژهٔ نظامی بدون درگیر سه‌گانه دیگر کاندیدا نمی‌شود (خواستهٔ ۷ دسامبر — فقط همین)', () => {
    expect(isWarNewsText('انفجار مهیب در شرق بغداد گزارش شده است')).toBe(false); // بدون ایران/آمریکا/اسرائیل
    expect(isWarNewsText('آزمون موشکی کره شمالی')).toBe(false);
    expect(isWarNewsText('جنگ اوکراین و روسیه تشدید شد')).toBe(false);
    expect(isWarNewsText('بمب‌گذاری در مرکز شهر')).toBe(false);
    expect(isWarNewsText('پهپاد شناسایی مرز را رد کرد')).toBe(false);
    expect(isWarNewsText('انهدم یک پهپاد مهاجم توسط پدافند')).toBe(false);
    expect(isWarNewsText('وضعیت جنگ در منطقه تشدید شد')).toBe(false); // جنگ بدون نام درگیرِ سه‌گانه
  });

  test('دامنهٔ ۲ — تنگهٔ هرمز به‌تنهایی کاندیداست (زدوخوردهای فعلی هرمز)', () => {
    expect(isWarNewsText('تنگه هرمز و تهدید بستن آن')).toBe(true);
    expect(isWarNewsText('Tanker diverted in the strait of Hormuz')).toBe(true);
    expect(isWarNewsText('درگیری دریایی در تنگه هرمز گزارش شد')).toBe(true);
  });

  test('دامنهٔ ۳ — زلزله و بلایای طبیعی به‌تنهایی کاندیدایند («منتظر بشه»)', () => {
    expect(isWarNewsText('زلزلهٔ ۵ ریشتری استان هرمزگان را لرزاند')).toBe(true);
    expect(isWarNewsText('زمین‌لرزهٔ مهیب مناطق غربی را لرزاند')).toBe(true);
    expect(isWarNewsText('سیل و طوفان در استان‌های جنوبی')).toBe(true);
    expect(isWarNewsText('Strong earthquake shakes southern Iran')).toBe(true);
    expect(isWarNewsText('اعلام وضعیت در پی آتشفشان و سونامی')).toBe(true);
  });

  test('معادل عربی — نظامی + درگیر، یا هرمز/بلیا', () => {
    expect(isWarNewsText('إطلاق صاروخ باليستي نحو تل أبيب')).toBe(true); // صاروخ + ابیب(تل‌آویو)
    expect(isWarNewsText('القوة الجوفضائية الإيرانية')).toBe(true); // جوفضائ + ایران(الإيرانية)
    expect(isWarNewsText('مضيق هرمز')).toBe(true); // هرمز به‌تنهایی
    expect(isWarNewsText('زلزال قوي يضرب طهران')).toBe(true); // زلزال — بلای طبیعی
    expect(isWarNewsText('انفجار عنيف في ميناء')).toBe(false); // انفجار بدون درگیر سه‌گانه
    expect(isWarNewsText('استمرار الحرب في المنطقة')).toBe(false); // حرب بدون درگیر سه‌گانه
    expect(isWarNewsText('إسقاط طائرة ام كيو-9')).toBe(false); // ام کیو بدون درگیر سه‌گانه
  });

  test('معادل انگلیسی و عبری — نظامی + درگیر؛ هرمز؛ بلای طبیعی', () => {
    expect(isWarNewsText('Iran test-fires new ballistic missile')).toBe(true); // missile + Iran
    expect(isWarNewsText('Israeli warplanes crossed into Lebanese airspace')).toBe(true); // warplanes + Israeli
    expect(isWarNewsText('Tehran warns of all-out war')).toBe(true); // war + Tehran
    expect(isWarNewsText('צה"ל תקף במטוס קרב וכטב"ם בדרום לבנון')).toBe(true); // מטוס קרב/כטב + צה"ל(اسرائیل)
    expect(isWarNewsText('The drone was shot down over the sea')).toBe(false); // بدون درگیر
    expect(isWarNewsText('MQ-9 Reaper conducted a surveillance flight')).toBe(false);
    expect(isWarNewsText('Aerospace Force unveils new systems')).toBe(false);
    expect(isWarNewsText('Ukraine war: drones hit Kyiv')).toBe(false);
    expect(isWarNewsText('נערך ניסוי בטיל שיוט')).toBe(false); // טיל بدون درگیر
  });

  test('منفی‌های کاذب — جنگل/مسیر/حوادث عادی هرگز کاندیدا نمی‌شوند', () => {
    expect(isWarNewsText('کاشت نهال در جنگل‌های شمال انجام شد')).toBe(false); // جنگل ≠ جنگ
    expect(isWarNewsText('مسیر تازه‌ای برای صادرات میوه باز شد')).toBe(false); // مسیر ≠ مسیرة
    expect(isWarNewsText('The economy grew 2% this quarter')).toBe(false);
    expect(isWarNewsText('بازار سرمایه امروز با رشد ملایم همراه بود')).toBe(false);
    expect(isWarNewsText('ثبت‌نام اعتکاف استانی آغاز شد')).toBe(false);
    expect(isWarNewsText('')).toBe(false);
    expect(isWarNewsText('   ')).toBe(false);
  });

  test('استقلال از گیت قرمز — دامنهٔ سه‌گانه بدون خط قرمز هم می‌گیرد؛ قرمزِ بی‌دامنه نمی‌گیرد', () => {
    // زلزله بدون هیچ واژهٔ جنگ/ایران — کاندیدای شبانگاهی است (قرمزِ فوری نمی‌شد)
    expect(isWarNewsText('زمین‌لرزهٔ ۶ ریشتری ناحیهٔ مرزی')).toBe(true);
    // قرمزِ بی‌دامنه: ایران بدون کلیدواژهٔ نظامی/هرمز/بلیا — فقط مسیر قرمزِ توییت، نه شبانگاهی
    expect(isWarNewsText('بیانیهٔ رهبر انقلاب دربارهٔ اقتصاد مقاومتی')).toBe(false);
  });
});

"""
d1 = d1[:gate_start] + NEW_GATE + d1[gate_end:]

# ۲) عنوان کارت و پانوشت
d1 = d1.replace("اخبار جنگ امروز از جبهه‌ها", "اخبار جنگ امروز از جبهه‌ها")  # no-op safeguard
pairs1 = [
    # سرنوست تست SVG کارت
    ("    expect(svg).toContain('اخبار جنگ'); // عنوان سربرگ — خواستهٔ ۳ دسامبر",
     "    expect(svg).toContain('اخبار فوری شبانگاهی'); // عنوان سربرگ — خواستهٔ ۷ دسامبر"),
    ("    expect(svg).not.toContain('خبر خاص'); // عنوان قدیمی حذف شد",
     "    expect(svg).not.toContain('خبر خاص'); // عنوان قدیمی حذف شد\n    expect(svg).not.toContain('اخبار جنگ'); // نام ۳ دسامبر هم حذف شد"),
    ("    expect(svg).toContain('۳ خبر جنگ در یک بسته'); // پانوشت",
     "    expect(svg).toContain('۳ خبر فوری شبانگاهی در یک بسته'); // پانوشت"),
    ("    expect(makeWarBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — اخبار جنگ');",
     "    expect(makeWarBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — اخبار فوری شبانگاهی');"),
    # تست آلارم
    ("""    const svg = makeWarAlarmSvg();
    expect(svg).toContain('جنگ'); // عنوان قرص""",
     """    const svg = makeWarAlarmSvg();
    expect(svg).toContain('فوری'); // عنوان قرص — بخش «اخبار فوری شبانگاهی» (۷ دسامبر)
    expect(svg).not.toContain('>جنگ<');"""),
    # ساختار — پلهٔ قرمز برای دامنهٔ شبانگاهی بیرون پنجره غیرفعال
    ("    expect(src).toContain('if (isRed && !quietNow) {');",
     "    expect(src).toContain('if (isRed && !quietNow && !isWarKw) {'); // ۷ دسامبر: دامنهٔ سه‌گانه بیرون ۰۰-۰۶ هرگز قرمز نمی‌شود"),
    # سرنوست describe کارت/آلارم
    ("describe('کارت اخبار جنگ — قرمز ثابت چندموردی (بدون آلارم متحرک)', () => {",
     "describe('کارت اخبار فوری شبانگاهی — قرمز ثابت چندموردی (بدون آلارم متحرک)', () => {"),
    ("describe('آلارم قرمز «ثابت» جنگ — مستقل (بدون گیف متحرک)', () => {",
     "describe('آلارم قرمز «ثابت» — مستقل (بدون گیف متحرک)', () => {"),
]
for old, new in pairs1:
    if old not in d1:
        print(f'!! NOT FOUND in dec1: {old[:70]!r}'); sys.exit(1)
    d1 = d1.replace(old, new, 1)

# ۳) سرنوست فایل — یادداشت ۷ دسامبر
old_hdr = " * پوشش: گیت کلیدواژهٔ جنگ (FA/AR/EN/HE + مثبت/منفی کاذب) + هندسهٔ ساعت سکوت/اسلات سحرگاهی"
new_hdr = (" * ۷ دسامبر ۲۰۲۶: «فقط اخبار بسیار خاص و مهم در مورد زدوخورد موشکی بین ایران و آمریکا و\n"
           " * اسراییل و زدوخوردهای فعلی تنگه هرمز و زلزله و بلایای طبیعی — فقط همین» — دامنهٔ سه‌گانه\n"
           " * + عنوان «اخبار فوری شبانگاهی» + پنجرهٔ ۱۲ شب تا ۶ صبح (تست‌ها: tests/dec7-urgent-nightly.test.ts).\n"
           " * پوشش: گیت دامنهٔ سه‌گانه (FA/AR/EN/HE + مثبت/منفی کاذب) + هندسهٔ ساعت سکوت/اسلات سحرگاهی")
if old_hdr in d1:
    d1 = d1.replace(old_hdr, new_hdr, 1)
else:
    print('WARN: header marker not found in dec1 — skipping')

open(D1, 'w', encoding='utf-8').write(d1)
print('OK — dec1 rewritten')

# ---------------- dec2 — پنجرهٔ ۰-۶، پرامپت، yml ----------------
pairs2 = [
    # هدر
    (" * پوشش: هندسهٔ پنجرهٔ شب ۲۳→۵ + envHour (صفر صریح) + داوری JSON تحلیل‌گر جنگ + مسیریابی",
     " * ۷ دسامبر ۲۰۲۶: پنجره ۱۲ شب تا ۶ صبح («تایم بندی بخش اخبار خاص میخوام از 12 شب باشه تا\n"
     " * 6 صبح و خارج از این بازه نمیخوام از این اخبار ارسال بشه») + دامنهٔ سه‌گانه + تغییر نام به\n"
     " * «اخبار فوری شبانگاهی». پوشش: هندسهٔ پنجرهٔ ۰۰→۰۶ + envHour (صفر صریح) + داوری JSON + مسیریابی"),
    # بلوک پنجره
    ("""describe('پنجرهٔ شب اخبار جنگ (WAR_NIGHT ۲۳→۵) — isQuietHour', () => {
  const NIGHT: [number, number] = [23, 5];

  test('شب از ۲۳:۰۰ آغاز می‌شود — ۲۲:۵۹ هنوز بیرون است', () => {
    expect(isQuietHour(22 * 60 + 59, ...NIGHT)).toBe(false);
    expect(isQuietHour(23 * 60, ...NIGHT)).toBe(true); // اولین دقیقهٔ شب
  });

  test('تمام نیمه‌شب تا بامداد داخل پنجره است', () => {
    expect(isQuietHour(23 * 60 + 59, ...NIGHT)).toBe(true);
    expect(isQuietHour(0, ...NIGHT)).toBe(true); // نیمه‌شب
    expect(isQuietHour(3 * 60, ...NIGHT)).toBe(true);
    expect(isQuietHour(4 * 60 + 59, ...NIGHT)).toBe(true);
  });

  test('بامدادِ ۰۵:۰۰ پنجره می‌بندد — روزِ کامل بیرون است', () => {
    expect(isQuietHour(5 * 60, ...NIGHT)).toBe(false);
    expect(isQuietHour(6 * 60, ...NIGHT)).toBe(false);
    expect(isQuietHour(12 * 60, ...NIGHT)).toBe(false); // ظهر
    expect(isQuietHour(21 * 60, ...NIGHT)).toBe(false); // شبانگاهی ۲۱ — خواستهٔ ۲ دسامبر ملغی شد
  });""",
     """describe('پنجرهٔ اخبار فوری شبانگاهی (WAR_NIGHT ۰→۶) — isQuietHour', () => {
  const NIGHT: [number, number] = [0, 6];

  test('شب از ۰۰:۰۰ (۱۲ شب) آغاز می‌شود — ۲۳:۵۹ شب قبل هنوز بیرون است', () => {
    expect(isQuietHour(23 * 60 + 59, ...NIGHT)).toBe(false); // شبِ قبلِ نیمه‌شب
    expect(isQuietHour(0, ...NIGHT)).toBe(true); // اولین دقیقه — ۱۲ شب
  });

  test('تمام نیمه‌شب تا بامداد داخل پنجره است', () => {
    expect(isQuietHour(59, ...NIGHT)).toBe(true);
    expect(isQuietHour(3 * 60, ...NIGHT)).toBe(true);
    expect(isQuietHour(5 * 60 + 59, ...NIGHT)).toBe(true); // ۰۵:۵۹ — آخرین دقیقه
  });

  test('بامدادِ ۰۶:۰۰ پنجره می‌بندد — روزِ کامل بیرون است', () => {
    expect(isQuietHour(6 * 60, ...NIGHT)).toBe(false); // ۶ صبح — پایان
    expect(isQuietHour(12 * 60, ...NIGHT)).toBe(false); // ظهر
    expect(isQuietHour(21 * 60, ...NIGHT)).toBe(false); // شبانگاهی ۲۱ — خواستهٔ ۲ دسامبر ملغی شد
  });"""),
    # پرامپت
    ("""  test('پرامپت تحلیل‌گر جنگ — قرارداد JSON و معیار «واقعی و مهم» صریح است', () => {
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('"war"');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('summaryFa');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('ورزش'); // مثبت کاذب کلیدواژه
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زد و خورد موشکی و پدافندی'); // عین خواستهٔ کاربر
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('واقعی و مهم'); // عین خواستهٔ کاربر
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('ایران، اسرائیل و آمریکا');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('پدافند');
  });""",
     """  test('پرامپت تحلیل‌گر شبانگاهی — قرارداد JSON و دامنهٔ سه‌گانهٔ ۷ دسامبر صریح است', () => {
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('"war"');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('summaryFa');
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('ورزش'); // مثبت کاذب کلیدواژه
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('بسیار خاص و مهم'); // عین خواستهٔ کاربر ۷ دسامبر
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زد و خورد موشکی'); // دامنهٔ ۱
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('تنگهٔ هرمز'); // دامنهٔ ۲
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('زلزله و بلایای طبیعی'); // دامنهٔ ۳
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('اخبار فوری شبانگاهی'); // نام تازهٔ بخش
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('شک دارید → war=false'); // دقت مقدم بر احتیاط
    expect(DEFAULT_WAR_ANALYST_PROMPT).toContain('پدافند');
  });"""),
    # پیکربندی و yml
    ("""  test('پیکربندی پنجرهٔ ۲۳→۵ و پیش‌فرض‌ها', () => {
    expect(src).toContain("warNightStartHour: envHour('WAR_NIGHT_START_HOUR', 23)");
    expect(src).toContain("warNightEndHour: envHour('WAR_NIGHT_END_HOUR', 5)");
    expect(src).not.toContain('SPECIAL_NIGHT');
  });""",
     """  test('پیکربندی پنجرهٔ ۰۰→۰۶ (۷ دسامبر: «از 12 شب تا 6 صبح») و پیش‌فرض‌ها', () => {
    expect(src).toContain("warNightStartHour: envHour('WAR_NIGHT_START_HOUR', 0)");
    expect(src).toContain("warNightEndHour: envHour('WAR_NIGHT_END_HOUR', 6)");
    expect(src).not.toContain('SPECIAL_NIGHT');
  });"""),
    ("""  test('ورک‌فلو — پنجرهٔ ۲۳/۵ پیکربندی شده؛ متغیرهای قدیمی حذف', () => {
    expect(yml).toContain("WAR_NIGHT_START_HOUR: '23'");
    expect(yml).toContain("WAR_NIGHT_END_HOUR: '5'");""",
     """  test('ورک‌فلو — پنجرهٔ ۰/۶ پیکربندی شده (۷ دسامبر)؛ متغیرهای قدیمی حذف', () => {
    expect(yml).toContain("WAR_NIGHT_START_HOUR: '0'");
    expect(yml).toContain("WAR_NIGHT_END_HOUR: '6'");"""),
    # هدر describe envHour
    ("// ---------- پنجرهٔ شب اخبار جنگ — هندسهٔ خالص (۲۳ تا ۵) ----------",
     "// ---------- پنجرهٔ اخبار فوری شبانگاهی — هندسهٔ خالص (۰۰ تا ۰۶ — ۷ دسامبر) ----------"),
    # تست ساختاری: گیت قرمز
    ("    expect(src).toContain('if (isWarKw && warNightNow) {'); // گیت پنجره در خط توییت",
     "    expect(src).toContain('if (isWarKw && warNightNow) {'); // گیت پنجره در خط توییت\n    expect(src).toContain('if (isRed && !quietNow && !isWarKw) {'); // ۷ دسامبر: دامنهٔ سه‌گانه بیرون پنجره هرگز قرمز نمی‌شود"),
]
patch(D2, pairs2)

# ---------------- dec3-2 — نمونهٔ گیت با درگیر ----------------
patch(D3, [
    ("    expect(isWarNewsText('بمباران پدافندی')).toBe(true); // گیت جنگ سر جایش",
     "    expect(isWarNewsText('بمباران پهپادی اسرائیل')).toBe(true); // گیت شبانگاهی سر جایش (۷ دسامبر: نظامی + درگیر سه‌گانه)"),
])
print('ALL DONE')
