#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dec 5 audit — part 3: geo window (slot-based), force keys, queue caps, geo marking, market/assets fixes."""
import sys

# ── geo.ts: geoWindowSinceMs pure function ──
GP = '/home/z/my-project/bot/geo.ts'
g = open(GP, encoding='utf-8').read()
if 'geoWindowSinceMs' not in g:
    anchor = "export const GEO_WINDOW_HOURS = 8;"
    assert anchor in g, 'geo anchor missing'
    new_fn = anchor + """

/** مبدأ پنجرهٔ تحلیل اسلات‌پایه — ممیزی ۵ دسامبر: ثابتِ «۸٫۵ ساعت پیش» با شکافِ ۱۲ساعتهٔ
 *  شبانهٔ اسلات‌ها (۲۱→۹) نمی‌خواند: پیام‌های ۲۱:۰۰ تا ۰۰:۳۰ هیچ اسلاتی نمی‌گرفتند (دقیقاً
 *  پنجرهٔ اخبار جنگ!) و برای همیشه گم می‌شدند. حالا مبدأ = «اسلاتِ پیشین» (نزدیک‌ترین ساعتِ
 *  اسلاتِ گذشته — با احتساب دیروز) منهای حاشیه؛ سقف ۱۳ ساعت در برابر پیکربندی‌های خلوت.
 *  tzOffsetMin: تهران = +۲۱۰ ثابت (بدون ساعت تابستانی). خالص تست‌پذیر. */
export function geoWindowSinceMs(nowMs: number, slotsCsv: string, graceMin = 30, tzOffsetMin = 210, maxHours = 13): number {
  const hours = (slotsCsv || '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 23);
  if (hours.length === 0) return nowMs - (8 * 3600_000 + 30 * 60_000);
  const uniq = [...new Set(hours)].sort((a, b) => a - b);
  const local = new Date(nowMs + tzOffsetMin * 60_000);
  const localMin = local.getUTCHours() * 60 + local.getUTCMinutes();
  const y = local.getUTCFullYear();
  const mo = local.getUTCMonth();
  const d = local.getUTCDate();
  const prevHour = uniq.filter((h) => h * 60 <= localMin).pop();
  const prevSlotMs = prevHour !== undefined
    ? Date.UTC(y, mo, d, prevHour, 0, 0) - tzOffsetMin * 60_000
    : Date.UTC(y, mo, d - 1, uniq[uniq.length - 1]!, 0, 0) - tzOffsetMin * 60_000; // پیش از نخستین اسلات امروز = آخرین اسلات دیروز
  const floorMs = nowMs - maxHours * 3600_000; // سقف پنجره — پیکربندی خلوت نباید پنجرهٔ بی‌انتها بسازد
  return Math.max(prevSlotMs - graceMin * 60_000, floorMs);
}"""
    g = g.replace(anchor, new_fn, 1)
    open(GP, 'w', encoding='utf-8').write(g)
    print('geo.ts: geoWindowSinceMs added')
else:
    print('geo.ts: already present')

# ── bot.ts part 3 ──
P = '/home/z/my-project/bot/bot.ts'
src = open(P, encoding='utf-8').read()
fails = []

def rep(old, new, label, count=1):
    global src
    if old not in src:
        fails.append(label)
        return
    src = src.replace(old, new, count)

# import geoWindowSinceMs — find the geo import
import re
m = re.search(r"import \{([^}]*)\} from '\./geo';", src)
assert m, 'geo import not found'
if 'geoWindowSinceMs' not in m.group(1):
    src = src.replace(m.group(0), m.group(0).replace('{', '{\n  geoWindowSinceMs,', 1), 1)

# ── force geo key from Tehran time ──
rep("""  const forceGeo = process.argv.includes('--force-geo') || process.env.FORCE_GEO === '1';
  const dKey = forceGeo
    ? `force-${new Date().toISOString().slice(0, 16)}`
    : dueSlotKey(Date.now(), CFG.geoSlots, state.lastGeoKey);""",
    """  const forceGeo = process.argv.includes('--force-geo') || process.env.FORCE_GEO === '1';
  // ممیزی ۵ دسامبر — کلیدِ فورس از «زمان تهران» ساخته می‌شود نه UTC: برچسب بخشِ روز
  // (سحرگاهی/صبحگاهی/…) از همین کلید خوانده می‌شد و اجرای فورسِ ۰۹:۰۰ تهران = ۰۵:۳۰ UTC
  // «سحرگاهی» برچسب می‌گرفت و در تاریخچه هم زیر همان کلید می‌نشست.
  const pGeoForce = tehranParts(Date.now());
  const dKey = forceGeo
    ? `force-${pGeoForce.dateKey}T${pGeoForce.hhmm.slice(0, 5)}`
    : dueSlotKey(Date.now(), CFG.geoSlots, state.lastGeoKey);""", 'force geo key')

