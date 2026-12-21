/**
 * 🔗 موتور خط خبری (خبرگاه مفهومی) — خواستهٔ کاربر ۲۲ دسامبر ۲۰۲۶:
 * «ممکنه یه خبر رو یه خبرگزاری دستکاری کمی کنه و بازنشر کنه؛ می‌خوام موتور پژوهش
 *  مفهوم خبرها رو هم بفهمه و برای پیداکردن خط خبری، اخبار با مفهوم یکسان اما با کمی
 *  تغییر رو در یک خط خبری دنبال کنه.»
 *
 * مشکل: خوشه‌بندی واژگانی ربات (mergeSimilarItems) «ویرایش کمی» را می‌گیرد، اما بازنویسیِ
 * واژه-به-واژه (جابه‌جایی فعل، تغییر ساختار، ترجمه/بازگویی) ژاکارد را زیر آستانه می‌اندازد و
 * همان رویداد از دست می‌رود. این ماژول لایهٔ «مفهوم» را می‌سازد:
 *
 *  • NewsLine = خط خبری: مفهومی واحد که همهٔ بازنشرها/بازنویسی‌هایش (ویرایش کمی یا سنگین)
 *    در یک خط جمع می‌شوند؛ نخستین گوینده و تأخیر دنباله‌روها در سطحِ «خط» دیده می‌شود.
 *  • اتصال دومسیره: (۱) واژگانی — عضویت از قبل با خوشه‌بندی ربات؛ (۲) مفهومی — داوری مدل
 *    زبانی روی پرس‌وجوی «همان مفهوم است؟» با پالایش اولیهٔ سست (ژاکارد ≥۰٫۰۸ یا ≥۱ لنگر
 *    مشترک) تا هزینهٔ مدل در دایرهٔ بماند.
 *  • mergedBy='semantic' با lexicalSim کم = دقیقاً همان «بازنشر دستکاری‌شده» که واژگانی از
 *    دستش می‌انداخت؛ گزارش روزانه این اتصال‌ها را شفاف نشان می‌دهد.
 *
 * همهٔ توابع خالص‌اند (شبکه/مدل فقط در رانر پژوهش) — الگوی ریپو؛ پوشش در
 * tests/dec22-newsline-social.test.ts.
 */
import { tokensFa, strongAnchors } from './hourly';
import { makeIds } from './bot';

// ---------- مدل داده (درون bot/research.json روی شاخهٔ research-state) ----------

/** یک عضو خط خبری = یک داستان (خوشهٔ واژگانی ربات) که به خط پیوسته */
export interface LineMember {
  /** کلید داستان (story.key ربات) — ضد تکرار عضویت */
  storyKey: string;
  /** نخستین گویندهٔ عضو (داستان) */
  source: string;
  /** مُهر زمانِ نخستین انتشارِ عضو (ISO) */
  at: string;
  /** عنوان نمایشی عضو (≤۱۴۰) */
  title: string;
  /** شباهت واژگانی عضو با مفهوم خط (۰..۱) — «ویرایش کمی» یعنی نزدیک ۱ */
  lexicalSim: number;
  /** مسیر عضویت: واژگانی (خوشهٔ ربات) یا مفهومی (داوری مدل) */
  joinedBy: 'lexical' | 'semantic';
  joinedAt: string;
}

/** خط خبری — زنجیرهٔ همهٔ نسخه‌های یک مفهوم واحد */
export interface NewsLine {
  key: string;
  /** مفهوم = عنوانِ عضو بنیان‌گر (≤۱۴۰) — سوخت تطبیق و نمایش */
  concept: string;
  /** نخستین گویندهٔ کل خط (قدیمی‌ترین عضو) */
  firstSource: string;
  firstAt: string | null;
  members: LineMember[];
  bornAt: string;
  lastAt: string;
  /** اتصال‌های فقط-مفهومی (شباهت واژگانی زیر پلِ خوشه‌بندی ۰٫۲۸) — کشف‌های مدل */
  semanticJoins: number;
}

/** آستانهٔ شباهت واژگانی که خوشه‌بندی ربات آن را «همان داستان» می‌گیرد (bridgeJ hourly) */
export const LEXICAL_BRIDGE = 0.28;

/** کلید پایدار خط — همان titleKey ربات روی مفهوم (خالص) */
export function lineKeyOf(concept: string): string {
  return makeIds({ content: concept }).titleKey;
}

