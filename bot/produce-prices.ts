/**
 * 🧺 سبد میوه/تره‌بار/گوشت روز — خواستهٔ کاربر ۱۵ دسامبر ۲۰۲۶:
 *  «میخوام لیست قیمت میوه های تره بار و گوشت و... از معتبرترین منابع جمع آوری و ارسال بشن
 *   در یه پیام».
 *
 * منابع (هر دو از رانر گیتهاب/آی‌پی خارجی در دسترس‌اند — آزمون زنده ۱۵ دسامبر):
 *  • میوه و تره‌بار: نرخنامهٔ رسمی «میادین میوه و تره‌بار شهرداری تهران» — بازنشر ساخت‌یافتهٔ
 *    ساروبان (sarvban.com/market/region/bar/shahr) با جدول «نام محصول | قیمت | تاریخ شمسی».
 *    قیمت ریالِ میدان است → تومان (÷۱۰). فقط ردیف‌های «تازه» (≤۲ روز) می‌آیند — ردیف کهنه
 *    هرگز نشان داده نمی‌شود (اصل صادقانه‌بودن).
 *  • گوشت قرمز/مرغ/تخم‌مرغ: اعلام‌های تازه (≤۷ روز) از کانال‌های تلگرام معتبرِ اقتصادی
 *    (پیش‌فرض: بورس‌نیوز) — الگوی «گوشت/مرغ/تخم‌مرغ … کیلویی N هزار تومان» از متن پیام
 *    استخراج می‌شود؛ چیزی که در پیام نیست ساخته نمی‌شود.
 *
 * یک پیام نهایی: بخش میوه/تره‌بار (نرخنامه رسمی) + بخش گوشت/مرغ (اعلام‌های معتبر) + پانوشت
 * منبع/تاریخ. هر بخشی که دادهٔ تازه ندارد حذف می‌شود؛ «هر دو» خالی → پیامی نیست.
 *
 * همهٔ پارسرها خالص و آزمون‌پذیرند؛ فقط fetchProducePrices شبکه می‌زند.
 */

import { fetchGeoChannelPosts, type GeoPost } from './geo';
import { faToEnDigits, faGroup } from './market';

// ---------- نرخنامهٔ میادین شهرداری تهران (ساروبان) ----------

export interface ProduceRow {
  /** نام محصول — «سیب قرمز لبنان» */
  name: string;
  /** قیمت مصرف‌کنندهٔ میدان — تومان (ریال ÷ ۱۰) */
  toman: number;
  /** تاریخ شمسی ردیف — «1405-09-23» */
  jDate: string;
}

/** پارس صفحهٔ نرخنامهٔ ساروبان — تابع خالص. جدول: نام | قیمت (ریال) | عملیات | تاریخ شمسی. */
export function parseSarvbanRows(html: string): ProduceRow[] {
  const out: ProduceRow[] = [];
  if (!html) return out;
  const rows = html.split(/<tr[^>]*>/).slice(1);
  for (const r of rows) {
    const cells: string[] = [];
    for (const cm of r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)) {
      cells.push((cm[1] || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim());
    }
    if (cells.length < 4) continue;
    const name = cells[0] || '';
    const priceTxt = cells[1] || '';
    const jDate = cells[3] || '';
    if (!name || name === 'نام محصول' || !/ریال/.test(priceTxt) || !/^\d{4}-\d{2}-\d{2}$/.test(faToEnDigits(jDate))) continue;
    // «۱٬۲۰۰٬۰۰۰ ریال» → 1200000 (واژهٔ «ریال» و جداکننده‌ها پاک؛ سپس نخستین رشتهٔ عددی)
    const rialDigits = faToEnDigits(priceTxt).replace(/[٬,\s]/g, '');
    const rial = Number(/(\d+)/.exec(rialDigits)?.[1]);
    if (!Number.isFinite(rial) || rial <= 0) continue;
    out.push({ name: name.slice(0, 60), toman: Math.round(rial / 10), jDate: faToEnDigits(jDate) });
  }
  return out;
}

/** تازگی ردیف شمسی — تاریخ امروز شمسی (از caller) و بیشینهٔ عمر روز. خالص. */
export function isFreshJalali(rowJDate: string, todayJ: { y: number; m: number; d: number }, maxAgeDays = 2): boolean {
  const [ys, ms, ds] = rowJDate.split('-').map(Number);
  if (!ys || !ms || !ds) return false;
  const age = (todayJ.y * 372 + todayJ.m * 31 + todayJ.d) - (ys * 372 + ms * 31 + ds);
  return age >= 0 && age <= maxAgeDays;
}

/** ترتیب اولویت سبد خانوار — پیش‌فرض خانواده‌ها؛ اول همین‌ها می‌آیند. */
export const HOUSEHOLD_PREFERRED = [
  'سیب', 'پرتقال', 'موز', 'خیار', 'گوجه', 'پیاز', 'سیب\u200cزمینی', 'هندوانه',
  'انار', 'خربزه', 'کاهو', 'بادمجان', 'فلفل', 'هویج', 'نارنگی', 'لیمو', 'گلابی', 'انگور', 'طالبی', 'کدو', 'کرفس', 'سیر', 'شلغم', 'کلم',
];

