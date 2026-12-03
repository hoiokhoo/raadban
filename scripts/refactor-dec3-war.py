#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
بازسازی «خبر خاص» → «اخبار جنگ» — خواستهٔ کاربر ۳ دسامبر ۲۰۲۶:
«عنوان خبر خاص رو عوض کن بزار اخبار جنگ - لازم نیست هیچ خبری رو صف کنی - کلا این بخش اخبار
فقط مختص 11 شب الی 5 صبح هستن - اگر در اون ساعات اخباری از زد و خورد موشکی و پدافندی بین
ایران اسرایی و آمریکا بود میخوام ظرف حداکثر 10 دقیقه بدون آلارم متحرک و به شکل آلارم قرمر
ثابت با پس زمینه قرمز کمرنگ نمایش داده بشه»

ویرایش‌ها (خطرناک‌ترین اول — از پایین فایل به بالا تا شماره خطوط معتبر بمانند):
  bot/breaking.ts  — حذف گیف نارنجی متحرک؛ آلارم قرمز «ثابت» جنگ (makeWarAlarmSvg/renderWarAlarmPng)
  bot/news-card.ts — حذف کارت نارنجی/گیف؛ کارت «اخبار جنگ» قرمز ثابت (makeWarBatchSvg/renderWarBatchCardPng)
  bot/bot.ts       — پنجرهٔ ۲۳→۵؛ حذف کامل صف شب؛ تغییر نام‌ها؛ تحلیلگر «واقعی و مهم»؛ مسیر روز→عادی
  .github/workflows/bale-bot.yml — WAR_NIGHT_START/END_HOUR = ۲۳/۵
  tests/dec1-quiet-special.test.ts — کارت/آلارم/ساختاری تازه (نام‌ها: isWarNewsText و ...)