# ── force digest key from Tehran time ──
rep("""  const forceDigest = process.argv.includes('--force-digest') || process.env.FORCE_DIGEST === '1';
  const dKey = forceDigest
    ? `force-${new Date().toISOString().slice(0, 16)}`
    : dueSlotKey(Date.now(), CFG.digestSlots, state.lastDigestKey);""",
    """  const forceDigest = process.argv.includes('--force-digest') || process.env.FORCE_DIGEST === '1';
  const pDigForce = tehranParts(Date.now()); // ممیزی ۵ دسامبر — کلید فورس به وقت تهران (برچسب اسلات از کلید خوانده می‌شود)
  const dKey = forceDigest
    ? `force-${pDigForce.dateKey}T${pDigForce.hhmm.slice(0, 5)}`
    : dueSlotKey(Date.now(), CFG.digestSlots, state.lastDigestKey);""", 'force digest key')

# ── GEO window since — slot-based ──
rep("""  // پنجرهٔ ۸ساعته + حاشیهٔ ۳۰ دقیقه — ضدتکرار شناسه با state.geoSeenIds (هرس ۷ روزه در خود تابع)
  const since = Date.now() - (GEO_WINDOW_HOURS * 3600_000 + 30 * 60_000);
  const win = windowGeoPosts(posts, since, state.geoSeenIds || {});""",
    """  // پنجرهٔ اسلات‌پایه + حاشیهٔ ۳۰ دقیقه (ممیزی ۵ دسامبر) — ضدتکرار شناسه با state.geoSeenIds.
  // قبلاً «۸٫۵ ساعت پیش» ثابت بود و شکاف ۱۲ساعتهٔ شبانهٔ اسلات‌های ۹/۱۳/۲۱ سوراخِ ۲۱:۰۰-۰۰:۳۰
  // می‌ساخت (دقیقاً پنجرهٔ اخبار جنگ) — پیام‌های آن بازه هیچ اسلاتی نمی‌گرفتند و گم می‌شدند.
  const since = geoWindowSinceMs(Date.now(), CFG.geoSlots);
  const win = windowGeoPosts(posts, since, state.geoSeenIds || {});""", 'geo since')

rep("""  const poolSince = Date.now() - GEO_WINDOW_HOURS * 3600_000;""",
    """  const poolSince = geoWindowSinceMs(Date.now(), CFG.geoSlots, 0); // هم‌پنجرهٔ کانال‌ها — بی‌حاشیه (ممیزی ۵ دسامبر)""", 'pool since')

# ── GEO: capture queued ids (bundle block) for consumption marking ──
rep("""  if (CFG.channelMode === 'bundle') {
    const queue = Array.isArray(state.bundleQueue) ? state.bundleQueue : [];
    state.bundleQueue = queue;""",
    """  const geoConsumedQueueIds = new Set<string>(); // رویدادهای کانالیِ صف‌شده — مصرف‌شده (ممیزی ۵ دسامبر)
  if (CFG.channelMode === 'bundle') {
    const queue = Array.isArray(state.bundleQueue) ? state.bundleQueue : [];
    state.bundleQueue = queue;""", 'geo queue capture')

rep("""    if (geoDupSkipped > 0) console.log(`🛡 ضدتکرار صف ژئو: ${enToFaDigits(String(geoDupSkipped))} رویداد تکراریِ چرخهٔ قبل دوباره صف نشد`);""",
    """    for (const m of queuedList) for (const id of m.ids || []) geoConsumedQueueIds.add(id);
    if (geoDupSkipped > 0) console.log(`🛡 ضدتکرار صف ژئو: ${enToFaDigits(String(geoDupSkipped))} رویداد تکراریِ چرخهٔ قبل دوباره صف نشد`);""", 'geo queue ids')