/** گزینش سبد خانوار از ردیف‌های تازه — اول واژه‌های آشنا (به ترتیب اولویت)، سپس بقیه تا سقف.
 *  خالص. */
export function pickHouseholdRows(rows: ProduceRow[], limit = 14): ProduceRow[] {
  const fresh = rows;
  const out: ProduceRow[] = [];
  const used = new Set<number>();
  for (const p of HOUSEHOLD_PREFERRED) {
    const i = fresh.findIndex((r, idx) => !used.has(idx) && r.name.includes(p));
    if (i >= 0) { out.push(fresh[i]!); used.add(i); }
    if (out.length >= limit) return out;
  }
  for (let i = 0; i < fresh.length && out.length < limit; i++) {
    if (!used.has(i)) out.push(fresh[i]!);
  }
  return out;
}

// ---------- استخراج اعلام‌های گوشت/مرغ/تخم‌مرغ از پیام‌های کانال ----------

export interface MeatStatement {
  /** برچسب محصول — «گوشت گوسفندی (راسته با استخوان)» */
  product: string;
  /** نرخ اعلامی — تومان (هر کیلوگرم مگر خلافش در متن) */
  toman: number;
  /** تاریخ پیام منبع — ISO */
  at: string;
  /** نام منبع — «بورس‌نیوز» */
  source: string;
}

/** برچسب محصولِ جمله — نزدیک‌ترین نام محصول با قلم (قطع) و مرغ/تخم‌مرغ. خالص.
 *  نکتهٔ زندهٔ ۱۵ دسامبر: بورس‌نیوز «راسته با استخوان تازه گوسفندی» می‌نویسد (بدون واژهٔ
 *  «گوشت») — گوسفندی/گوسالهٔ تنها هم گونهٔ گوشت قرمز حساب می‌شود. */
export function meatProductOf(sentence: string): string | null {
  if (/گوشت[\s\u200c]*گوسفند|(?:با[\s\u200c]?استخوان[\s\u200c]?(?:تازه)?[\s\u200c]*)?گوسفند/.test(sentence)) {
    const cut = /(راسته|ران|سردست|بره|قلم|مغز|شانه|فقره|دنبه|گوشت\s*بدون\s*استخوان|مغز[\w\u0600-\u06FF]*)/.exec(sentence)?.[1];
    return cut ? `گوشت گوسفندی (${cut})` : 'گوشت گوسفندی';
  }
  if (/گوشت[\s\u200c]*گوسال|گوسال[ه]?[\s\u200c]*(?:تازه|بسته|رسمی)/.test(sentence)) return 'گوشت گوساله';
  if (/گوشت[\s\u200c]*مرغ|مرغ[\s\u200c]*(?:تازه|کامل|منجمد|بسته|قطع)/.test(sentence)) {
    const kind = /(تازه|منجمد|کامل|قطعات?|بسته[\u200c]?بندی)/.exec(sentence)?.[1];
    return kind ? `مرغ (${kind})` : 'مرغ';
  }
  if (/تخم[\s\u200c]*مرغ|شانه[\s\u200c]*(?:تخم|مرغ)/.test(sentence)) return 'تخم‌مرغ';
  if (/ماهی|میگو|قیمت[\s\u200c]*ماهی/.test(sentence)) return 'ماهی/میگو';
  return null;
}

/** پارس یک عدد تومانی از جمله — الگوهای «۳۳۰ هزار تومان» / «۱۲۵ هزار و ۶۰۰ تومان» /
 *  «۷۶۰۰۰۰ تومان» / «۱٫۵ میلیون تومان». خالص؛ ناموفق = null. */
export function parseTomanOf(sentence: string): number | null {
  const t = faToEnDigits(sentence).replace(/[٬،,٫]/g, (m) => (m === '٫' ? '.' : ''));
  const m = /(\d+(?:\.\d+)?)\s*(هزار|میلیون)?\s*(?:و\s*(\d+(?:\.\d+)?)\s*(هزار)?)?\s*تومان/.exec(t);
  if (!m) return null;
  const base = Number(m[1]);
  const unit = m[2] === 'هزار' ? 1_000 : m[2] === 'میلیون' ? 1_000_000 : 1;
  let val = base * unit;
  if (m[3]) val += Number(m[3]) * (m[4] === 'هزار' ? 1_000 : 1);
  return Number.isFinite(val) && val >= 1_000 && val <= 500_000_000 ? Math.round(val) : null;
}

/** استخراج اعلام‌های گوشت/مرغ/تخم‌مرغ از پیام‌های کانال — فقط تازه (≤ maxAgeDays)؛
 *  جملهٔ بې‌محصول یا بی‌عدد نمی‌آید. خالص. */