"""
import sys
from pathlib import Path

ROOT = Path('/home/z/my-project')
BOT = ROOT / 'bot' / 'bot.ts'
BREAKING = ROOT / 'bot' / 'breaking.ts'
NEWS = ROOT / 'bot' / 'news-card.ts'
YML = ROOT / '.github' / 'workflows' / 'bale-bot.yml'
DEC1 = ROOT / 'tests' / 'dec1-quiet-special.test.ts'

fail = []


def replace_lines(path: Path, edits: list) -> None:
    """edits: لیست (start, end, anchor, new_text) — 1-ایندکس، شامل هر دو سر.
    از پایین به بالا اعمال می‌شود؛ anchor باید پیشوندِ خطِ آغاز باشد (سپر صحت)."""
    lines = path.read_text(encoding='utf-8').split('\n')
    # اعمال از پایین به بالا
    for start, end, anchor, new in sorted(edits, key=lambda e: -e[0]):
        first = lines[start - 1].strip()
        if anchor not in first:
            fail.append(f'{path.name}:{start} anchor NOT FOUND: {anchor[:60]!r} → got {first[:60]!r}')
            continue
        lines[start - 1:end] = new.split('\n')
    path.write_text('\n'.join(lines), encoding='utf-8')


# ═══════════════════════════════ bot/breaking.ts ═══════════════════════════════

WAR_ALARM_SECTION = '''// ---------- آلارم قرمز «ثابت» اخبار جنگ — بدون هیچ حرکتی (خواستهٔ کاربر ۳ دسامبر ۲۰۲۶) ----------
// «ظرف حداکثر 10 دقیقه بدون آلارم متحرک و به شکل آلارم قرمر ثابت با پس زمینه قرمز کمرنگ
//  نمایش داده بشه» — چراغ هشدار پلیسی اما «ایستا»: گنبد قرمز + قاعده + دو حلقهٔ هشدار
//  ثابت دور گنبد — بدون پرتو چرخان، بدون تپش، بدون فریم‌بندی؛ یک SVG → یک PNG.
//  (گیف نارنجی گردان «خاص» حذف شد — کارت اصلی جنگ در bot/news-card.ts است؛ این آلارمِ
//  مستقل پلهٔ پشتیبان همان نردبان است: کارت نشد → آلارم ثابت + کپشن کامل → متن کامل.)

export const WAR_ALARM_SIZE = 800; // هم‌قد چراغ گردان قبلی — کیفیت زوم (خواستهٔ ۲۴ نوامبر)

/** SVG آلارم قرمز «ثابت» جنگ — خالص و تست‌پذیر؛ بدون هیچ مؤلفهٔ متحرک (پرتو/تپش/حلقهٔ رونده). */
export function makeWarAlarmSvg(size: number = WAR_ALARM_SIZE): string {
  const cx = size / 2;
  const cy = size / 2 + size * 0.02;
  const domeR = size * 0.19;
  const baseY = cy + domeR * 1.02;
  const textY = cy + domeR + size * 0.16;
  const textFs = Math.round(size * 0.17);
  const pillW = textFs * 2.6;
  const pillH = textFs * 1.5;
  const pillY = textY - textFs * 1.02;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <radialGradient id="wbg" cx="0.5" cy="0.45" r="0.9">
      <stop offset="0" stop-color="#fff4f3"/><stop offset="1" stop-color="#ffdfda"/>
    </radialGradient>
    <radialGradient id="wdome" cx="0.5" cy="0.35" r="0.9">
      <stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#ff3b30"/><stop offset="1" stop-color="#a01015"/>
    </radialGradient>
    <filter id="wsoft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#wbg)"/>
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.7).toFixed(1)}" fill="#ff3b30" opacity="0.08"/>
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.38).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="${(size * 0.016).toFixed(1)}" opacity="0.35"/>
  <circle cx="${cx}" cy="${cy}" r="${(domeR * 1.16).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="${(size * 0.012).toFixed(1)}" opacity="0.55"/>
  <ellipse cx="${cx}" cy="${(baseY + size * 0.045).toFixed(1)}" rx="${(domeR * 1.25).toFixed(1)}" ry="${(size * 0.028).toFixed(1)}" fill="#e8bdb6"/>
  <rect x="${(cx - domeR * 1.05).toFixed(1)}" y="${baseY.toFixed(1)}" width="${(domeR * 2.1).toFixed(1)}" height="${(size * 0.075).toFixed(1)}" rx="${(size * 0.022).toFixed(1)}" fill="#f6d7d2" stroke="#d8a49c" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${domeR.toFixed(1)}" fill="url(#wdome)"/>
  <ellipse cx="${(cx - domeR * 0.32).toFixed(1)}" cy="${(cy - domeR * 0.38).toFixed(1)}" rx="${(domeR * 0.26).toFixed(1)}" ry="${(domeR * 0.16).toFixed(1)}" fill="#ffe3e0" opacity="0.75"/>
  <g filter="url(#wsoft)"><rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="#ff8f86" opacity="0.6"/></g>
  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="#8f0f16" opacity="0.9"/>
  <rect x="${(cx - pillW / 2).toFixed(1)}" y="${pillY.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="${(pillH / 2).toFixed(1)}" fill="none" stroke="#ff6b6b" stroke-width="2" opacity="0.6"/>
  <text x="${cx}" y="${textY.toFixed(1)}" font-family="${FONT_FA}" font-size="${textFs}" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl('جنگ')}</text>
  <text x="${cx}" y="${textY.toFixed(1)}" font-family="${FONT_FA}" font-size="${textFs}" font-weight="700" fill="none" stroke="#ff3b30" stroke-width="1.2" text-anchor="middle" opacity="0.5">${rtl('جنگ')}</text>
</svg>`;
}

export interface WarAlarmPng {
  png: Buffer;
  width: number;
  height: number;
}

/** رندر PNG آلارم قرمز ثابت جنگ — یک SVG، یک رندر؛ شکست هر مرحله → null
 *  (فراخواننده به پیام متنی کامل می‌رود — اخبار جنگ هرگز گم نمی‌شود). */
export async function renderWarAlarmPng(): Promise<WarAlarmPng | null> {
  try {
    const sharp = (await import('sharp')).default;
    const png = await sharp(Buffer.from(makeWarAlarmSvg())).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 3000 || png.slice(1, 4).toString('latin1') !== 'PNG') return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}'''

BREAKING_GATE_COMMENT = '''// ---------- گیت کلیدواژهٔ نظامی «اخبار جنگ» (خواستهٔ ۱ دسامبر ۲۰۲۶؛ تغییر عنوان ۳ دسامبر) ----------
// «اخباری که شامل کلمات موشک، انفجار، انهدام ، هوافزا ،جنگ ،هرمز ،بمب ،mq9 , جنگنده، پهپاد
//  باشه … بازنشر بشن» — این گیت مستقل از گیت قرمز فوری است:
//  • قرمز (isBreakingTweetText): فقط توییت/تروث‌سوشال جنگ/ایران/جمهوری اسلامی — رفتار ۲۰ نوامبر;
//  • جنگی (isWarNewsText): کلیدواژه‌های نظامی/حمله در «هر» منبعی (کانال، سایت، توییت) —
//    «کلا این بخش اخبار فقط مختص 11 شب الی 5 صبح هستن» (۳ دسامبر)؛ گیت زمان در خط لوله است.'''

BREAKING_ISBN_DOC = ''' *  ۳ دسامبر ۲۰۲۶: عنوان «خبر خاص» به «اخبار جنگ» تغییر کرد (خواستهٔ کاربر)؛ گیت
 *  (isWarNewsText) همان است — کلیدواژه‌های نظامی با آلارم قرمز ثابت، پس از تحلیل
 *  «واقعی و مهم» فقط در پنجرهٔ شب ۲۳-۵. */'''

BREAKING_FUNC_DOC = '''/** متن خبر «جنگی» است؟ — کلیدواژه‌های نظامی/حمله (موشک/انفجار/انهدم/هوافزا/جنگ/هرمز/بمب/
 *  MQ-9/جنگنده/پهپاد + معادل عربی/انگلیسی/عبری) در «هر» منبعی: کانال، سایت، توییت.
 *  خالص و تست‌پذیر؛ سنجش روی متن خام پیش از ترجمه — بلافاصله. «خبر خاص» ۱ دسامبر از
 *  ۳ دسامبر ۲۰۲۶ «اخبار جنگ» است (تغییر عنوان کاربر) — همان گیت، نام تازه. */'''

# ═══════════════════════════════ bot/news-card.ts ═══════════════════════════════

WAR_CARD_SECTION = '''// ---------- بستهٔ «اخبار جنگ» — آلارم قرمز «ثابت» + زمینهٔ قرمز کم‌رنگ (خواستهٔ ۳ دسامبر ۲۰۲۶) ----------
// «عنوان خبر خاص رو عوض کن بزار اخبار جنگ … بدون آلارم متحرک و به شکل آلارم قرمر ثابت با
//  پس زمینه قرمز کمرنگ» — هم‌هندسهٔ کامل کارت بستهٔ فوری (breakingBatchCardHeight /
//  breakingBatchPngTooTall مشترک‌اند؛ فقط عنوان «اخبار جنگ» و آلارم قرمز «ایستا» فرق دارند —
//  بدون پرتو چرخان و بدون تپش). نسخهٔ GIF متحرک به‌کلی حذف شد — کارت جنگ فقط PNG ثابت است.

/** آلارم قرمز ثابت سربرگ — هم‌الگوی گنبد sirenSvg اما «ایستا»: گنبد قرمز + قاعده + دو
 *  حلقهٔ هشدار ثابت دور گنبد؛ بدون پرتو چرخان، بدون تپش (خواستهٔ ۳ دسامبر: «بدون آلارم متحرک»). */
function sirenRedStaticSvg(cx: number, cy: number): string {
  const r = 34;
  const domeCy = cy - 8;
  return `
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.55).toFixed(1)}" fill="#e5484d" opacity="0.10"/>
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.32).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="3" opacity="0.35"/>
  <circle cx="${cx}" cy="${domeCy}" r="${(r * 1.12).toFixed(1)}" fill="none" stroke="#e5484d" stroke-width="2.5" opacity="0.55"/>
  <ellipse cx="${cx}" cy="${cy + 16}" rx="${r * 1.25}" ry="7" fill="#ecc2bc"/>
  <rect x="${cx - r * 0.9}" y="${cy + 8}" width="${r * 1.8}" height="16" rx="6" fill="#f6d5cf" stroke="#c98d84" stroke-width="2"/>
  <radialGradient id="warDome" cx="0.5" cy="0.35" r="0.9">
    <stop offset="0" stop-color="#ff8a80"/><stop offset="0.45" stop-color="#e5484d"/><stop offset="1" stop-color="#8f1420"/>
  </radialGradient>
  <circle cx="${cx}" cy="${domeCy}" r="${r}" fill="url(#warDome)"/>
  <ellipse cx="${cx - 10}" cy="${domeCy - 10}" rx="9" ry="5" fill="#ffe3e0" opacity="0.75"/>`;
}

/** ساخت SVG کارت بستهٔ «اخبار جنگ» (قرمز ثابت) — خالص و تست‌پذیر؛ هم‌هندسهٔ
 *  makeBreakingBatchSvg. آلارم ایستاست — هیچ پارامتر فریم/حرکتی ندارد. */
export function makeWarBatchSvg(input: BreakingBatchInput): string {
  const clean = (input.items || [])
    .map((i) => ({
      source: (i.source || '').replace(/\\s+/g, ' ').trim() || 'منبع ناشناس',
      text: stripCardEmoji((i.text || '').replace(/\\s+/g, ' ').trim()),
      faName: (i.faName || '').replace(/\\s+/g, ' ').trim(),
    }))
    .filter((i) => i.text);
  if (clean.length === 0) return '';
  const H = breakingBatchCardHeight(input.items || []);
  const dateLine = input.date ? `${input.date.weekdayFa} ${input.date.shamsi} • ${input.date.miladi}` : '';
  const sirenCx = W - PAD - 50;
  const sirenCy = 82;

  const header = `
  <rect width="${W}" height="${BR_HEADER_H}" fill="url(#warHdr)"/>
  <text x="${W - PAD - 110}" y="76" font-size="46" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('اخبار جنگ')}</text>
  <text x="${W - PAD - 110}" y="124" font-size="24" fill="#ffd9d5" text-anchor="end">${rtl(dateLine || 'رصدبان — اخبار جنگ')}</text>
  ${sirenRedStaticSvg(sirenCx, sirenCy)}`;

  const textRight = W - PAD - 28;
  let y = BR_HEADER_H + 14;
  const boxes = clean.map((it) => {
    const hasName = Boolean(it.faName);
    const boxH = breakingBatchItemHeight(it);
    const nameY = y + BR_ITEM_PAD_TOP + BR_SOURCE_H + 34;
    const faLines = wrapFaFull(it.text, BR_CHARS_PER_LINE);
    const faSvg = faLines
      .map((ln, j) => `<text x="${textRight}" y="${nameY + (hasName ? 38 : 6) + (j + 1) * BR_LINE_H}" font-size="27" fill="#571416" text-anchor="end">${rtl(esc(ln))}</text>`)
      .join('\\n');
    const box = `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${boxH}" rx="14" fill="#fbdedb"/>
  <rect x="${PAD + 8}" y="${y + 10}" width="5" height="${boxH - 20}" rx="2.5" fill="#e5484d"/>
  <text x="${textRight}" y="${y + BR_ITEM_PAD_TOP + 40}" font-size="24" font-weight="700" fill="#a75d55" text-anchor="end">${rtl(esc(it.source))}</text>
  ${hasName ? `<text x="${textRight}" y="${nameY}" font-size="27" font-weight="700" fill="#8f1420" text-anchor="end">${rtl(esc(it.faName!))}</text>` : ''}
  ${faSvg}`;
    y += boxH + BR_ITEM_GAP;
    return box;
  }).join('\\n');

  const footerY = H - 34;
  const footer = `
  <text x="${W - PAD}" y="${footerY}" font-size="20" fill="#8a5148" text-anchor="end">${rtl(`رصدبان • ${faDigits(String(clean.length))} خبر جنگ در یک بسته`)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT_FA}">
  <defs>
    <linearGradient id="warHdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f1420"/><stop offset="1" stop-color="#c62b3a"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf1f0"/>
  ${header}
  ${boxes}
  ${footer}
</svg>`;
}

/** رندر کارت بستهٔ «اخبار جنگ» به PNG ثابت — هم‌نردبان فوری؛ بلندتر از سقف بله → null صادقانه
 *  (فراخواننده به آلارم ثابت مستقل + کپشن کامل و سپس متن کامل می‌رود — هیچ خبری گم نمی‌شود). */
export async function renderWarBatchCardPng(input: BreakingBatchInput): Promise<CardPng | null> {
  try {
    const svg = makeWarBatchSvg(input);
    if (!svg) return null;
    if (breakingBatchPngTooTall(input.items || [])) return null;
    const sharp = (await import('sharp')).default;
    const h = breakingBatchCardHeight(input.items || []);
    const png = await sharp(Buffer.from(svg), { density: renderDensityFor(W, h) }).png().toBuffer();
    const meta = await sharp(png).metadata();
    if (!meta.width || !meta.height || png.length < 5000) return null;
    return { png, width: meta.width, height: meta.height };
  } catch {
    return null;
  }
}'''

# ═══════════════════════════════ bot/bot.ts — بلوک‌های نو ═══════════════════════════════

CFG_BLOCK = '''  // ── اخبار جنگ (جایگزین «خبر خاص» — تغییر عنوان کاربر ۳ دسامبر ۲۰۲۶): «کلا این بخش اخبار
  //    فقط مختص 11 شب الی 5 صبح هستن» — بخش جنگ فقط در همین پنجره فعال است؛ بیرون پنجره
  //    خبرهای جنگی از مسیر عادی می‌روند و هیچ صفی برای شب نگه داشته نمی‌شود («لازم نیست
  //    هیچ خبری رو صف کنی»). ارسال در همان چرخهٔ کشف (ریتم ~۱۰ دقیقه‌ای زنجیره) → «ظرف
  //    حداکثر 10 دقیقه»؛ آلارم قرمز «ثابت» — بدون گیف متحرک. ──
  warNightStartHour: envHour('WAR_NIGHT_START_HOUR', 23),
  warNightEndHour: envHour('WAR_NIGHT_END_HOUR', 5),'''

QUIET_COMMENT = '''  //    ارائه بشه در ربات» — ۳ دسامبر ۲۰۲۶: «کلا این بخش اخبار فقط مختص 11 شب الی 5 صبح
  //    هستن» — اخبار جنگ (جایگزین «خبر خاص»): تحلیل اول + فقط پنجرهٔ شب (WAR_NIGHT_*
  //    ۲۳-۵) + بدون صف شب. پیام صبحگاهی ۰۵:۴۵ خبر نیست و می‌ماند؛ ترتیب: ۰۵:۳۰ خلاصهٔ
  //    سحرگاهی → ۰۵:۴۵ پیام صبحگاهی. ──'''

WAR_SECTION = '''// ---------- اخبار جنگ — تحلیل اول + فقط پنجرهٔ شب ۲۳ تا ۵ (خواستهٔ کاربر ۳ دسامبر ۲۰۲۶) ----------
// «کلا این بخش اخبار فقط مختص 11 شب الی 5 صبح هستن — اگر در اون ساعات اخباری از زد و خورد
// موشکی و پدافندی بین ایران اسرایی و آمریکا بود میخوام ظرف حداکثر 10 دقیقه بدون آلارم متحرک
// و به شکل آلارم قرمر ثابت با پس زمینه قرمز کمرنگ نمایش داده بشه — چون اون تایم اسکوته و
// نباید هیچ خبری بیاد باید این اخبار هم واقعی و مهم باشن» — کاندیدای کلیدواژه‌دار
// (موشک/انفجار/…) فقط در پنجرهٔ شب با هوش مصنوعی تحلیل می‌شود؛ حکمِ «جنگ واقعی و مهم» همان
// چرخه کارت قرمز ثابت می‌شود (ریتم چرخه ~۱۰ دقیقه — «ظرف حداکثر ۱۰ دقیقه»). بیرون پنجره
// (۵ تا ۲۳) کل بخش خاموش است و خبرها از مسیر عادی می‌روند؛ هیچ صفی برای شب وجود ندارد
// («لازم نیست هیچ خبری رو صف کنی»). حکمِ غیرجنگی/غیرمهم هم به مسیر عادی برمی‌گردد.

/** حکم تحلیل هوش مصنوعی برای یک کاندیدای اخبار جنگ — war یعنی رویداد «واقعی و مهم» از
 *  جنس زد و خورد موشکی/پدافندی (شلیک یا انهدام موشک/پهپاد، درگیری، حمله، اعلام رسمی
 *  نیروهای مسلح ایران/اسرائیل/آمریکا)؛ summaryFa = خلاصهٔ تحلیلی ۲ تا ۴ خطی برای روی کارت.
 *  حکم غایب = war محافظه‌کارانه (گیت کلیدواژه خودش سخت است — تحلیل صافیِ «واقعی و مهم»
 *  است، نه دیده‌بان گم‌کردنی). */
export interface WarVerdict { war: boolean; summaryFa?: string }

/** مدخل شماره‌دار پاسخ JSON تحلیل‌گر — هم‌الگوی BatchTranslationEntry */
export interface WarAnalysisEntry { n: number; war: boolean; summaryFa?: string }

/** اعتبارسنجی پاسخ JSON تحلیل‌گر اخبار جنگ — خالص و تست‌پذیر. آرایهٔ خام یا {items:[…]}؛
 *  مدخل نامعتبر حذف؛ خالی → null (فراخواننده به fallback «همه-war» برمی‌گردد). */
export function validateWarAnalysis(x: unknown): WarAnalysisEntry[] | null {
  let arr: unknown;
  if (Array.isArray(x)) arr = x;
  else if (typeof x === 'object' && x !== null) {
    const o = x as Record<string, unknown>;
    arr = Array.isArray(o.items) ? o.items : Array.isArray(o.t) ? o.t : null;
  }
  if (!Array.isArray(arr)) return null;
  const out: WarAnalysisEntry[] = [];
  for (const raw of arr) {
    if (typeof raw !== 'object' || raw === null) continue;
    const e = raw as Record<string, unknown>;
    const n = Number(e.n);
    const war = e.war === true || e.isWar === true || e.war === 'true' || e.isWar === 'true';
    const s = typeof e.summaryFa === 'string' ? e.summaryFa.trim() : typeof e.summary === 'string' ? e.summary.trim() : '';
    if (!Number.isInteger(n) || n < 1 || n > 200) continue;
    if (!war && !s) continue; // نه حکم نه خلاصه — بی‌اعتبار
    out.push({ n, war, ...(s ? { summaryFa: s.slice(0, 900) } : {}) });
  }
  return out.length ? out : null;
}

/** مسیریابی کاندیداهای اخبار جنگ پس از تحلیل — خالص و تست‌پذیر.
 *  • حکم war → همان چرخه کارت جنگ (war) — متن = خلاصهٔ تحلیلی در دسترس؛
 *  • حکم غیرجنگی (مثبت کاذب کلیدواژه) → مسیر عادی (regular) — خبر جنگ نیست.
 *  زمان‌بندی (پنجرهٔ ۲۳-۵) در خط لوله است، اینجا فقط داوری. حکم غایب = war محافظه‌کارانه
 *  (fallback شکست مدل). */
export function routeWarCandidates<T extends { text: string }>(
  cands: T[],
  verdicts: WarVerdict[],
): { war: T[]; regular: T[] } {
  const war: T[] = [];
  const regular: T[] = [];
  cands.forEach((c, i) => {
    const v = verdicts[i] ?? { war: true };
    if (!v.war) { regular.push(c); return; }
    war.push(v.summaryFa && v.summaryFa.length >= 30 ? { ...c, text: v.summaryFa.slice(0, 900) } : c);
  });
  return { war, regular };
}'''

WAR_SEND = '''// ---------- بستهٔ «اخبار جنگ» — آلارم قرمز «ثابت»، همهٔ موارد در «یک» پیام ----------
// خواستهٔ کاربر (۳ دسامبر ۲۰۲۶): «عنوان خبر خاص رو عوض کن بزار اخبار جنگ … ظرف حداکثر
// 10 دقیقه بدون آلارم متحرک و به شکل آلارم قرمر ثابت با پس زمینه قرمز کمرنگ نمایش داده
// بشه» — نردبان صادقانه: کارت ثابت «اخبار جنگ» (bot/news-card.ts) → آلارم قرمز ثابت
// مستقل (bot/breaking.ts) + کپشن کامل → متن کامل. گیف/حرکت به‌کلی حذف شد. فراخوانی این
// تابع فقط از داخل پنجرهٔ شب ۲۳-۵ است (گیت در خط لوله) — یعنی «همین حالا» ارسال می‌شود.

/** ارسال بستهٔ اخبار جنگ: همهٔ موارد در «یک» پیام با آلارم قرمز ثابت. */
async function sendWarBatchNow(items: BreakingBatchSendItem[]): Promise<boolean> {
  const clean = (items || [])
    .map((i) => ({
      source: (i.source || '').trim() || 'منبع رصدشده',
      faName: (i.faName || '').trim() || undefined,
      text: (i.text || '').trim(),
    }))
    .filter((i) => i.text);
  if (clean.length === 0) return false;
  const count = clean.length;
  const caption = `🔴 اخبار جنگ — ${enToFaDigits(String(count))} مورد در یک بسته`.slice(0, 200);
  const date = tripleDateOf(tehranParts(Date.now()).dateKey, 'Asia/Tehran', 'umalqura');
  // کارت ثابت قرمز — «بدون آلارم متحرک»: یک PNG، بدون هیچ فریم/چراغ گردان
  const card = await renderWarBatchCardPng({ items: clean, date }).catch(() => null);
  let anyOk = false;
  if (card) {
    anyOk = await sendBreakingMediaToAll(card.png, 'raadban-war-batch.png', caption);
    if (anyOk) console.log(`🔴 کارت اخبار جنگِ ${enToFaDigits(String(count))}تایی ارسال شد — آلارم قرمز ثابت، یک پیام`);
  }
  if (!anyOk) {
    // کارت نرسید → آلارم قرمز «ثابت» مستقل + کپشن «همهٔ موارد» (splitPhotoCaption بدون گم‌شدنی)
    const alarm = await renderWarAlarmPng().catch(() => null);
    if (alarm) {
      const fullCaption = [
        `🔴 اخبار جنگ — ${enToFaDigits(String(count))} مورد`,
        ...clean.map((i) => [`${i.source}${i.faName ? ` • ${i.faName}` : ''}:`, i.text!].join('\\n')),
      ].join('\\n\\n');
      const cap = splitPhotoCaption(fullCaption, 1024);
      for (const t of CFG.targets) {
        const s = await sendBalePhotoBytes(CFG.token, t, alarm.png, 'raadban-war-alarm.png', cap.caption);
        if (s.ok) { anyOk = true; if (cap.rest) await sendBaleMessage(CFG.token, t, cap.rest); }
        else console.error(`❌ ارسال آلارم اخبار جنگ به ${t}: ${s.error}`);
      }
    }
  }
  if (anyOk) return true;
  // هیچ تصویری نشد — همهٔ موارد در یک پیام متنی کامل (اخبار جنگ هرگز گم نمی‌شود)
  const body = [
    `<b>🔴 اخبار جنگ — ${enToFaDigits(String(count))} مورد</b>`,
    ...clean.map((i) => `▸ <b>${esc(i.source)}${i.faName ? ` • ${esc(i.faName)}` : ''}:</b>\\n${esc(i.text!)}`),
  ].join('\\n\\n');
  for (const t of CFG.targets) {
    const s = await sendBaleMessage(CFG.token, t, body);
    if (s.ok) anyOk = true;
    else console.error(`❌ ارسال بستهٔ اخبار جنگ متنی به ${t}: ${s.error}`);
  }
  return anyOk;
}'''

WAR_ANALYST = '''// ---------- تحلیل اول اخبار جنگ (خواستهٔ ۳ دسامبر: «باید این اخبار هم واقعی و مهم باشن») ----------

/** پرامپت «تحلیلگر اخبار جنگ» — داوری پیش از ارسال: هر مورد یا «زد و خورد موشکی/پدافندی
 *  واقعی و مهم» بین ایران/اسرائیل/آمریکا است (war=true) یا نیست؛ برای روی کارت خلاصهٔ تحلیلی
 *  ۲ تا ۴ خطی فارسی روان می‌نویسد. خروجی JSON سخت‌گیرانه. */
export const DEFAULT_WAR_ANALYST_PROMPT = `شما «تحلیلگر ارشد اخبار جنگ» هستید در تیم خبری رصدبان.
ورودی: فهرست شماره‌دار خبرهای کاندیدای «اخبار جنگ» (متن فارسی روان) که کلیدواژهٔ نظامی دارند (موشک، انفجار، انهدام، هوافضا، جنگ، هرمز، بمب، MQ-9، جنگنده، پهپاد و معادل‌ها).

برای «هر» مورد دقیقاً دو چیز داوری کنید:
۱) war — آیا این یک رویداد «واقعی و مهم» نظامی/امنیتی از جنس «زد و خورد موشکی و پدافندی» میان ایران، اسرائیل و آمریکا (نیروها، پایگاه‌ها، متحدان و منافعشان) است؟ شلیک یا پرتاب موشک، حملهٔ موشکی یا پهپادی، انهدام یا رهگیری با پدافند، انفجار یا سرنگونی واقعی، درگیری مسلحانه، اعلام رسمی نیروهای مسلح یا وزارت دفاع دربارهٔ عملیات، گزارش تأییدشدهٔ خبرگزاری‌های معتبر — همه war=true هستند. اما ورزش، سینما و بازی، تاریخ و سالگرد، آگهی و تبلیغ، حادثهٔ عادی بدون بُعد نظامی، تمرین و رزمایش معمولی، تحلیل و گمانه‌زنی بدون رویداد، اشارهٔ اتفاقی به این واژه‌ها war=false هستند.
۲) summaryFa — خلاصهٔ تحلیلی ۲ تا ۴ خطی فارسی روان و بی‌طرف: چه رخ داده، چه کسی، کجا، و یک جملهٔ جمع‌بندی. عدد و جزئیات مهم حفظ شود؛ بدون ایموجی و بدون علامت تزئینی.

فقط یک JSON معتبر پاسخ دهید و هیچ متن دیگری ننویسید:
{"items":[{"n":1,"war":true,"summaryFa":"…"},{"n":2,"war":false,"summaryFa":"…"}]}`;

/** تحلیل اول کاندیداهای اخبار جنگ با کل زنجیرهٔ مدل — خواستهٔ کاربر ۳ دسامبر («باید این
 *  اخبار هم واقعی و مهم باشن»). خروجی هم‌طول ورودی؛ شکست هر بچ → آن بچ روی پیش‌فرض war
 *  محافظه‌کارانه می‌ماند (گیت کلیدواژه خودش سخت است — خبری گم نمی‌شود). */
export async function analyzeWarCandidates(texts: string[]): Promise<WarVerdict[]> {
  if (!texts || texts.length === 0) return [];
  const out: WarVerdict[] = texts.map(() => ({ war: true })); // پیش‌فرض محافظه‌کارانه
  const BATCH = 8;
  for (let base = 0; base < texts.length; base += BATCH) {
    const batch = texts.slice(base, base + BATCH);
    const corpus = batch.map((t, j) => `[${j + 1}] ${(t || '').slice(0, 1200).replace(/\\n+/g, ' ')}`).join('\\n');
    if (!corpus.trim()) continue;
    const r = await chainCall(DEFAULT_WAR_ANALYST_PROMPT, corpus, { maxTokens: 3000 });
    if (!r.ok || !r.content) continue; // این بچ روی fallback می‌ماند
    const entries = extractJson(r.content, validateWarAnalysis);
    if (!entries) continue;
    for (const e of entries) {
      const idx = base + e.n - 1;
      if (idx < base || idx >= base + batch.length) continue; // شمارهٔ بیرون بچ
      out[idx] = { war: e.war, ...(e.summaryFa ? { summaryFa: e.summaryFa } : {}) };
    }
  }
  return out;
}'''

NEWS_PIPELINE = '''  // ── اخبار جنگ — تحلیل اول + فقط پنجرهٔ شب ۲۳ تا ۵ تهران (خواستهٔ کاربر ۳ دسامبر ۲۰۲۶):
  //    «کلا این بخش اخبار فقط مختص 11 شب الی 5 صبح هستن … ظرف حداکثر 10 دقیقه بدون آلارم
  //    متحرک … واقعی و مهم باشن» — بیرون پنجره کل بخش خاموش است و خبر جنگی از مسیر عادی
  //    می‌رود (هیچ صف جنگی وجود ندارد — «لازم نیست هیچ خبری رو صف کنی»). داخل پنجره:
  //    کاندیدای کلیدواژه‌دار (موشک/انفجار/…) پیش از ارسال با هوش مصنوعی تحلیل می‌شود؛ حکمِ
  //    «جنگ واقعی و مهم» همان چرخه کارت قرمز ثابت می‌شود (ریتم ~۱۰ دقیقه‌ای چرخه → ارسال
  //    حداکثر ۱۰ دقیقه پس از انتشار). حکمِ غیرجنگی/غیرمهم (مثبت کاذب کلیدواژه) به مسیر عادی
  //    برمی‌گردد. تکراری‌زدایی: ضدتکرارِ دروازه + پژواک هم‌چرخه‌ای خبرگزاری‌ها (۰٫۵۵) +
  //    علامت پس از ارسال موفق. ──
  const warSentGroups = new Set<ItemGroup>();
  const warNightNow = isQuietHour(tehranParts(Date.now()).minutes, CFG.warNightStartHour, CFG.warNightEndHour);
  const warCycleSets: Set<string>[] = [];
  const warNewsCands: Array<{ g: ItemGroup; source: string; text: string }> = [];
  if (!CFG.dryRun && !overBudget() && warNightNow && ordered.length > 0) {
    for (const g of ordered) {
      const raw = (g.primary.content || '').trim();
      let fa = (g.primary.translationFa || '').trim();
      if (!isWarNewsText(raw) && !(fa && isWarNewsText(fa))) continue;
      // فقط فارسی روان روی کارت — ترجمهٔ اختصاصی اگر دستهٔ ترجمهٔ همین چرخه نرسیده بود
      if (needsTranslation(fa || raw)) {
        const one = await translateOne(raw);
        if (one && !needsTranslation(one)) fa = one.trim();
      }
      if (!fa || needsTranslation(fa)) continue; // ترجمه ننشست → مسیر عادی صف (چرخهٔ بعد دوباره)
      if (warCycleSets.length > 0 && isSimilarToAny(fa, warCycleSets, 0.55)) {
        warSentGroups.add(g); // پژواک خبرگزاری‌ها — سرنوشتش با اصلِ همین چرخه
        continue;
      }
      warNewsCands.push({ g, source: aggregateSourceLabel(g.members.map((m) => m.sourceName)), text: fa.slice(0, 900) });
      warCycleSets.push(tokensOf(fa));
    }
    if (warNewsCands.length > 0) {
      // تحلیل اول — داوری هوش مصنوعی: «واقعی و مهم»؟ (خواستهٔ ۳ دسامبر)
      const verdicts = await analyzeWarCandidates(warNewsCands.map((c) => c.text));
      const route = routeWarCandidates(warNewsCands, verdicts);
      // غیرجنگی/غیرمهم (مثبت کاذب کلیدواژه) → مسیر عادی صف — کارت جنگ نمی‌شود
      if (route.regular.length > 0) {
        console.log(`↪️ ${enToFaDigits(String(route.regular.length))} کاندیدای اخبار جنگ پس از تحلیل «غیرجنگی/غیرمهم» تشخیص داده شد — به مسیر عادی صف رفت`);
      }
      let warBatchSent = false;
      if (route.war.length > 0) {
        const warOk = await sendWarBatchNow(route.war.map((c) => ({ source: c.source, text: c.text })));
        if (warOk) {
          warBatchSent = true;
          summary.warSent = (summary.warSent || 0) + route.war.length;
          for (const c of route.war) {
            warSentGroups.add(c.g);
            markMsg(c.text);
          }
          console.log(`🔴 بستهٔ اخبار جنگ ارسال شد — ${enToFaDigits(String(route.war.length))} مورد در «یک» پیام (آلارم قرمز ثابت، همان چرخه)`);
        } else {
          // شکست ارسال → آزاد به مسیر عادی همین چرخه (صف جنگی وجود ندارد؛ هیچ خبری گم نمی‌شود)
          console.warn('⚠️ ارسال بستهٔ اخبار جنگ ناموفق — موارد به مسیر عادی همین چرخه رفتند (چرخهٔ بعدِ پنجرهٔ شب دوباره جنگی می‌شود)');
        }
      }
      // علامت مصرف گروه‌های جنگی فقط پس از ارسال موفق — وگرنه آزاد (بستهٔ عادی می‌آیند)
      if (warBatchSent) {
        for (const g of warSentGroups) (bundleMode ? markConsume : mark)(g);
      } else {
        warSentGroups.clear();
      }
    }
  }'''

NO_RED_NEWS_COMMENT = '''  // ── خبر کانال/خبرگزاری هرگز «فوری قرمز» نمی‌شود — خواستهٔ کاربر ۲۰ نوامبر (ششم): «گفتم فقط
  //    توییتها یا تروث سوشال های حاوی کلمه جنگ یا ایرا یا جمهوری اسلامی به شکل خبر فوری
  //    ارسال بشن نه خبرهای کانالها یا خبرگزاریها» — مسیر فوریِ اخبار منابع (isBreakingNewsText)
  //    کلاً حذف شد؛ فوریِ قرمز فقط در خط لولهٔ توییت رخ می‌دهد (isBreakingTweetText).
  //    ۳ دسامبر ۲۰۲۶: «اخبار جنگ» (isWarNewsText — موشک/انفجار/…) از بالای همین بخش رفت؛
  //    بقیهٔ اخبار از همان صف بستهٔ خبری (راستی‌آزمایی + دسته‌بندی + اسلات زوج). ──'''

TWEET_CANDS_DECL = '''      // کاندیداهای اخبار جنگ توییت (کلیدواژهٔ نظامی) — فقط داخل پنجرهٔ شب ۲۳-۵ جمع
      // می‌شوند؛ بیرون پنجره مستقیم مسیر عادی (خواستهٔ ۳ دسامبر — صف جنگی وجود ندارد)
      const warCandTw: { idKey: string; c: TweetCandidate; fa: string; orig?: string }[] = [];'''

TWEET_STEPS = '''        // ── پله‌های فوری/جنگ (۳ دسامبر ۲۰۲۶) — جنگ فقط پنجرهٔ شب ۲۳-۵ ──
        //    • جنگی (کلیدواژهٔ موشک/انفجار/…) داخل پنجرهٔ ۲۳-۵ → کارت جنگ قرمز ثابت؛
        //      «بدون آلارم متحرک» — حتی اگر خط قرمز فوری هم دارد (خواستهٔ ۳ دسامبر).
        //    • قرمز فوری (جنگ/ایران/جمهوری اسلامی — ۲۰ نوامبر، «بلافاصله بدون وقفه»):
        //      بیرون ساعت سکوت همان لحظه کارت قرمز فوری می‌شود.
        //    • جنگیِ بیرون پنجره (۵ تا ۲۳) → مسیر عادی توییت — نه کارت جنگ، نه صف.
        //    • قرمزِ شبِ بی‌کلیدواژهٔ جنگی → صف سحرگاهی با نشان فوری (۰۵:۳۰ تحویل می‌گیرد). ──
        const isRed = isBreakingTweetText(fa) || (orig ? isBreakingTweetText(orig) : false);
        const isWarKw = isWarNewsText(fa) || (orig ? isWarNewsText(orig) : false);
        if (isRed || isWarKw) {
          const idKey = `tw-${c.dedupHandle.toLowerCase()}-${c.tweet.id}`;
          if (brCycleSets.length > 0 && isSimilarToAny(fa, brCycleSets, 0.55)) {
            console.log(`↩️ پژواک هم‌چرخه‌ای فوری (هم‌متنِ ارسال‌شدهٔ همین چرخه) — ارسال دوباره نشد: ${c.label}`);
            sentIds.push(idKey);
            markMsg(fa);
            continue; // پژواک — اصلش همین چرخه مخابره شد؛ صف هم نرود
          }
          if (isWarKw && warNightNow) {
            warCandTw.push({ idKey, c, fa, orig }); // کاندیدای جنگ — تحلیل اول، همان چرخه (۳ دسامبر)
            brCycleSets.push(tokensOf(fa));
            continue;
          }
          if (isRed && !quietNow) {
            brBatch.push({ idKey, c, fa, orig }); // کارت قرمز فوری — بستهٔ «یک» پیامی همین چرخه
            brCycleSets.push(tokensOf(fa));
            continue;
          }
          if (isRed) {
            // قرمزِ شبِ بی‌کلیدواژهٔ جنگی — ساعت سکوت: صف سحرگاهی با نشان فوری
            console.log(`🌙 ساعت سکوت — فوریِ ${c.label} به خلاصهٔ سحرگاهی ۰۵:۳۰ رفت`);
            await queueRegularTweet(c, fa, orig, true);
            continue;
          }
          // جنگیِ بیرون پنجرهٔ ۲۳-۵ → مسیر عادی (صف جنگی نیست — خواستهٔ ۳ دسامبر)
          await queueRegularTweet(c, fa, orig);
          continue;
        }'''

TWEET_WAR_BLOCK = '''      if (warCandTw.length > 0) {
        // تحلیل اول + همان چرخه (خواستهٔ ۳ دسامبر) — هم‌الگوی مسیر خبر کانال/سایت
        const verdicts = await analyzeWarCandidates(warCandTw.map((b) => b.fa));
        const route = routeWarCandidates(
          warCandTw.map((b) => ({ idKey: b.idKey, c: b.c, text: b.fa, orig: b.orig })),
          verdicts,
        );
        // غیرجنگی (مثبت کاذب کلیدواژه) → مسیر عادی توییت — خبر جنگ نیست
        for (const b of route.regular) {
          await queueRegularTweet(b.c, b.text, b.orig);
          await sleep(300);
        }
        if (route.war.length > 0) {
          const warOk = await sendWarBatchNow(route.war.map((b) => ({ source: b.c.label, faName: b.c.faName, text: b.text })));
          if (warOk) {
            summary.warSent = (summary.warSent || 0) + route.war.length;
            for (const b of route.war) {
              sentIds.push(b.idKey);
              sentTitleTexts.push(normalizeTitle(b.text).slice(0, 160));
              markMsg(b.text);
            }
            console.log(`🔴 بستهٔ اخبار جنگ (توییت‌ها) ارسال شد — ${enToFaDigits(String(route.war.length))} مورد در «یک» پیام (آلارم قرمز ثابت)`);
          } else {
            // شکست ارسال → مسیر عادی همین چرخه (صف جنگی نیست — هیچ خبری گم نمی‌شود)
            for (const b of route.war) await queueRegularTweet(b.c, b.text, b.orig);
            console.warn('⚠️ ارسال بستهٔ اخبار جنگ توییت‌ها ناموفق — موارد به مسیر عادی همین چرخه رفتند');
          }
        }
      }'''

SUMMARY_FIELD = '''  // ── اخبار جنگ (جایگزین «خبر خاص» — تغییر عنوان کاربر ۳ دسامبر ۲۰۲۶) + ساعت سکوت ──
  /** اخبار جنگ ارسال‌شده با آلارم قرمز ثابت در پنجرهٔ ۲۳-۵ (کانال/سایت/توییت) */
  warSent?: number;'''

QUIET_COMMENT_2 = '''  // ── ساعت سکوت (خواستهٔ کاربر ۱ دسامبر ۲۰۲۶): «از ساعت ۲۴ الی ۶ صبح بجز اخبار جنگ …
  //    هیچ خبری ارسال نشه» — همهٔ مسیرهای ارسال عادی (بستهٔ خبر/توییت، فوریِ قرمزِ بی‌کلیدواژهٔ
  //    جنگی، اطلاعیهٔ فروش) در این پنجره می‌خوابند و صف‌ها می‌انبارند؛ ۰۵:۳۰ «خلاصهٔ اخبار
  //    سحرگاهی» همه را در یک پیام تحویل می‌دهد. «اخبار جنگ» (isWarNewsText) پس از تحلیل
  //    هوش مصنوعی فقط در پنجرهٔ ۲۳-۵ کارت قرمز ثابت می‌شوند؛ بیرون پنجره مسیر عادی — صف جنگی نیست. جمع‌آوری/ترجمه/آرشیو ادامه دارد. ──'''

ANALYSIS_MODE_COMMENT = '''        // ساعت سکوت (۳ دسامبر): «بجز اخبار جنگ … هیچ خبری ارسال نشه» — فوریِ قرمزِ بی‌کلیدواژهٔ
        // جنگی نمی‌رود؛ به استخر تحلیل می‌رود و تحلیل ۰۶:۰۰ صبح تحویل می‌دهد (توییت جنگی‌دار همان
        // لحظه از خط لولهٔ اخبار جنگ رفته است — حالت تحلیل صرفاً تحویل استخر دارد)'''

FLUENT_LINE = '''      fluent = fluentGate.kept.map((x) => x.g).filter((g) => !warSentGroups.has(g)); // خبر جنگ همین چرخه کارت گرفت — دوباره صف نمی‌رود'''

FILTER_LINE = '''      if (warSentGroups.has(s.g)) continue; // خبر جنگ همین چرخه کارت جنگ گرفت — دوباره صف نمی‌رود'''

BOT_IMPORTS_1 = '''  renderWarBatchCardPng,'''

BOT_IMPORTS_2 = "import { isBreakingTweetText, isWarNewsText, renderBreakingGif, renderWarAlarmPng } from './breaking';"

# ─── bot.ts: ویرایش‌ها از پایین به بالا (شماره خطوط بر اساس فایل کنونی) ───
BOT_EDITS = [
    # R1: بلوک جنگ توییت (۵۴۶۸-۵۵۱۶)
    (5468, 5516, 'if (spCandTw.length > 0)', TWEET_WAR_BLOCK),
    # R2: پله‌های فوری/جنگ (۵۴۳۳-۵۴۶۴)
    (5433, 5464, 'پله‌های فوری/خاص', TWEET_STEPS),
    # R3: تعریف کاندیداهای جنگ توییت (۵۳۷۶-۵۳۷۸)
    (5376, 5378, 'کاندیداهای خبر خاص توییت', TWEET_CANDS_DECL),
    # R4: خط فیلتر fluent (۵۳۰۱)
    (5301, 5301, 'fluent = fluentGate.kept.map', FLUENT_LINE),
    # R5: خط فیلتر b (۵۲۴۷)
    (5247, 5247, 'if (spSentGroups.has(s.g))', FILTER_LINE),
    # R6: کامنت «خبر کانال هرگز فوری قرمز» (۵۲۳۵-۵۲۴۰)
    (5235, 5240, 'خبر کانال/خبرگزاری هرگز', NO_RED_NEWS_COMMENT),
    # R7: خط لولهٔ کامل خبر جنگ (۵۱۴۹-۵۲۳۳)
    (5149, 5233, 'خبر خاص — تحلیل اول + فقط تایم شب', NEWS_PIPELINE),
    # R8: کامنت حالت تحلیل (۴۸۸۶-۴۸۸۸)
    (4886, 4888, 'ساعت سکوت (۱ دسامبر)', ANALYSIS_MODE_COMMENT),
    # R9: کامنت ساعت سکوت (۴۷۵۲-۴۷۵۵)
    (4752, 4755, 'ساعت سکوت (خواستهٔ کاربر ۱ دسامبر', QUIET_COMMENT_2),
    # R10: فیلد خلاصه (۳۰۶۶-۳۰۶۸)
    (3066, 3068, 'خبر خاص + ساعت سکوت', SUMMARY_FIELD),
    # R11: تحلیلگر + حذف تخلیهٔ صف (۲۰۳۳-۲۰۹۶)
    (2033, 2096, 'تحلیل اول خبر خاص', WAR_ANALYST),
    # R12: ارسال بستهٔ جنگ (۱۹۷۱-۲۰۳۱)
    (1971, 2031, 'بستهٔ «خبر خاص»', WAR_SEND),
    # R13: حذف خط specialQueue در mergeSentState (۱۳۰۲)
    (1302, 1302, 'specialQueue: st.specialQueue,', ''),
    # R14: حذف خط specialQueue در loadState (۱۲۲۰)
    (1220, 1220, 'specialQueue: Array.isArray(raw.specialQueue)', ''),
    # R15: حذف فیلد specialQueue از BotState (۹۱۳-۹۱۶)
    (913, 916, 'صف خبر خاص جنگی/موشکیِ انباشتهٔ روز', ''),
    # R16: حذف اینترفیس SpecialQueueItem (۸۶۹-۸۸۰)
    (869, 880, 'قلم صف خبر خاص', ''),
    # R17: بخش جنگ — تحلیل/مسیریابی (۴۳۴-۵۰۸)
    (434, 508, 'خبر خاص — تحلیل اول + فقط تایم شب', WAR_SECTION),
    # R18: بلوک CFG پنجرهٔ شب (۳۳۸-۳۴۷)
    (338, 347, 'پنجرهٔ ارسال «خبر خاص»', CFG_BLOCK),
    # R19: کامنت ساعت سکوت در CFG (۳۳۱-۳۳۴)
    (331, 334, 'ارائه بشه در ربات»', QUIET_COMMENT),
    # R20: ایمپورت breaking (۱۵۳)
    (153, 153, "import { isBreakingTweetText, isSpecialNewsText", BOT_IMPORTS_2),
    # R21: ایمپورت کارت (۷۳-۷۴)
    (73, 74, 'renderSpecialBatchCardPng,', BOT_IMPORTS_1),
]

# ─── breaking.ts: ویرایش‌ها از پایین به بالا ───
BREAKING_EDITS = [
    # B1: گیف نارنجی → آلارم ثابت جنگ (۲۵۸ تا انتهای فایل)
    (258, 350, 'گیف چراغ گردان «خاص»', WAR_ALARM_SECTION),
    # B5: داک تابع isWarNewsText (۱۳۱-۱۳۳)
    (131, 133, '/** متن خبر «خاص» است؟', BREAKING_FUNC_DOC),
    # B2: کامنت گیت نظامی (۱۰۵-۱۱۳)
    (105, 113, 'خبر خاص فوری', BREAKING_GATE_COMMENT),
    # B3: داک isBreakingNewsText (۹۹-۱۰۰)
    (99, 100, '۱ دسامبر ۲۰۲۶: «فوری» کانال/سایت', BREAKING_ISBN_DOC),
]

# ─── news-card.ts: ویرایش از پایین ───
NEWS_EDITS = [
    (972, 1120, 'بستهٔ «خبر خاص»', WAR_CARD_SECTION),
]

# ─── workflow: کامنت پنجره + دو متغیر محیطی (۱۳۰-۱۴۰) ───
YML_BLOCK = '''          # ── ساعت سکوت + خلاصهٔ اخبار سحرگاهی (خواستهٔ ۱ دسامبر ۲۰۲۶): «از ساعت ۲۴ الی ۶
          #    بجز اخبار جنگ … هیچ خبری ارسال نشه بلکه کل اخبار مابین این ساعات جمع آوری ،خلاصه
          #    ،وتحلیل و ۵ و۳۰ هرصبح در قالب یک پیام با عنوان خلاصه اخبار سحرگاهی ارائه بشه» ──
          #    ۳ دسامبر ۲۰۲۶: «کلا این بخش اخبار فقط مختص 11 شب الی 5 صبح هستن … ظرف حداکثر
          #    10 دقیقه بدون آلارم متحرک و به شکل آلارم قرمر ثابت با پس زمینه قرمز کمرنگ» ──
          QUIET_START_HOUR: '0' # آغاز ساعت سکوت به وقت تهران (۲۴ = ۰)
          QUIET_END_HOUR: '6' # پایان ساعت سکوت — ۰۶:۰۰ اسلات‌های عادی برمی‌گردند
          WAR_NIGHT_START_HOUR: '23' # پنجرهٔ ارسال «اخبار جنگ» — آغاز ۲۳:۰۰ شبانگاهی تهران (جایگزین خبر خاص؛ تغییر عنوان کاربر ۳ دسامبر)
          WAR_NIGHT_END_HOUR: '5' # پایان پنجرهٔ اخبار جنگ — ۰۵:۰۰ بامداد؛ بیرون پنجره خبر جنگی فقط از مسیر عادی (صف جنگی وجود ندارد)'''

YML_EDITS = [
    (130, 140, 'ساعت سکوت + خلاصهٔ اخبار سحرگاهی (خواستهٔ ۱ دسامبر', YML_BLOCK),
]

# ═══════════════════════════════ tests/dec1 ═══════════════════════════════

DEC1_NEW_IMPORTS = '''import {
  isWarNewsText,
  makeWarAlarmSvg,
  renderWarAlarmPng,
} from '../bot/breaking';
import {
  breakingBatchCardHeight,
  makeWarBatchSvg,
  renderWarBatchCardPng,
} from '../bot/news-card';'''

DEC1_COVERAGE = ''' * پوشش: گیت کلیدواژهٔ جنگ (FA/AR/EN/HE + مثبت/منفی کاذب) + هندسهٔ ساعت سکوت/اسلات سحرگاهی
 * + پیکرهٔ سحرگاهی + کارت «اخبار جنگ» قرمز ثابت (SVG/PNG — بدون نسخهٔ متحرک) + آلارم قرمز
 * ثابت مستقل + یکپارچگی خط لوله. (۳ دسامبر: «عنوان خبر خاص رو عوض کن بزار اخبار جنگ»)'''

DEC1_WAR_CARD_DESCRIBE = '''describe('کارت اخبار جنگ — قرمز ثابت چندموردی (بدون آلارم متحرک)', () => {
  const ITEMS = [
    { source: 'خبرگزاری تسنیم', text: 'پدافند هوایی موشک دشمن را در آسمان استان هرمز منهدم کرد؛ بقایای آن در حاشیهٔ شهر یافت شد.' },
    { source: 'Al Arabiya', text: 'انفجار در شرق بغداد گزارش شده و منابع امنیتی از انهدام یک پهپاد مسلح خبر می‌دهند.' },
    { source: '𝕏 CENTCOM', faName: 'فرماندهی مرکزی آمریکا (سنتکام)', text: 'نیروهای ما در حال رصد جنگنده‌ها و حرکت در تنگه هرمز هستند.' },
  ];

  test('SVG — عنوان «اخبار جنگ»، سربرگ قرمز، زمینهٔ قرمز کم‌رنگ، متن کامل، پانوشت شمارش', () => {
    const svg = makeWarBatchSvg({ items: ITEMS, date: DATE });
    expect(svg).not.toBe('');
    expect(svg).toContain('اخبار جنگ'); // عنوان سربرگ — خواستهٔ ۳ دسامبر
    expect(svg).not.toContain('خبر خاص'); // عنوان قدیمی حذف شد
    expect(svg).toContain('#8f1420'); // گرادیان سربرگ قرمز تیره
    expect(svg).toContain('#fdf1f0'); // زمینهٔ قرمز کم‌رنگ — «پس زمینه قرمز کمرنگ»
    for (const it of ITEMS) {
      expect(svg).toContain(it.source);
      if (it.faName) expect(svg).toContain(it.faName!);
    }
    expect(svg).not.toContain('…'); // هیچ بریدگی
    expect(svg).toContain(`height="${breakingBatchCardHeight(ITEMS)}"`); // هم‌هندسهٔ کارت فوری
    expect(svg).toContain('۳ خبر جنگ در یک بسته'); // پانوشت
    expect(svg).not.toContain('فوری •'); // نشان «فوری •» فقط در پیکرهٔ سحرگاهی است، نه کارت
  });

  test('آلارم ثابت — بدون پرتو چرخان/تپش؛ دو حلقهٔ هشدار ایستا', () => {
    const svg = makeWarBatchSvg({ items: ITEMS, date: DATE });
    // حلقه‌های هشدار ثابت دور گنبد — امضای چراغ گردان «ایستا»
    expect(svg).toContain('stroke="#e5484d"');
    // هیچ پرتوی چرخان (امضای نسخهٔ متحرک) در کارت جنگ نیست
    expect(svg).not.toContain('opacity="0.32');
    expect(svg).not.toContain('beam');
  });

  test('لیست تهی → رشتهٔ خالی؛ مورد تهی نادیده', () => {
    expect(makeWarBatchSvg({ items: [] })).toBe('');
    expect(makeWarBatchSvg({ items: [{ source: 'x', text: ' ' }] })).toBe('');
  });

  test('بدون تاریخ — سربرگ جایگزین «رصدبان — اخبار جنگ»', () => {
    expect(makeWarBatchSvg({ items: [{ source: 'x', text: 'موشک' }] })).toContain('رصدبان — اخبار جنگ');
  });

  test('PNG واقعی — ابعاد درست × تراکم؛ بیش از سقف → null صادقانه', async () => {
    const card = await renderWarBatchCardPng({ items: ITEMS, date: DATE });
    expect(card).not.toBeNull();
    const scale = renderDensityFor(1080, breakingBatchCardHeight(ITEMS)) / 72;
    expect(card!.width).toBe(Math.round(1080 * scale));
    expect(card!.png.length).toBeGreaterThan(5000);
    expect(card!.png.slice(1, 4).toString('latin1')).toBe('PNG');
    const huge = Array.from({ length: 12 }, () => ({ source: '𝕏 x', text: Array.from({ length: 150 }, (_, i) => `واژه${i}`).join(' ') }));
    expect(breakingBatchCardHeight(huge)).toBeGreaterThan(8720);
    expect(await renderWarBatchCardPng({ items: huge })).toBeNull();
  }, 60_000);
});

describe('آلارم قرمز «ثابت» جنگ — مستقل (بدون گیف متحرک)', () => {
  test('SVG ایستا — عنوان «جنگ»، گنبد قرمز، زمینهٔ قرمز کم‌رنگ، بدون پرتو چرخان', () => {
    const svg = makeWarAlarmSvg();
    expect(svg).toContain('جنگ'); // عنوان قرص
    expect(svg).toContain('#ff3b30'); // گنبد قرمز
    expect(svg).toContain('#fff4f3'); // زمینهٔ قرمز کم‌رنگ روشن
    expect(svg).toContain('stroke="#e5484d"'); // حلقه‌های هشدار ثابت
    expect(svg).not.toContain('<animate'); // هیچ انیمیشنی
    expect(svg).not.toContain('beam'); // هیچ پرتو چرخانی (امضای چراغ گردان متحرک)
  });

  test('رندر واقعی — PNG تک‌ثابت معتبر (نه GIF چندفریمی)', async () => {
    const a = await renderWarAlarmPng();
    expect(a).not.toBeNull();
    expect(a!.png.slice(1, 4).toString('latin1')).toBe('PNG');
    expect(a!.width).toBe(800);
    expect(a!.height).toBe(800);
    expect(a!.png.length).toBeGreaterThan(3000);
  }, 60_000);

  test('نسخهٔ متحرک حذف شد — نه در کارت، نه در آلارم مستقل', () => {
    const nc = readFileSync(resolve(import.meta.dir, '../bot/news-card.ts'), 'utf8');
    const br = readFileSync(resolve(import.meta.dir, '../bot/breaking.ts'), 'utf8');
    expect(nc).not.toContain('renderSpecialBatchCardGif');
    expect(nc).not.toContain('makeSpecialBatchSvg');
    expect(br).not.toContain('makeSpecialGifFrameSvg');
    expect(br).not.toContain('renderSpecialGif');
  });
});'''

DEC1_STRUCTURAL = '''describe('یکپارچگی خط لوله (ساختاری)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
  const yml = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

  test('بستهٔ اخبار جنگ از هر دو خط خبر و توییت — بدون تخلیهٔ صف (صف جنگی حذف شد)', () => {
    const calls = src.match(/await sendWarBatchNow\\(/g) ?? [];
    expect(calls.length).toBe(2); // خبر شبانه + توییت شبانه — تخلیهٔ صف وجود ندارد
    expect(src).toContain('warNightNow && ordered.length > 0'); // گیت پنجره در خط خبر
  });

  test('پله‌های فوری/جنگ — جنگ داخل پنجره، قرمز بیرون سکوت، قرمزِ شب به سحرگاهی', () => {
    expect(src).toContain('if (isWarKw && warNightNow) {');
    expect(src).toContain('if (isRed && !quietNow) {');
    expect(src).toContain('await queueRegularTweet(c, fa, orig, true);');
  });

  test('صف جنگ به‌کلی حذف شد — «لازم نیست هیچ خبری رو صف کنی» (۳ دسامبر)', () => {
    expect(src).not.toContain('specialQueue');
    expect(src).not.toContain('trimSpecialQueue');
    expect(src).not.toContain('flushSpecialNightQueue');
  });

  test('ساعت سکوت — هر دو اسلات بسته (خبر/توییت) و اطلاعیهٔ فروش گیت سکوت دارند', () => {
    expect(src).toContain('Boolean(newsSlotKey) && !quietNow && queue.length > 0');
    expect(src).toContain('if (tweetSlotKey && !quietNow && tweetQueue.length > 0) {');
    expect(src).toContain('if (bundleMode && !quietNow) await runSaleAlerts(state, summary);');
  });

  test('خلاصهٔ سحرگاهی — فراخوانی در حالت بست، عنوان الزامی، پشتیبان متنی', () => {
    expect(src).toContain('await runDawnSummary({ state, summary, sentIds, sentTitles, sentTitleTexts, sentMsgTexts, dryRun: CFG.dryRun, persist: persistNow });');
    expect(src).toContain('خلاصه اخبار سحرگاهی'); // عنوان پیام — عین خواستهٔ کاربر
    expect(src).toContain('state.lastDawnKey = key;'); // ضدتکرار روزانه
    expect(src).toContain('state.bundleQueue = [];'); // تخلیهٔ صف‌های شب
  });

  test('کشیدن خبر جنگ از کانال/سایت پیش از صف + فیلتر دوباره‌صف‌شدن', () => {
    expect(src).toContain('if (!isWarNewsText(raw) && !(fa && isWarNewsText(fa))) continue;');
    expect(src).toContain('if (warSentGroups.has(s.g)) continue;');
    expect(src).toContain('.filter((g) => !warSentGroups.has(g))');
  });

  test('تصحیح ۲ دسامبر: نقشهٔ رادار هواشناسی (پیش‌بینی ۲۴ساعته) بازگشت؛ رادار خام RainViewer حذف شد', () => {
    expect(src).toContain("sendBaleGifBytes(CFG.token, t, fc.gif, 'raadban-iran-forecast.gif'");
    expect(src).toContain('await fetchForecastGif(');
    expect(src).not.toContain("'raadban-iran-radar.gif'");
    expect(src).not.toContain('fetchRadarGif(');
    expect(src).toContain('daily.lastForecastMapKey = fcRainKey;');
  });
  test('ورک‌فلو — ساعت سکوت و اسلات سحرگاهی پیکربندی شده‌اند', () => {
    expect(yml).toContain("QUIET_START_HOUR: '0'");
    expect(yml).toContain("QUIET_END_HOUR: '6'");
    expect(yml).toContain("DAWN_SUMMARY_HHMM: '05:30'");
  });
});'''

DEC1_EDITS = [
    # از پایین به بالا
    (244, 290, 'یکپارچگی خط لوله', DEC1_STRUCTURAL),
    (170, 242, 'کارت خبر خاص', DEC1_WAR_CARD_DESCRIBE),
    (18, 31, "import {", DEC1_NEW_IMPORTS),
    (12, 13, 'پوشش:', DEC1_COVERAGE),
]


def main() -> None:
    replace_lines(BOT, BOT_EDITS)
    replace_lines(BREAKING, BREAKING_EDITS)
    replace_lines(NEWS, NEWS_EDITS)
    replace_lines(YML, YML_EDITS)
    replace_lines(DEC1, DEC1_EDITS)

    # تغییرات سراسری رشته‌ای (پس از ویرایش خطی)
    bot_text = BOT.read_text(encoding='utf-8')
    bot_text = bot_text.replace('export function isSpecialNewsText', 'export function isWarNewsText')
    bot_text = bot_text.replace('خبرهای فوری/خاص/فروش خودرو', 'خبرهای فوری/جنگ/فروش خودرو')
    bot_text = bot_text.replace('specialSent', 'warSent')
    BOT.write_text(bot_text, encoding='utf-8')

    dec1_text = DEC1.read_text(encoding='utf-8')
    dec1_text = dec1_text.replace('isSpecialNewsText', 'isWarNewsText')
    DEC1.write_text(dec1_text, encoding='utf-8')

    # نام‌های قدیمی که نباید هیچ‌جا مانده باشند
    leftovers = []
    for path in (BOT, BREAKING, NEWS, YML, DEC1):
        text = path.read_text(encoding='utf-8')
        for token in (
            'isSpecialNewsText', 'specialQueue', 'trimSpecialQueue', 'flushSpecialNightQueue',
            'sendSpecialBatchNow', 'renderSpecialGif', 'renderSpecialBatchCard', 'makeSpecialBatchSvg',
            'makeSpecialGifFrameSvg', 'SpecialVerdict', 'SpecialAnalysisEntry', 'validateSpecialAnalysis',
            'analyzeSpecialCandidates', 'DEFAULT_SPECIAL_ANALYST_PROMPT', 'routeSpecialCandidates',
            'specialSent', 'SPECIAL_NIGHT', 'specialNightNow', 'spSentGroups', 'spNewsCands',
            'spCandTw', 'spCycleSets',
        ):
            if token in text:
                for i, line in enumerate(text.split('\n'), 1):
                    if token in line:
                        leftovers.append(f'{path.name}:{i}:{token}: {line.strip()[:100]}')
    if fail or leftovers:
        print('!! ERRORS:')
        for e in fail:
            print(' anchor:', e)
        for e in leftovers:
            print(' leftover:', e)
        sys.exit(1)
    print('OK — همهٔ ویرایش‌ها اعمال شدند و هیچ نام قدیمی نماند.')


if __name__ == '__main__':
    main()
