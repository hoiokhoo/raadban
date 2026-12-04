#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Apply sale-announcement.ts fixes (Dec 5 audit) with exact byte-level matching."""
import sys

P = '/home/z/my-project/bot/sale-announcement.ts'
src = open(P, encoding='utf-8').read()

# ── Fix 1: priceGroundedInText — token equality instead of digit-blob substring ──
old1 = """  const tn = faToEnDigits(text || '').replace(/٫/g, '.').replace(/[٬,\\u200c]/g, '');
  const digitsOnly = tn.replace(/[^\\d.]/g, '');
  if (digitsOnly.includes(String(Math.round(toman)))) return true; // عدد کامل تومانی
  if (digitsOnly.includes(String(Math.round(toman * 10)))) return true; // عدد کامل ریالی"""
new1 = """  const tn = faToEnDigits(text || '').replace(/٫/g, '.').replace(/[٬,\\u200c]/g, '');
  // ممیزی ۵ دسامبر — تطبیق «توکنِ عددی» (نه زیررشتهٔ ارقام‌چسبیده: «100000000» ⊂ «1100000000»
  // بود و قیمتِ ساختگی پاسِ گارد می‌شد). توکن = دنبالهٔ رقم/نقطه با مرز غیررقمی دو طرف.
  const numTokens = (tn.match(/\\d+(?:\\.\\d+)?/g) || []);
  const hasToken = (v: number): boolean => numTokens.includes(String(Math.round(v)));
  if (hasToken(toman)) return true; // عدد کامل تومانی
  if (hasToken(toman * 10)) return true; // عدد کامل ریالی"""

if old1 not in src:
    print('FAIL: block1 not found'); sys.exit(1)
src = src.replace(old1, new1, 1)

# ── Fix 2: resolveSaleAiDraft — exact label match only ──
old2 = """    const hit = SALE_PORTALS.find((p) => normSaleText(p.label) === t || normSaleText(p.label).includes(t) || t.includes(normSaleText(p.label)));"""
new2 = """    // ممیزی ۵ دسامبر — فقط تطبیق «دقیق»: تطبیق زیررشته‌ای هر دو سو بسته شد — «سامانه فروش» ⊂
    // «سامانه فروش کوشا خودرو (کیا)» بود و لینک کیا به هر اطلاعیه‌ای می‌چسبید؛ «کی ام سی» ⊂
    // «کی ام سی SR3» هم همین — مدل اشتباه، قیمت بازار اشتباه. پاسخ عمومی AI = بی‌لینک صادقانه.
    const hit = SALE_PORTALS.find((p) => normSaleText(p.label) === t);"""
if old2 not in src:
    print('FAIL: block2 not found'); sys.exit(1)
src = src.replace(old2, new2, 1)

old3 = """    const hit = CAR_BAMA_MODELS.find((m) => normSaleText(m.label) === t || normSaleText(m.label).includes(t) || t.includes(normSaleText(m.label)));"""
new3 = """    const hit = CAR_BAMA_MODELS.find((m) => normSaleText(m.label) === t);"""
if old3 not in src:
    print('FAIL: block3 not found'); sys.exit(1)
src = src.replace(old3, new3, 1)

# ── Fix 3: parseSaleAnnouncements — stop the 7-day prune (re-sends); keep 300 cap ──
old4 = """  const out: Record<string, number> = {};
  for (const [k, ts] of Object.entries(seen || {})) if (now - ts < 7 * 86_400_000) out[k] = ts; // هرس ۷ روزه — کهنه‌ها دوباره «تازه» می‌شوند"""
new4 = """  const out: Record<string, number> = {};
  // ممیزی ۵ دسامبر — هرسِ ۷روزه حذف شد: اطلاعیه‌ای که هنوز صفحهٔ اول t.me/s است پس از ۷ روز
  // دوباره «تازه» می‌شد و بازارسال می‌شد. سقف ۳۰۰ مدخل با ترتیب تازگی خودش حافظه را می‌بندد.
  for (const [k, ts] of Object.entries(seen || {})) out[k] = ts;"""
if old4 not in src:
    print('FAIL: block4 not found'); sys.exit(1)
src = src.replace(old4, new4, 1)

open(P, 'w', encoding='utf-8').write(src)
print('OK: all 4 sale-announcement.ts fixes applied')