export function extractMeatStatements(posts: Array<{ text: string; at: string | null; source: string }>, nowMs: number, maxAgeDays = 7): MeatStatement[] {
  const out: MeatStatement[] = [];
  const seen = new Set<string>();
  for (const p of posts || []) {
    const ts = p.at ? Date.parse(p.at) : NaN;
    if (!Number.isFinite(ts) || nowMs - ts > maxAgeDays * 86_400_000) continue;
    const sentences = (p.text || '').split(/[。\n•؛;]|(?<=تمام)\s{2,}/).flatMap((s) => s.split(/(?<=تومان)\s*[.؛]\s*/));
    for (const s of sentences) {
      if (!s || !s.includes('تومان')) continue;
      const product = meatProductOf(s);
      if (!product) continue;
      const toman = parseTomanOf(s);
      if (toman == null) continue;
      const key = `${product}|${toman}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ product, toman, at: p.at || '', source: p.source });
      if (out.length >= 8) return out;
    }
  }
  return out.sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || ''));
}

// ---------- پیام واحد سبد ----------

/** ساخت پیام واحد سبد — بخش خالی حذف؛ هر دو خالی → null (پیامی نیست). خالص. */
export function buildProduceMessage(
  rows: ProduceRow[],
  meats: MeatStatement[],
  dateInfo: { weekdayFa: string; shamsi: string; miladi: string; hhmm: string },
): string | null {
  if (rows.length === 0 && meats.length === 0) return null;
  const head = `🧺 <b>سبد مصرف روز بازار تهران — میوه، تره‌بار و گوشت</b>\n${dateInfo.weekdayFa} ${dateInfo.shamsi} • ${dateInfo.miladi} — ساعت ${dateInfo.hhmm}`;
  const blocks: string[] = [head];
  if (rows.length > 0) {
    blocks.push(`\n🍎 <b>میوه و تره‌بار — نرخنامهٔ رسمی میادین شهرداری تهران</b> (کیلو)`);
    for (const r of rows) blocks.push(`${r.name} — ${faGroup(r.toman)} تومان`);
  }
  if (meats.length > 0) {
    blocks.push(`\n🥩 <b>گوشت، مرغ و تخم‌مرغ — اعلام‌های تازهٔ منابع معتبر</b> (کیلوگرم)`);
    for (const m of meats) blocks.push(`${m.product} — ${faGroup(m.toman)} تومان`);
  }
  blocks.push(`\n📌 قیمت‌های میادین است؛ سطح شهر کمی بالاتر — میوه/تره‌بار: میادین شهرداری تهران، گوشت/مرغ: اعلام اتحادیه‌ها از ${[...new Set(meats.map((m) => m.source))].join('، ') || 'منابع معتبر'}`);
  return blocks.join('\n').slice(0, 3900);
}

// ---------- واکشی زنده (تنها بخش ناخالص) ----------

const PRODUCE_UA = 'Mozilla/5.0 (compatible; RaadbanBot/1.0; +https://github.com)';

/** واکشی سبد — شکست هر منبع فقط همان بخش را خالی می‌کند (صادقانه در لاگ ربات). */
export async function fetchProducePrices(opts: {
  sarvbanUrl?: string;
  channels?: string[];
  nowMs?: number;
  fetchTimeoutMs?: number;
}): Promise<{ rows: ProduceRow[]; meats: MeatStatement[]; errors: string[] }> {
  const now = opts.nowMs ?? Date.now();
  const errors: string[] = [];
  let rows: ProduceRow[] = [];
  let meats: MeatStatement[] = [];
  // نرخنامهٔ میادین شهرداری تهران
  const sarvbanUrl = opts.sarvbanUrl || 'https://sarvban.com/market/region/bar/shahr';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.fetchTimeoutMs ?? 12_000);
    const res = await fetch(sarvbanUrl, { headers: { 'User-Agent': PRODUCE_UA, Accept: 'text/html' }, signal: ctrl.signal });
    const html = await res.text().catch(() => '');
    clearTimeout(timer);
    if (res.ok && html) rows = parseSarvbanRows(html);
    else errors.push(`ساروبان: HTTP ${res.status}`);
  } catch (e) {
    errors.push(`ساروبان: ${e instanceof Error ? e.name === 'AbortError' ? 'timeout' : e.message : 'خطا'}`);
  }
  // اعلام‌های گوشت/مرغ از کانال‌ها
  for (const ch of opts.channels || []) {
    try {
      const posts: GeoPost[] = await fetchGeoChannelPosts({ platform: 'telegram', id: ch, name: ch }, opts.fetchTimeoutMs ?? 12_000);
      meats = meats.concat(
        extractMeatStatements(posts.map((p) => ({ text: p.text, at: p.at, source: p.channelName || ch })), now),
      );
    } catch {
      errors.push(`کانال ${ch}: واکشی ناموفق`);
    }
  }
  meats = meats.slice(0, 8);
  return { rows, meats, errors };
}
