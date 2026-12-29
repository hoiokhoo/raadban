# ممیزی خروجی‌های بله — send-audit (۲۶ دسامبر ۲۰۲۶)

خواستهٔ کاربر: «فردا تمامی خروجی های ارسللی ربات به بله رو خودت هم بگیر و ایرادات از
قبیل تکراری، ترجمه نامفهوم، خبر اشتباه و ... رو بررسی کن اگر ایرادی بود برطرفشون کن».

## مسئله
- لاگ Actions فقط «خلاصهٔ» چرخه دارد؛ متن پیام‌ها نه.
- state.json فقط متن‌های ۱۶۰نویسه‌ایِ بخشی (sentMsgTexts) را نگه می‌دارد — کپشن عکس‌ها،
  گیف هواشناسی، بازار و جمع‌بندی شبانه اصلاً ثبت نمی‌شوند.

## راه‌حل — `bot/send-audit.jsonl` روی شاخهٔ `bot-state`
هر فراخوانی `send*` در `baleApi` (تنها قیف همهٔ ارسال‌ها) ثبت می‌شود:
`{t, m, c, ok, x≤480نویسه, e≤120}` — پنجرهٔ ۳۰ ساعته، سقف ۲۶۰۰ خط، نوشتن اتمیک،
بهترین‌تلاش (شکست هرگز جریان ارسال/چرخه را نمی‌شکند؛ تست `tests/dec26-send-audit.test.ts`).

- (۲۹ دسامبر) آپلودهای multipart (نردبان عکس و `sendBalePhotoBytes` — کارت‌ها) هم با همان
  شکل در ممیزی ثبت می‌شوند — مسیر بایت‌دار پیش‌تر کور بود (فقط JSON ثبت می‌شد)؛ جزئیات:
  `docs/dec29-photo-ladder.md`.

- `bot/bot.ts`: wrapper `baleApi` → `recordSendAudit` + `drainSendAudit`/`pruneSendAuditLines`/
  `sendAuditPathFor`/`appendSendAuditFile`؛ flush در `saveState`.
- `.github/workflows/bale-bot.yml`: بارگذاری `bot/send-audit.jsonl` از bot-state در آغاز چرخه
  + blob دوم در push plumbing («state و ممیزی تغییری نکرد» = بدون push).

## ممیزی پایلوت ۲۶ دسامبر (state fallback، ۶۰۵ رکورد شب قبل)
- ۷ جفت شبه‌تکرار واقعی (ترامپ/انفلوانزا/کرانه باختری/…) — لایه‌های ضدتکرارِ خودِ بات روی
  متنِ کاملِ این جفت‌ها می‌گیردشان (پروب `scripts/bale-audit/probe-dup-layers.ts`:
  J=0٫71-1٫0)؛ گریز از مسیرِ صف/کارت (متن خام هیچ‌وقت به حافظهٔ ضدتکرار نمی‌رسد) —
  تشخیص دقیق مسیر = فردا با رکورد کاملِ send-audit (m/send/text) → تعمیر هدفمند.
- ۳ متن با نویسهٔ چینی («…به دلیل暴雪 لغو شد») — ریشه: گزرانِ خروجیِ ترجمه از گارد
  «سهم خط other» (۲ نویسه < ۱۰٪) → **اصلاح شد**: `hasCjkChars` (صفررواداری CJK در
  خروجی) در `summarizeBatchFa` + `fluentFaText`.
- ۱۰ متن latin-heavy — بخشی عمدی (نام منبع لاتین)؛ نمونه‌های آمیختهٔ واقعی برای بازبینی فردا.

## ابزار ممیزی — `scripts/bale-audit/`
- `fetch-outputs.py [--hours 24]` — send-audit.jsonl از bot-state + پشتیبان state +
  سلامت اجراها → `data/outputs.jsonl` + `data/runs.json` + `data/meta.json`
- `analyze.py` — تکراری (عین + شبه‌تکرار شینگل ۳گرمی ژاکارد ≥۰٫۶۲، فقط هم‌مقصدِ >۵دقیقه)،
  کیفیت متن (mojibake/ذات‌HTML/undefined/𝕏/CJK/latin-heavy)، بریدگی (فقط رکوردهای کامل)،
  شکست تحویل، کاندید بازبینی معنایی → `report.md` + `issues.jsonl`
- اجرای فردا (۲۳:۰۰ تهران): fetch → analyze → خواندن گزارش → تعمیر ریشه‌ای در بات → گزارش کاربر.