# ── GEO: mark only consumed posts ──
rep("""  summary.geoSent = true;
  summary.geoItems = combined.length;
  state.lastGeoKey = dKey;
  state.geoSeenIds = win.seen; // فقط پس از ارسال موفق — شکست → بازهٔ بعد همان پیام‌ها را می‌بیند""",
    """  summary.geoSent = true;
  summary.geoItems = combined.length;
  state.lastGeoKey = dKey;
  // ── علامتِ «فقط مصرف‌شده‌ها» (ممیزی ۵ دسامبر): پیکره ۴۸ رویداد اول + صف‌شده‌ها (≤۱۶) را
  //    می‌خواند؛ رویدادهای کانالیِ بیرون از هر دو قبلاً هم «دیده‌شده» علامت می‌خوردند و برای
  //    همیشه گم می‌شدند (وعدهٔ «مازاد فقط در همین تحلیل» نقض می‌شد). حالا فقط مصرف‌شده‌ها
  //    علامت می‌خورند؛ بقیه اسلات بعد دوباره دیده می‌شوند (پنجرهٔ اسلات‌پایه پوششان می‌دهد). ──
  const geoConsumedIds = new Set<string>(geoConsumedQueueIds);
  for (const m of combined.slice(0, 48)) for (const id of m.ids || []) geoConsumedIds.add(id);
  const geoUnseenKeep = new Set<string>();
  for (const m of merged) {
    if (!(m.ids || []).some((id) => geoConsumedIds.has(id))) for (const id of m.ids || []) geoUnseenKeep.add(id);
  }
  const geoSeenAfter: Record<string, number> = {};
  for (const [k, v] of Object.entries(win.seen)) if (!geoUnseenKeep.has(k)) geoSeenAfter[k] = v;
  if (geoUnseenKeep.size > 0) {
    console.log(`📌 تحلیل جامع: ${enToFaDigits(String(geoUnseenKeep.size))} رویداد کانالی بیرون از سقف پیکره/صف — بی‌علامت ماندند و اسلات بعد دوباره دیده می‌شوند (هیچ رویدادی گم نمی‌شود)`);
  }
  state.geoSeenIds = geoSeenAfter; // فقط پس از ارسال موفق — شکست → بازهٔ بعد همان پیام‌ها را می‌بیند""", 'geo marking')

# ── queue caps 600→900 + loud log (two sites) ──
rep("""      if (queue.length > 600) {
        const dropped = queue.splice(0, queue.length - 600);
        console.warn(`⚠️ سرریز صف بستهٔ خبری — ${dropped.length} مورد قدیمی‌تر حذف شد`);
      }""",
    """      if (queue.length > 900) {
        // ممیزی ۵ دسامبر — ۶۰۰→۹۰۰ + خطای بلند: این splice تنها نقطهٔ «حذف واقعی» خبر در
        // کل خط لوله است (ایدی‌های منبع از قبل مصرف شده — بازگشت‌ناپذیر)؛ باید دیده شود نه گذر ساده.
        const dropped = queue.splice(0, queue.length - 900);
        console.error(`❌ سرریز صف بستهٔ خبری — ${dropped.length} مورد قدیمی‌تر حذف شد (تنها نقطهٔ حذف قطعی؛ رسیدگی شود: گیت اهمیت/سقف روزانه را بازبینی کن)`);
      }""", 'queue cap A')

rep("""    if (queue.length > 600) {
      const dropped = queue.splice(0, queue.length - 600);
      console.warn(`⚠️ سرریز صف بستهٔ خبری — ${dropped.length} مورد قدیمی‌تر حذف شد`);
    }""",
    """    if (queue.length > 900) {
      const dropped = queue.splice(0, queue.length - 900);
      console.error(`❌ سرریز صف بستهٔ خبری (ژئو) — ${dropped.length} مورد قدیمی‌تر حذف شد (تنها نقطهٔ حذف قطعی؛ رسیدگی شود)`);
    }""", 'queue cap B')

# ── market slot label from slot key ──
rep("""      const mktHour = pMkt.hhmm.slice(0, 2);""",
    """      const mktHour = (pKey.split('T')[1] || pMkt.hhmm).slice(0, 2); // ممیزی ۵ دسامبر — ساعتِ «اسلات» نه ساعتِ اجرای چرخه (اجرای ۱۷:۴۰ِ اسلاتِ عقب‌افتاده برچسب ۱۵ می‌ماند)""", 'mkt label')