/** مفهومِ نمایشی — ۱۴۰ نویسهٔ اول، تک‌خطی (خالص) */
export function conceptOf(text: string): string {
  return (text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

/** شباهت واژگانی دو متن — ژاکارد روی توکن‌های معنایی (خالص) */
export function lexicalSimOf(a: string, b: string): number {
  const A = tokensFa(a || '');
  const B = tokensFa(b || '');
  if (A.size === 0 || B.size === 0) return 0;
  let shared = 0;
  for (const t of A) if (B.has(t)) shared += 1;
  return shared / (A.size + B.size - shared);
}

/** ساخت خط تازه با عضو بنیان‌گر (خالص) */
export function newNewsLine(
  concept: string,
  firstSource: string,
  firstAt: string | null,
  founder: LineMember,
  nowIso: string,
): NewsLine {
  return {
    key: lineKeyOf(concept),
    concept,
    firstSource,
    firstAt,
    members: [founder],
    bornAt: nowIso,
    lastAt: nowIso,
    semanticJoins: 0,
  };
}

/** افزودن عضو به خط — ضد تکرار با storyKey؛ اگر عضو کهنه‌تر از نخستین گویندهٔ خط باشد،
 *  «نخستین گویندهٔ خط» اصلاح می‌شود (خالص؛ جهش درون رکورد) */
export function recordLineMember(line: NewsLine, member: LineMember): { added: boolean; firstChanged: boolean } {
  if (!line || line.members.some((m) => m.storyKey === member.storyKey)) {
    return { added: false, firstChanged: false };
  }
  line.members.push(member);
  line.lastAt = member.joinedAt;
  // اتصال مفهومیِ واژگانی-سست = همان «بازنشر با ویرایشِ از-دست-رفته در خوشه‌بندی»
  if (member.joinedBy === 'semantic' && member.lexicalSim < LEXICAL_BRIDGE) line.semanticJoins += 1;
  const t = Date.parse(member.at || '');
  const prev = line.firstAt ? Date.parse(line.firstAt) : NaN;
  if (Number.isFinite(t) && (!Number.isFinite(prev) || t < prev)) {
    line.firstAt = member.at;
    line.firstSource = member.source;
    return { added: true, firstChanged: true };
  }
  return { added: true, firstChanged: false };
}

/** پالایش اولیهٔ خطوط کاندید برای داوری مدل — سست‌تر از پل خوشه‌بندی:
 *  ژاکارد ≥۰٫۰۸ یا ≥۱ لنگر قوی مشترک (عدد/نام لاتین) + پنجرهٔ زمانی.
 *  هدف: بستنِ فهرست کاندید به ~۸ خط مرتبط تا پرس‌وجوی مدل کوتاه و قطعی بماند (خالص) */
export function lineShortlist(
  text: string,
  lines: Record<string, NewsLine>,
  sinceMs: number,
  max = 8,
  opts: { weakJ?: number } = {},
): NewsLine[] {
  const weakJ = opts.weakJ ?? 0.08;
  const T = tokensFa(text || '');
  if (T.size === 0) return [];
  const A = strongAnchors(T);
  const scored: Array<{ line: NewsLine; j: number; anchors: number; last: number }> = [];
  for (const l of Object.values(lines || {})) {
    const last = Date.parse(l.lastAt || '');
    if (!Number.isFinite(last) || last < sinceMs) continue;
    const C = tokensFa(l.concept || '');
    if (C.size === 0) continue;
    let shared = 0;
    for (const t of T) if (C.has(t)) shared += 1;
    const j = shared / (T.size + C.size - shared);
    let anchors = 0;
    const CA = strongAnchors(C);
    for (const x of A) if (CA.has(x)) anchors += 1;
    if (j >= weakJ || anchors >= 1) scored.push({ line: l, j, anchors, last });
  }
  return scored
    .sort((a, b) => (b.anchors - a.anchors) || (b.j - a.j) || (b.last - a.last))
    .slice(0, max)
    .map((s) => s.line);
}

/** هرس خطوط — سقف تعداد + عمر ۳۰ روز (خالص؛ همان الگوی trimStories) */
export function trimLines(lines: Record<string, NewsLine>, cap: number, maxAgeMs: number, now: number): void {
  const cutoff = now - maxAgeMs;
  for (const [k, l] of Object.entries(lines || {})) {
    const last = Date.parse(l.lastAt || '');
    if (!Number.isFinite(last) || last < cutoff) delete lines[k];
  }
  const keys = Object.keys(lines);
  if (keys.length <= cap) return;
  keys
    .map((k) => [k, Date.parse(lines[k].lastAt || '')] as const)
    .sort((a, b) => a[1] - b[1])
    .slice(0, keys.length - cap)
    .forEach(([k]) => delete lines[k]);
}

/** خطوط خبریِ چندعضویِ فعال — برای گزارش (خالص) */
export function topNewsLines(lines: Record<string, NewsLine>, sinceMs: number, minMembers = 2, cap = 12): NewsLine[] {
  return Object.values(lines || {})
    .filter((l) => l.members.length >= minMembers)
    .filter((l) => {
      const last = Date.parse(l.lastAt || '');
      return Number.isFinite(last) && last >= sinceMs;
    })
    .sort((a, b) =>
      (b.members.length - a.members.length) ||
      (b.semanticJoins - a.semanticJoins) ||
      (Date.parse(b.lastAt || '') - Date.parse(a.lastAt || '')),
    )
    .slice(0, cap);
}

// ---------- داوری مدل: همان مفهوم است؟ (پرامپت + پارس؛ فراخوانی فقط در رانر) ----------

/** دستور مدل — مرز «همان خط» از مرز «خط جدا» جدا و صریح */
export const LINE_MATCH_SYSTEM = [
  'تو «موتور تطبیق مفهوم اخبار» هستی.',
  'یک خبر تازه و چند «خط خبری» (مفهوم‌های موجود) به تو می‌دهیم.',
  'خبر تازه را فقط وقتی به یک خط می‌بندی که رویداد/مفهوم هر دو یکی باشد — حتی اگر واژه‌ها ویرایش، بازنویسی یا بازگوئی شده باشند (بازنشر با دستکاری کمی، همان خط است).',
  'اگر رویداد، کنشگر اصلی، مکان، یا عدد کلیدی (تلفات/مبلغ/زمان) متفاوت است، هیچ خطی نمی‌گیرد؛ خبر تازه خطِ جدا است.',
  'موضوع همسان اما رویداد متفاوت (مثلاً دو جلسهٔ جدا در دو روز) = خط جدا.',
  'پاسخ فقط JSON معتبر و بدون توضیح: {"match": <شمارهٔ خط یا null>}',
].join(' ');

/** ساخت پرس‌وجوی تطبیق — خبر تازه + فهرست شماره‌دار مفهوم خطوط (خالص) */
export function buildLineMatchPrompt(newText: string, concepts: string[]): { system: string; user: string } {
  const list = concepts.map((c, i) => `${i + 1}. ${c}`).join('\n');
  return {
    system: LINE_MATCH_SYSTEM,
    user: [
      `خبر تازه:`,
      `«${(newText || '').slice(0, 300)}»`,
      '',
      `خطوط خبری کاندید:`,
      list,
      '',
      'این خبر تازه به کدام خط تعلق دارد؟ شمارهٔ خط یا null.',
    ].join('\n'),
  };
}

/** پارس پاسخ مدل — {"match": n|null}؛ نردهٔ کد، فاصله‌گذاری و هرگونه پیرایش تحمل می‌شود؛
 *  شمارهٔ خارج از بازه = null (خالص و سخت‌گیر) */
export function parseLineMatch(raw: string | undefined | null, count: number): number | null {
  if (!raw || count <= 0) return null;
  const t = String(raw).replace(/```(?:json)?/gi, '').replace(/[\u200f\u200e]/g, '');
  const m = t.match(/"match"\s*:\s*(null|\d{1,3})\s*[,}]/i);
  if (!m) return null;
  if (m[1] === 'null') return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 && n <= count ? n : null;
}

// ---------- گزارش (خالص) ----------

const faNum = (n: number | string): string => String(n).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** بخش گزارش: «خطوط خبری — مفهوم یکسان با ویرایش» — زنجیرهٔ هر خط با اتصال‌های مفهومی (خالص) */
export function buildNewsLinesSection(lines: NewsLine[], statsWindowDays: number): string {
  const L: string[] = [];
  L.push('## ۴) خطوط خبری — مفهوم یکسان با ویرایش');
  L.push('');
  if (lines.length === 0) {
    L.push(`_هنوز خط چندعضوی در بازهٔ ${faNum(statsWindowDays)} روز اخیر ساخته نشد — پس از چند روز ردیابی مفهومی معنا پیدا می‌کند._`);
    return L.join('\n');
  }
  L.push('| # | خط خبری | نخستین گوینده | اعضا | زنجیرهٔ منابع | اتصال مفهومی |');
  L.push('| --- | --- | --- | --- | --- | --- |');
  lines.forEach((l, i) => {
    const chain = [...new Set(l.members.map((m) => m.source))].slice(0, 6).join(' → ');
    const edited = l.members
      .map((m) => (m.joinedBy === 'semantic' ? `${Math.round(m.lexicalSim * 100)}٪` : null))
      .filter(Boolean)
      .slice(0, 3)
      .join('، ');
    L.push(
      `| ${faNum(i + 1)} | ${l.concept.slice(0, 60)} | ${l.firstSource} | ${faNum(l.members.length)} | ${chain} | ${l.semanticJoins > 0 ? `${faNum(l.semanticJoins)} (${edited || 'سست'})` : '—'} |`,
    );
  });
  L.push('');
  L.push('> «اتصال مفهومی» = نسخه‌ای که واژگانی با خط یکی نشد (خوشه‌بندی ربات از دستش می‌انداخت) اما مدل، مفهوم یکسانش را تأیید کرد — همان بازنشرِ دستکاری‌شده؛ درصد، شباهت واژگانیِ باقی‌مانده است.');
  return L.join('\n');
}
