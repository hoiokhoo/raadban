#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ویرایش جراحی bot/bot.ts — حذف کامل مسیر انتشار بستهٔ خبری (۲۳ دسامبر ۲۰۲۶).
منطق‌های دانه‌ای با محتوا چک می‌شوند تا خطای جابه‌جایی رخ ندهد."""
import io, sys

P = '/home/z/my-project/bot/bot.ts'
src = io.open(P, encoding='utf-8').read()
lines = src.split('\n')  # 0-based

def find_idx(needle, from_=0):
    for i in range(from_, len(lines)):
        if needle in lines[i]:
            return i
    raise SystemExit(f'NOT FOUND: {needle}')

# ── Region A: سربرگ بستهٔ خبری + آغاز bundleMode + خلاصهٔ سحرگاهی → حذف خلاصه ──
a0 = find_idx('// ── بستهٔ خبری ۲ساعته + بستهٔ جداگانهٔ توییت — خواستهٔ کاربر (۱۲ نوامبر ۲۰۲۶):')
dawn = find_idx('if (!overBudget()) await runDawnSummary(')
assert a0 < dawn
stale = find_idx('// ── توییت‌های ماندهٔ شب (ممیزی ۵ دسامبر)')
assert dawn < stale

regionA_new = """  // ── بستهٔ خبری حذف شد — خواستهٔ کاربر (۲۳ دسامبر ۲۰۲۶): «کلا بسته خبری رو حذف کن، بجاش
  //    ساعت ده هر شب کل اخبارهای ارسالی اون روز رو در یک صفحه جمع بندی، یکپارچه و تحلیل کن
  //    در قالب یه عکس». خبرها در طول روز فقط «آرشیو روزانه» (state.dailyPool) را پر می‌کنند و
  //    انتشارشان تنها در جمع‌بندی یک‌صفحه‌ای ۲۲:۰۰ است (runNightlyAnalysis در ادامهٔ main).
  //    میراث: خلاصهٔ سحرگاهی ۰۵:۳۰ و کارت‌های خبری دوره‌ای حذف شدند — هر دو «بستهٔ خبری»
  //    بودند و ریشهٔ شکایت ۲۳ دسامبر همین بود: خبر «نزدیک شدن به شب چله» دو شب پس از شبِ
  //    چله با وقفهٔ صف/اسلات منتشر می‌شد. خبر فوری جنگ/زلزله (breaking) و توییت‌های
  //    کلیدواژه‌ای و اطلاعیه‌های فروش مستقل از این حذفاند و می‌مانند. ──
  if (bundleMode) {
"""

# Region A = [a0 .. stale-1] جایگزین؛ stale tweets flush دست‌نخورده می‌ماند
lines[a0:stale] = regionA_new.split('\n')

# ── Region C: کل زنجیرهٔ انتشار بستهٔ خبری → درین صف بدون انتشار ──
c0 = find_idx('// ── بستهٔ خبری — اسلات‌های زوج')
# پایان: آخرین شاخهٔ زنجیرهٔ else-if — «صف خالی بود» + بستنِ بلوک
cEndLine = find_idx('صف خالی بود', c0)
# پیداکردن بستن بلوک if بعد از آن خط (۴ خط بعدی)
close = None
for j in range(cEndLine, cEndLine + 8):
    if lines[j].strip() == '}':
        close = j
        break
assert close is not None
tweetBundleComment = find_idx('// ── بستهٔ جداگانهٔ توییت حذف شد (خواستهٔ کاربر ۳ دسامبر ۲۰۲۶)')
assert close < tweetBundleComment

regionC_new = """    // ── درین صف انتشار بدون انتشار (۲۳ دسامبر) — «کلا بسته خبری رو حذف کن»: موارد صف
    //    «مصرف» علامت می‌خورند (ضدتکرارِ واکشی منبع) و صف خالی می‌ماند؛ رویدادها از قبل در
    //    آرشیو روزانه‌اند (خط لولهٔ دروازهٔ ورودی همین چرخه) و امشب ۲۲:۰۰ در جمع‌بندی
    //    یک‌صفحه‌ای می‌آیند. هیچ موردی دوباره-صف نمی‌شود؛ هیچ خبری گم نمی‌شود. ──
    if (queue.length > 0) {
      for (const q of queue) {
        for (const id of q.ids || []) sentIds.push(id);
        for (const tk of q.titleKeys || []) sentTitles.push(tk);
        for (const tt of q.titleTexts || []) sentTitleTexts.push(tt);
        if (q.text) sentMsgTexts.push(normalizeTitle(q.text).slice(0, 160));
      }
      const drained = queue.length;
      queue.length = 0;
      persistNow(); // مصرف صف — بی‌درنگ ذخیره
      console.log(`🗑 بستهٔ خبری حذف شد — ${enToFaDigits(String(drained))} مورد صف «مصرف» علامت خورد؛ خبرهای امروز فقط در جمع‌بندی تصویری ۲۲:۰۰ می‌آیند (آرشیو روزانه: ${enToFaDigits(String((state.dailyPool || []).length))} رویداد)`);
    }
"""
lines[c0:close + 1] = regionC_new.split('\n')

# ── Region D: فراخوانی runGeoAnalysis در main → جمع‌آوری هرچرخه‌ای ژئو ──
d0 = find_idx('// ── تحلیل جامع ۸ساعتهٔ یکپارچه — خواستهٔ کاربر ۲۰ نوامبر (سوم): تنها بستهٔ تحلیلی روز،')
assert find_idx('else await runGeoAnalysis({ state, summary, dryRun: false') > d0
dPersist = find_idx('persistNow(); // تحلیل ۸ساعته ارسال شد')
assert d0 < dPersist < d0 + 8
regionD_new = """  // ── جمع‌آوری هرچرخه‌ای کانال‌های چپ و راست (۲۳ دسامبر) — سوخت آرشیو روزانه؛ جایگزین
  //    اسلات تحلیل ژئو در main (runGeoAnalysis دیگر از main صدا زده نمی‌شود — خروجی تحلیلیِ
  //    شب = همان یک تصویر جمع‌بندی ۲۲:۰۰؛ کانال‌های چپ و راست در پیکرهٔ آن حاضرند). ──
  await collectGeoPoolEvents({ state, summary });
  persistNow(); // آرشیو روزانه/شناسه‌های ژئو — بی‌درنگ ذخیره (ممیزی ۲۵ نوامبر)
"""
lines[d0:dPersist + 1] = regionD_new.split('\n')

# ── Region E: سربرگ فراخوانی شبانه ──
e0 = find_idx('// ── تحلیل جامع شبانهٔ ۲۲:۳۰ — خاموش (NIGHTLY_HOURS')
ePersist = find_idx('persistNow(); // تحلیل شبانه (در صورت فعال‌بودن)')
assert e0 < ePersist < e0 + 6
regionE_new = """  // ── جمع‌بندی شبانهٔ یک‌صفحه‌ای ۲۲:۰۰ — خواستهٔ ۲۳ دسامبر: «ساعت ده هر شب کل اخبارهای
  //    اون روز رو در یک صفحه جمع بندی، یکپارچه و تحلیل کن در قالب یه عکس». ──
  if (overBudget()) console.warn('⏱️ مهلت چرخه — جمع‌بندی شبانه به چرخهٔ بعد می‌ماند (اسلات علامت نمی‌خورد)');
  else await runNightlyAnalysis({ state, summary, dryRun: false });
  persistNow(); // جمع‌بندی شبانه — بی‌درنگ ذخیره (ممیزی ۲۵ نوامبر)
"""
lines[e0:ePersist + 1] = regionE_new.split('\n')

io.open(P, 'w', encoding='utf-8').write('\n'.join(lines))
print('OK — bot.ts rewritten:', P)