open(P, 'w', encoding='utf-8').write(src)
if fails:
    print('FAILED:', fails); sys.exit(1)

# ── market.ts: usd source keys + bama deadline ──
MP = '/home/z/my-project/bot/market.ts'
m = open(MP, encoding='utf-8').read()
mfails = []

def mrep(old, new, label, count=1):
    global m
    if old not in m:
        mfails.append(label)
        return
    m = m.replace(old, new, count)

mrep("""        key: 'usd', title: 'دلار (تتر نوبیتکس)', value: st.usdToman, unit: 'toman',""",
     """        key: 'usd|نوبیتکس', title: 'دلار (تتر نوبیتکس)', value: st.usdToman, unit: 'toman',""", 'usd nobitex key')

mrep("""    if (!quotes.some((q) => q.key === 'usd') && usdTgju) {""",
     """    if (!quotes.some((q) => q.key.startsWith('usd')) && usdTgju) { // ممیزی ۵ دسامبر — کلید منبع‌دار: پشتیبانِ tgju دیگر زیر کلید نوبیتکس نمی‌نشیند""", 'usd fallback guard')

mrep("""  if (q.key === 'usd') return 'مرکز مبادله';""",
     """  if (q.key.startsWith('usd')) return 'مرکز مبادله';""", 'usd srcLabelFor')

mrep("""  const bamaResults: BamaCarResult[] = [];
  let bamaOkCount = 0;
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  for (const m of CAR_BAMA_MODELS) {""",
     """  const bamaResults: BamaCarResult[] = [];
  let bamaOkCount = 0;
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  // ممیزی ۵ دسامبر — سقف دیواریِ ۵ دقیقه: ۳۸ مدل × دو تلاشِ ۱۲ثانیه‌ای در بدترین حالت ~۱۷ دقیقه
  // می‌شد و اسلات ۱۵:۰۰ (بودجهٔ چرخه ۲۵ دقیقه) را قفل می‌کرد؛ مکث/تلاش مجدد عادی ~۶۰ ثانیه است.
  const bamaDeadline = Date.now() + 5 * 60_000;
  for (const m of CAR_BAMA_MODELS) {
    if (Date.now() > bamaDeadline) {
      failures.push(`باما: مهلت ۵دقیقه‌ای واکشی تمام شد — ${bamaResults.length} مدل گرفته شد؛ مابقی مدل‌بار دیگر (پشتیبان کانال)`);
      break;
    }""", 'bama deadline')

open(MP, 'w', encoding='utf-8').write(m)
if mfails:
    print('market FAILED:', mfails); sys.exit(1)

# ── assets-card.ts: inflation rows — suppress misleading pct ──
AP = '/home/z/my-project/bot/assets-card.ts'
a = open(AP, encoding='utf-8').read()
old_y = """      value: `${faGroup(y.pct, 1)}٪`,
      pct: y.prevPct !== undefined && Number.isFinite(y.prevPct) ? Math.round((y.pct - y.prevPct) * 10) / 10 : null,"""
new_y = """      value: `${faGroup(y.pct, 1)}٪`,
      // ممیزی ۵ دسامبر — pct برای تورم نقطه‌به‌نقطه خاموش: این ستون «تغییر نسبت به دیروز ساعت ۱۵»
      // است و تورم ماهانه/سالانه صرفاً «درصدِ خود شاخص» است نه قیمتِ دیروز — عددِ نقطهٔ درصدی
      // زیر برچسب ۲۴ساعته گمراه‌کننده بود.
      pct: null,"""
if old_y in a:
    a = a.replace(old_y, new_y, 1)
else:
    print('assets yoy pct: anchor missing'); sys.exit(1)
old_m = """      value: `${faGroup(m.pct, 1)}٪`,"""
if old_m in a:
    # find the mom row's pct line right after
    idx = a.index(old_m)
    after = a[idx:idx + 400]
    if 'pct:' in after:
        pass  # handled by generic replace below if pattern matches
# mom row
import re
mom_pat = re.compile(r"(value: `\$\{faGroup\(m\.pct, 1\)\}٪`,\n      pct: )[^\n]+")
a2 = mom_pat.sub(r"\1null,", a, count=1)
if a2 == a:
    print('assets mom pct: not changed'); sys.exit(1)
a = a2
open(AP, 'w', encoding='utf-8').write(a)
print('OK: part 3 applied (geo.ts + bot.ts + market.ts + assets-card.ts)')
