#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""حذف تابع مردهٔ runDawnSummary + پاک‌سازی importهای بی‌استفاده از bot/bot.ts (۲۳ دسامبر)."""
import io

P = '/home/z/my-project/bot/bot.ts'
src = io.open(P, encoding='utf-8').read()
lines = src.split('\n')

def find(needle, from_=0):
    for i in range(from_, len(lines)):
        if needle in lines[i]:
            return i
    raise SystemExit(f'NOT FOUND: {needle}')

# ── حذف runDawnSummary (مرده — جزو خانوادهٔ بستهٔ خبری حذف‌شده) ──
d0 = find('/** زمینهٔ اجرای خلاصهٔ سحرگاهی — همان SlotsCtx')
d1 = find('export async function runDawnSummary(ctx: DawnCtx)')
assert d0 < d1
end = find('export async function runDigestAndMarketSlots(ctx: SlotsCtx)')
# حذف تا خط قبل از runDigestAndMarketSlots (شامل کامنت‌های میانی اگر متعلق به dawn بود)
lines[d0:end] = ['// ── خلاصهٔ سحرگاهی ۰۵:۳۰ حذف شد (۲۳ دسامبر) — جزو خانوادهٔ بستهٔ خبری؛',
                 '//    «کلا بسته خبری رو حذف کن»: خبر شب دیگر متن صبحگاهی نمی‌سازد؛ امشب در آرشیو',
                 '//    می‌نشیند و فردا ۲۲:۰۰ در جمع‌بندی تصویری می‌آید. تابع خالص dawnCorpus/dueDawnKey',
                 '//    (مورد استفادهٔ تست‌ها) در بالا می‌ماند. توییتهای فوریِ شبِ نگه‌داشته با همان',
                 '//    «توییتهای شبِ مانده» پس از ساعت سکوت تحویل می‌شوند. ──',
                 '']

out = '\n'.join(lines)
io.open(P, 'w', encoding='utf-8').write(out)
print('dawn removed')

# ── پاک‌سازی importهای بی‌استفاده ──
src = io.open(P, encoding='utf-8').read()
import re

def drop_from_import(stmt_start, names):
    """از جملهٔ import چندخطی، نام‌های بی‌استفاده را حذف می‌کند."""
    global src
    m = re.search(stmt_start + r'\n(.*?)\}from', src, re.S) or re.search(stmt_start + r'\n(.*?)\n\} from', src, re.S)
    # الگوی عمومی: از خط شروع تا خطی که با '} from' یا '}from' تمام می‌شود
    mm = re.search(re.escape(stmt_start) + r'([^\n]*\n(?:[^\n]*\n)*?)\} from', src)
    if not mm:
        return
    block = mm.group(0)
    for n in names:
        # فقط اگر نام در کل فایل فقط همین یک‌بار (درون این import) است
        total = len(re.findall(r'\b' + re.escape(n) + r'\b', src))
        if total <= 1:
            newblock = re.sub(r'\n?\s*' + re.escape(n) + r',', '', block)
            if newblock == block:
                newblock = re.sub(r',?\n?\s*' + re.escape(n) + r'(?=[,\n}])', '', block)
            src = src.replace(block, newblock)
            block = newblock

drop_from_import("import { dueBundleSlotKey, buildBundleChunks,", ['dueBundleSlotKey', 'pruneStaleBundleItems', 'budgetQueueForBundle'])
drop_from_import("import { runImportanceJury, juryCachePut,", ['runImportanceJury', 'juryCachePut'])
drop_from_import("import { intakeVerdict, filterNewsIntake, attributionOf,", ['attributionOf', 'attributionMatch'])
drop_from_import("import {", [])  # noop

# HOURLY_CORPUS_MAX_ITEMS از import hourly
src = re.sub(r'\n\s*HOURLY_CORPUS_MAX_ITEMS,', '\n', src, count=1)
# dropAlreadySent از import hourly
src = re.sub(r'\n\s*dropAlreadySent,', '\n', src, count=1)

io.open(P, 'w', encoding='utf-8').write(src)
print('imports cleaned')
