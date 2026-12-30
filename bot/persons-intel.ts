/**
 * ── هوشمندی اشخاص (بخش توییت) — خواستهٔ کاربر ۲۳ دسامبر ۲۰۲۶ ──
 * «میخوام بخش هوشمندی به بخش توییت اضافه بشه که هر هفته آخرین مسیولیت اشخاص رو رصد کنه
 *  و وقتی اشخاص جدیدی مسئولیت میگیرن به لیست اضافه بشن» + «الان یه توییت از اسراییل کاتز
 *  منتشر شده که به عنوان وزیر دفاع معرفی شده در حالی که باید بزنه وزیر دفاع سابق رژیم».
 *
 * سه کار در این ماژول:
 *  ۱) رجیستری نقش‌ها (bot/persons-roles.json) — منبعِ یگانهٔ «آخرین مسئولیتِ شناخته‌شدهٔ» هر شخص؛
 *     خروجی‌اش با نامِ فارسیِ حساب‌ها (faName در bot/tweets.json) همگام می‌شود.
 *  ۲) رصد هفتگی (موتور پژوهش، فاز ۳-س) — برای دسته‌ای از اشخاص، تیترهای خبریِ هفت روزهایشان
 *     از گوگل‌نیوز واکشی و با داوری مدل، حکمِ «درسمت/سابق/تازه» صادر می‌شود؛ تغییر → به‌روزرسانی
 *     رجیستری + faName؛ مسئولِ تازهٔ پیدا‌شده با هندلِ معتبر → افزودن به فهرست توییت ربات.
 *  ۳) ترمیم متن توییت — ریشهٔ «ناقص بودن» متن توییت‌های بلند پیدا شد: خط زمانیِ سندیکاسیونِ
 *     ایکس متنِ پست‌های بلند را در ~۲۷۵-۲۷۸ نویسه قطع می‌کند (شواهد: صف توییت‌های مانده —
 *     کاتز/قطر/عراق/زلنسکی، همگی بی‌علامتِ پایان جمله). اینجا: آشکارسازِ بریدگی + واکشی متنِ
 *     کامل از دو سرویس عمومی بی‌کلید (tweet-result سندیکاسیون + oEmbed) — شکست هر دو → متنِ
 *     سندیکاسیون صادقانه می‌ماند.
 *
 * این فایل «خالص» است — هیچ وابستگی‌ای به bot.ts/research.ts ندارد (بلا وصله چرخه‌ای)؛
 * فقط fetch سراسری برای دو سرویس عمومی. همه‌چیز تست‌پذیر.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { hasCjkChars, hasScatteredForeignLeak } from './lang'; // ممیزی ۳۱ دسامبر: گاردهای نشتِ ترجمه

// ═══════════════════════════ ۱) رجیستری نقش‌ها ═══════════════════════════

/** وضعیت مسئولیت — «current» درسمت است، «former» پایان‌یافته، «unknown» هنوز بازبینی نشده */
export type PersonRoleStatus = 'current' | 'former' | 'unknown';

export interface PersonRoleRecord {
  /** هندل یکتا — تروث‌سوشال: «truth/<handle>» تا با ایکس تداخل نکند */
  handle: string;
  platform: 'x' | 'truth';
  /** نام لاتین حساب */
  name?: string;
  /** نام فارسی بدون پرانتز — «اسرائیل کاتز» */
  nameFa: string;
  /** آخرین مسئولیت شناخته‌شده — «وزیر دفاع سابق رژیم صهیونیستی» */
  roleFa: string;
  status: PersonRoleStatus;
  /** تاریخ شروع نقش ثبت‌شده (ISO) — اختیاری */
  sinceIso?: string;
  /** آخرین بازبینی هوشمندی (ISO) — پایهٔ نوبت‌دهیِ دستهٔ هفتگی */
  checkedAt?: string;
  /** شواهد — تیتر/لینکِ مبنا */
  sources?: string[];
}

export interface PersonsRolesRegistry {
  version: 1;
  persons: PersonRoleRecord[];
}

/** خواندن تحمل‌پذیر رجیستری — نبود/خراب → خالی (صداقتِ الگوی sources.json) */
export function readPersonsRoles(file: string): PersonsRolesRegistry {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    if (!raw || typeof raw !== 'object') return { version: 1, persons: [] };
    const rec = raw as Record<string, unknown>;
    const arrRaw: unknown = rec.persons;
    const arr: unknown[] = Array.isArray(arrRaw) ? arrRaw : [];
    const persons: PersonRoleRecord[] = [];
    for (const x of arr) {
      if (!x || typeof x !== 'object') continue;
      const o = x as Record<string, unknown>;
      if (typeof o.handle !== 'string' || !o.handle.trim() || typeof o.nameFa !== 'string' || !o.nameFa.trim()) continue;
      const platform = o.platform === 'truth' ? 'truth' : 'x';
      const status = o.status === 'current' || o.status === 'former' ? o.status : 'unknown';
      persons.push({
        handle: o.handle.trim(),
        platform,
        name: typeof o.name === 'string' ? o.name : undefined,
        nameFa: o.nameFa.trim(),
        roleFa: typeof o.roleFa === 'string' ? o.roleFa.trim() : '',
        status,
        sinceIso: typeof o.sinceIso === 'string' ? o.sinceIso : undefined,
        checkedAt: typeof o.checkedAt === 'string' ? o.checkedAt : undefined,
        sources: Array.isArray(o.sources) ? o.sources.filter((s): s is string => typeof s === 'string').slice(0, 6) : undefined,
      });
    }
    return { version: 1, persons };
  } catch {
    return { version: 1, persons: [] }; // فایل نبود/خراب → رجیستری خالی (بازبینی هفتگی از صفر می‌سازدش)
  }
}

export function writePersonsRoles(file: string, reg: PersonsRolesRegistry): void {
  writeFileSync(file, JSON.stringify(reg, null, 1) + '\n');
}

/** نام فارسی بدون پرانتزِ نامقش — «اسرائیل کاتز (وزیر دفاع)» → «اسرائیل کاتز» (خالص) */
export function stripFaRoleParenthesis(nameFa: string): string {
  return (nameFa || '').replace(/\s*[(（][^()）]*[)）]\s*$/, '').replace(/\s+/g, ' ').trim();
}

/** نقشِ داخل پرانتزِ faName فهرست حساب‌ها — «اسرائیل کاتز (وزیر دفاع رژیم)» → «وزیر دفاع رژیم» (خالص).
 *  بذرِ اولیهٔ رجیستری؛ بازبینی هفتگی بعدی صحه‌گذاری/به‌روزرسانی می‌کند. */
export function roleFaFromFaName(faName: string): string {
  const m = (faName || '').match(/[(（]([^()（）]+)[)）]\s*$/);
  return m ? m[1].trim() : '';
}

/** ساخت faName از «نام فارسی + نقش» — «اسرائیل کاتز» + «وزیر دفاع سابق رژیم صهیونیستی»
 *  → «اسرائیل کاتز (وزیر دفاع سابق رژیم صهیونیستی)»؛ نقش خالی → نامِ خالص (خالص) */
export function faNameFromRole(nameFa: string, roleFa: string): string {
  const name = stripFaRoleParenthesis(nameFa || '');
  const role = (roleFa || '').replace(/\s+/g, ' ').trim();
  if (!name) return role || '';
  if (!role) return name;
  return `${name} (${role})`;
}

/** اگر حکم «سابق» است ولی نقش فاقد نشان پایان است → نشان صریح می‌چسبد (خالص) */
export function roleFaWithFormerMark(roleFa: string, status: PersonRoleStatus): string {
  const role = (roleFa || '').replace(/\s+/g, ' ').trim();
  if (status !== 'former' || !role) return role;
  if (/(سابق|پیشین)/.test(role)) return role;
  return `${role} سابق`;
}

// ═════════════════════ ۲) داوری هوشمندی — پرامپت و پارس ═════════════════════

/** حکم هوشمندی برای یک شخص — خروجی مدل فاز ۳-س موتور پژوهش */
export interface PersonIntelVerdict {
  n: number;
  /** درسمت است / پایان‌یافته / نامعلوم */
  status: PersonRoleStatus;
  /** آخرین مسئولیت — «وزیر دفاع سابق رژیم صهیونیستی» */
  roleFa: string;
  /** تیترِ شاهدِ مبنا — «Netanyahu vows to appear with Katz, former aides…» */
  evidence: string;
}

/** پرامپت داوری نقش اشخاص — ورودی: فهرست اشخاص + نقش ثبت‌شده + تیترهای شاهد (خالص) */
export function buildPersonsIntelPrompt(
  persons: Array<{ nameFa: string; roleKnown: string }>,
  evidenceByPerson: string[][]
): string {
  const rows = persons
    .map((p, i) => {
      const ev = (evidenceByPerson[i] || []).slice(0, 6).map((e) => `• ${e}`).join('\n');
      return `[${i + 1}] ${p.nameFa} — نقش ثبت‌شده: ${p.roleKnown || 'نامعلوم'}\nتیترهای شاهدِ خبریِ اخیر:\n${ev || '• (تیتری پیدا نشد)'}`;
    })
    .join('\n\n');
  return `
شما «مأمور هوشمندی رصدبان» هستید — آخرین مسئولیت رسمیِ شخصیت‌های عمومی را از شواهد تیترهای خبری می‌سنجید.

ورودی: برای هر شماره، شخص + نقشِ ثبت‌شدهٔ پیشین ما + تیترهای خبریِ اخیرِ درباره‌اش (با تاریخ).

مأموریت: برای هر شماره، بر پایهٔ «تنها همین تیترها» حکم بدهید:
- آخرین مسئولیتِ واقعیِ شخص الان چیست؟
- اگر تیترها می‌گویند نقشِ ثبت‌شده پایان یافته (واژه‌های سابق/پیشین/outgoing/former/ex-) → status = "former" و roleFa همان نقش با نشان «سابق».
- اگر شخص در همان نقش فعال است → status = "current".
- اگر تیترها حکم روشنی نمی‌دهند → status = "unknown" و همان نقش ثبت‌شده را roleFa بدهید.

قواعد الزامی:
- فقط از تیترهای ارائه‌شده حکم بدهید — از حافظهٔ خودتان نقش تازه نسازید؛ اگر تیتری نبود، "unknown" صادقانه.
- roleFa فارسیِ روان و بی‌حاشیه: «وزیر دفاع سابق رژیم صهیونیستی»، «نخست‌وزیر رژیم صهیونیستی»، «رئیس مجلس نمایندگان آمریکا».
- evidence = دقیقاً همان تیتری که مبنا بود (کوتاه‌شده تا ~۹۰ نویسه)؛ اگر حکم unknown بود، خالی.
- تاریخ تیترها را ببینید — تیترِ تازه‌تر معیار است؛ نقش ثبت‌شدهٔ ما ممکن است کهنه باشد.

خروجی فقط و فقط JSON (بدون هیچ متن اضافه):
{"t":[{"n":شماره,"status":"current|former|unknown","roleFa":"آخرین مسئولیت","evidence":"تیتر شاهد"}]…}
برای همهٔ شماره‌ها پاسخ بدهید.
`.trim() + `\n\n${rows}`;
}

/** پارس تحمل‌پذیر حکم‌های هوشمندی — JSON کامل یا بریده؛ مدخل‌های سالم نجات می‌یابند (خالص) */
export function parsePersonsIntelVerdict(content: string, count: number): PersonIntelVerdict[] {
  if (!content || count <= 0) return [];
  const out: PersonIntelVerdict[] = [];
  const seen = new Set<number>();
  const re = /\{\s*"n"\s*:\s*(\d{1,3})\s*,\s*"status"\s*:\s*"(current|former|unknown)"\s*,\s*"roleFa"\s*:\s*"((?:[^"\\]|\\.)*)"\s*(?:,\s*"evidence"\s*:\s*"((?:[^"\\]|\\.)*)")?\s*\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const n = Number(m[1]);
    if (!Number.isInteger(n) || n < 1 || n > count || seen.has(n)) continue;
    let roleFa = '';
    try { roleFa = JSON.parse(`"${m[3]}"`); } catch { roleFa = m[3]; }
    let evidence = '';
    try { evidence = m[4] ? JSON.parse(`"${m[4]}"`) : ''; } catch { evidence = m[4] || ''; }
    const roleClean = (roleFa || '').replace(/\s+/g, ' ').trim().slice(0, 90);
    if (roleClean.length < 2) continue;
    seen.add(n);
    out.push({ n, status: m[2] as PersonRoleStatus, roleFa: roleClean, evidence: evidence.slice(0, 120) });
  }
  return out;
}

/** مسئولِ تازهٔ تشخیص‌داده‌شده از تیترهای انتصاب — خروجی داوری کشف (خالص داده) */
export interface NewAppointee {
  /** نام فارسی — «آویگدور لیبرمن» */
  nameFa: string;
  /** نام لاتین (اگر در تیتر بود) */
  name?: string;
  /** مسئولیت تازه — «وزیر دفاع رژیم صهیونیستی» */
  roleFa: string;
  /** هندل ایکس فقط اگر در خودِ تیتر/متن آمده (مانند «@gadi_eisenkot») — هرگز از حافظه */
  handle?: string;
  evidence: string;
}

/** پرامپت کشف مسئولان تازه — ورودی: تیترهای انتصاب/سوگند (خالص) */
export function buildAppointmentsPrompt(headlines: string[]): string {
  const rows = headlines.map((h, i) => `[${i + 1}] ${h}`).join('\n');
  return `
شما «مأمور هوشمندی رصدبان» هستید. ورودی: تیترهای خبریِ انتصاب/کنارگذاشتن مقام‌های ارشد این روزها.

مأموریت: از همین تیترها، شخص‌هایی را بیابید که «تازه» مسئولیت ارشد گرفته‌اند (یا در آستانهٔ گرفتن‌اند) و از قبلِ این فهرست معلوم نیست — وزیر/نخست‌وزیر/رئیس/سردار/سخنگوی تازه.

قواعد الزامی:
- فقط تیترهای ارائه‌شده — هیچ نامی از حافظهٔ خودتان اضافه نشود.
- nameFa فارسیِ درست؛ name همان لاتینِ تیتر اگر بود.
- handle فقط و فقط اگر در خودِ تیتر/متنِ ورودی با @ آمده (مثل «@gadi_eisenkot») — واگرنه خالی؛ هرگز هندل حدسی نسازید.
- تیتری که انتصاب تازه نیست (ادامهٔ مسئولیت همیشگی) → نادیده.
- evidence = همان تیتر (تا ~۹۰ نویسه).

خروجی فقط و فقط JSON:
{"a":[{"nameFa":"…","name":"…","roleFa":"…","handle":"@…","evidence":"تیتر"}]…}
اگر هیچ انتصاب تازه‌ای در تیترها نبود: {"a":[]}
`.trim() + `\n\n${rows}`;
}

/** پارس تحمل‌پذیر مسئولان تازه (خالص) */
export function parseAppointmentsVerdict(content: string): NewAppointee[] {
  if (!content) return [];
  let parsed: unknown;
  try {
    const m = content.match(/\{[\s\S]*\}/);
    if (m) parsed = JSON.parse(m[0]);
  } catch { parsed = null; }
  const arr = parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).a)
    ? (parsed as Record<string, unknown>).a as unknown[]
    : null;
  if (!arr) return [];
  const out: NewAppointee[] = [];
  for (const x of arr) {
    if (!x || typeof x !== 'object') continue;
    const o = x as Record<string, unknown>;
    const nameFa = typeof o.nameFa === 'string' ? o.nameFa.replace(/\s+/g, ' ').trim() : '';
    const roleFa = typeof o.roleFa === 'string' ? o.roleFa.replace(/\s+/g, ' ').trim() : '';
    if (nameFa.length < 3 || roleFa.length < 3) continue;
    const rawHandle = typeof o.handle === 'string' ? o.handle.trim() : '';
    const handle = rawHandle ? rawHandle.replace(/^@/, '').split('/')[0] : '';
    out.push({
      nameFa: nameFa.slice(0, 60),
      name: typeof o.name === 'string' ? o.name.trim().slice(0, 60) : undefined,
      roleFa: roleFa.slice(0, 90),
      handle: /^[A-Za-z0-9_]{2,15}$/.test(handle) ? handle : undefined,
      evidence: typeof o.evidence === 'string' ? o.evidence.slice(0, 120) : '',
    });
  }
  return out.slice(0, 10);
}

// ═════════════ ۳) ترمیم متن توییت — بریدگی سندیکاسیون + ویرایش فارسی ═════════════

/**
 * آشکارساز متنِ بریدهٔ سندیکاسیون — خط زمانیِ سندیکاسیون ایکس پست‌های بلند را در ~۲۷۵-۲۷۸
 * نویسه می‌بُرد (شواهد ۲۳ دسامبر: کاتز ۲۷۵/قطر ۲۷۸/عراق ۲۷۶/زلنسکی ۲۷۰ — بی‌علامت پایان).
 * نشانه‌ها: «…» صریح؛ یا متنِ نزدیکِ سقف که نه علامت پایان جمله دارد نه هشتگِ پایانی (خالص).
 */
export function looksTruncatedTweetText(text: string): boolean {
  const t = (text || '').trim();
  if (!t) return false;
  if (/(?:…|\.\.\.)\s*$/.test(t)) return true; // بریدگیِ صریح سندیکاسیون/رِترا — هر طولی
  if (t.length < 120) return false; // توییت کوتاه عملاً بریده نیست
  if (t.length < 240) return false;
  if (/#[\w\u0600-\u06FF]+\s*$/.test(t)) return false; // پایانِ هشتگی — توییت کامل (الگوی بیانیه‌ها)
  // بی‌علامتِ پایانِ جمله (نقطه/؟/!/؛/گیومه/پرانتز) → بریدهٔ سندیکاسیون
  return !/[.!?؟…؛؛\u061B"'»”)\]]\s*$/.test(t);
}

/** توکن عمومی سندیکاسیون tweet-result — فرمول ویجت رسمی (همان که react-tweet عرضه می‌کند) */
export function syndicationTokenOf(id: string): string {
  const n = Number(id);
  if (!Number.isFinite(n) || n <= 0) return '';
  try { return (n / 1e15 * Math.PI).toString(36).replace(/(0+|\.)/g, ''); } catch { return ''; }
}

/** ویژگی‌های لازم tweet-result — رشتهٔ رسمی ویجت سندیکاسیون */
export const TWEET_RESULT_FEATURES = [
  'tfw_timeline_list:',
  'tfw_follower_count_sunset:true',
  'tfw_tweet_edit_backend:on',
  'tfw_refsrc_session:on',
  'tfw_fosnr_soft_interventions_enabled:on',
  'tfw_show_birdwatch_pivots_enabled:on',
  'tfw_show_business_verified_badge:on',
  'tfw_duplicate_scribes_to_settings:on',
  'tfw_use_profile_image_shape_enabled:on',
  'tfw_show_blue_verified_badge:on',
  'tfw_legacy_timeline_sunset:true',
  'tfw_show_gov_verified_badge:on',
  'tfw_show_business_affiliate_badge:on',
  'tfw_tweet_edit_frontend:on',
].join(';');

/** متن توییت از JSON پاسخ tweet-result — فیلد text (خالص) */
export function parseTweetResultText(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  if (o.__typename === 'TweetTombstone') return null;
  const t = typeof o.text === 'string' ? o.text : null;
  return t && t.trim().length > 0 ? t : null;
}

/** متن ساده از HTML خروجی oEmbed — تگ‌ها کنده، موجودیت‌ها و t.co پاک (خالص) */
export function tweetTextFromOembedHtml(html: string): string | null {
  if (!html || typeof html !== 'string') return null;
  const t = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/https?:\/\/t\.co\/\w+/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return t.length > 0 ? t : null;
}

/** متن توییت از JSON پاسخ fxtwitter/vxtwitter — فیلد tweet.text / text (خالص) */
export function parseFxTweetText(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  const tw = (o.tweet && typeof o.tweet === 'object' ? o.tweet : o) as Record<string, unknown>;
  const t = typeof tw.text === 'string' ? tw.text : null;
  return t && t.trim().length > 0 ? t.trim() : null;
}

/** پاک‌سازی لینک‌های t.co برای مقایسهٔ عادلانهٔ طول — سندیکاسیون لینک رسانه را می‌چسباند،
 *  فِکسیتر همان را حذف می‌کند؛ بدون این، متنِ کاملِ واقعی «کوتاه‌تر» به نظر می‌رسد و رد می‌شد
 *  (یافتهٔ زندهٔ ۳۰ دسامبر: CENTCOM ۲۹۷ نویسه با لینک بریده در برابر ۲۹۵ نویسهٔ کامل بی‌لینک). خالص. */
export function contentLengthWithoutTco(s: string): number {
  return (s || '').replace(/https?:\/\/t\.co\/\w+/g, '').replace(/\s+/g, ' ').trim().length;
}

/**
 * واکشی متنِ کاملِ توییتِ بریده — چهار سرویس عمومی بی‌کلید، به‌ترتیب:
 *  ۱) api.fxtwitter.com — آزمون زندهٔ ۳۰ دسامبر: متنِ کاملِ توییتِ بریدهٔ CENTCOM را داد؛
 *  ۲) api.vxtwitter.com — پشتیبان هم‌خانواده؛
 *  ۳) cdn.syndication tweet-result (توکنِ رسمی + features) — از ۲۹ دسامبر «Forbidden» می‌دهد؛
 *     می‌ماند تا اگر برگشت کار کند؛
 *  ۴) publish.twitter.com oembed — پاسخِ زندهٔ ۳۰ دسامبر تهی بود؛ می‌ماند برای پشتیبانی.
 * مقایسهٔ پذیرش بر «طول محتوا بدون t.co» است (contentLengthWithoutTco) — متنِ بریدهٔ سندیکاسیون
 * لینکِ رسانه را دارد و متنِ کامل ندارد؛ مقایسهٔ خام متنِ درست‌تر را «کوتاه‌تر» می‌پنداشت.
 * شکست هر چهار → null صادقانه. تابع شبکه‌ای — هرگز استثنا نمی‌اندازد.
 */
export async function fetchFullTweetText(
  handle: string,
  id: string,
  current: string,
  timeoutMs = 12_000
): Promise<string | null> {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
  const cur = (current || '').trim();
  const curBase = contentLengthWithoutTco(cur);
  const better = (cand: string | null): string | null => {
    if (!cand) return null;
    const c = cand.trim();
    if (contentLengthWithoutTco(c) <= curBase + 8) return null; // محتوا به‌راستی بلندتر نشده
    if (!looksTruncatedTweetText(cur) && c.length <= cur.length) return null; // متن فعلی سالم است
    return c;
  };
  const withTimeout = async (url: string): Promise<{ ok: boolean; body: string }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'application/json,text/html,*/*' },
        signal: controller.signal,
        redirect: 'follow',
      });
      if (!res.ok) return { ok: false, body: '' };
      return { ok: true, body: await res.text().catch(() => '') };
    } catch {
      return { ok: false, body: '' };
    } finally {
      clearTimeout(timer);
    }
  };
  const idOk = /^[0-9]{5,25}$/.test(id);
  const handleOk = /^[A-Za-z0-9_]{2,15}$/.test(handle);
  // ۱) fxtwitter — متنِ کامل و پاک از t.co (آزمون زندهٔ ۳۰ دسامبر ✓)
  try {
    if (handleOk && idOk) {
      const r = await withTimeout(`https://api.fxtwitter.com/${encodeURIComponent(handle)}/status/${id}`);
      if (r.ok && r.body) {
        const b = better(parseFxTweetText(JSON.parse(r.body)));
        if (b) return b;
      }
    }
  } catch { /* قدمه بعدی صادقانه */ }
  // ۲) vxtwitter — پشتیبان هم‌خانواده
  try {
    if (handleOk && idOk) {
      const r = await withTimeout(`https://api.vxtwitter.com/${encodeURIComponent(handle)}/status/${id}`);
      if (r.ok && r.body) {
        const b = better(parseFxTweetText(JSON.parse(r.body)));
        if (b) return b;
      }
    }
  } catch { /* قدمه بعدی صادقانه */ }
  // ۳) tweet-result سندیکاسیون — متن کامل پست‌های بلند (از ۲۹ دسامبر Forbidden؛ پشتیبانی ادامه)
  try {
    const token = syndicationTokenOf(id);
    if (token && idOk) {
      const url = `https://cdn.syndication.twimg.com/tweet-result?id=${encodeURIComponent(id)}&lang=en&features=${TWEET_RESULT_FEATURES}&token=${token}`;
      const r = await withTimeout(url);
      if (r.ok && r.body) {
        const cand = parseTweetResultText(JSON.parse(r.body));
        const b = better(cand);
        if (b) return b;
      }
    }
  } catch { /* قدمه بعدی صادقانه */ }
  // ۴) oEmbed — کپشن کاملِ رسمی
  try {
    if (handleOk && idOk) {
      const url = `https://publish.twitter.com/oembed?url=${encodeURIComponent(`https://twitter.com/${handle}/status/${id}`)}&omit_script=1&dnt=true`;
      const r = await withTimeout(url);
      if (r.ok && r.body) {
        const j = JSON.parse(r.body) as Record<string, unknown>;
        if (typeof j.html === 'string') {
          const b = better(tweetTextFromOembedHtml(j.html));
          if (b) return b;
        }
      }
    }
  } catch { /* هیچ — متن فعلی می‌ماند */ }
  return null;
}

/**
 * نیاز به ویرایش فارسی؟ — سه نشانهٔ عینیِ خرابیِ ترجمه (شکایت کاربر ۲۳ دسامبر:
 * «هم ناقصه هم متن پر از ایراد ادبی و متن غیر فارسیه» + ۳۰ دسامبر: «کلمات روسی و انگلیسی»):
 *  ۱) پایانِ آویزان (: ، ؛ —) — جمله بریده/ناقص؛
 *  ۲) لفظ‌های ساختگیِ ترجمه‌ای (والامقام/والاهضرت… — درست: اعلی‌حضرت) — شواهد: بیانیه‌های دربار اردن.
 *  ۳) واژه‌های سیریلیک (روسی/اوکراینی) داخل متن فارسی — ≥۲ واژه = ویرایش لازم
 *     (ممیزی ۳۰ دسامبر: ترجمهٔ ناقصِ توییت‌های زلنسکی/مدودف واژهٔ روسی جا می‌گذاشت).
 *  ۴) نویسهٔ خاوری (CJK) — صفررواداری (ممیزی ۳۱ دسامبر: «و救援 کارکنان» از مسیر توییت رفت).
 *  ۵) واژهٔ لاتینِ پراکندهٔ درون‌جمله‌ای — ≥۲ واژه (ممیزی ۳۱ دسامبر: «...dismantle کرد و
 *     operatives خارجی را eliminated کرد...»). پیشوند منبع/نام اصلی + آوانگاری شمرده نمی‌شود.
 * خالص.
 */
export function needsFaPolish(fa: string): boolean {
  const t = (fa || '').trim();
  if (t.length < 12) return false;
  if (/[:،؛\-—]\s*$/.test(t)) return true; // پایان آویزان — جمله کامل نیست
  if ((t.match(/[\u0400-\u04FF]{2,}/g) || []).length >= 2) return true; // نشت سیریلیک — روسی/اوکراینی
  if (hasCjkChars(t)) return true; // نشت خاوری — صفررواداری (۳۱ دسامبر)
  if (hasScatteredForeignLeak(t)) return true; // نشت لاتینِ درون‌جمله‌ای (۳۱ دسامبر)
  return /والامقام|والاهضرت|والاصاحب|والاجلاله|والاصحاب|والامقام|والاصدیق|والاهما/.test(t);
}

/** عیب سختِ «نشت» — متن را به هر شکل نباید فرستاد؛ ویرایش ننشست → نگه‌داشت برای چرخهٔ بعد.
 *  (۳۱ دسامبر) CJK/سیریلیکِ ≥۲/لاتینِ پراکندهٔ ≥۲ = نشت ترجمه؛ بر خلاف پایانِ آویزان
 *  (زیبایی‌شناختی) این‌ها محتوای بیگانه در خروجی فارسی‌اند — ممیزی: «و救援 کارکنان» و
 *  «dismantle کرد و operatives… eliminated». خالص. */
export function faHardBroken(fa: string): boolean {
  const t = (fa || '').trim();
  if (t.length < 12) return false;
  if ((t.match(/[\u0400-\u04FF]{2,}/g) || []).length >= 2) return true;
  if (hasCjkChars(t)) return true;
  return hasScatteredForeignLeak(t);
}

/** ترجمهٔ «کم‌ترجمه»؟ — واژه‌های ترجمه به‌روشندی کمتر از ~۵۵٪ واژه‌های اصلی است (خالص) */
export function looksUndertranslated(orig: string | undefined, fa: string): boolean {
  if (!orig) return false;
  const words = (s: string) => (s || '').split(/\s+/).filter((w) => w.length > 1).length;
  const wo = words(orig);
  const wf = words(fa);
  return wo >= 25 && wf > 0 && wf < wo * 0.55;
}

// ═════════════════════ ۴) همگام‌سازی فهرست توییت ربات ═════════════════════

/** یک حساب از فهرست توییت ربات — همان شکل bot/tweets.json */
export interface TweetAccountEntry {
  handle: string;
  name?: string;
  faName?: string;
  platform?: 'x' | 'truth';
}

/** حکمِ هوشمندی را روی رجیستری + فهرست حساب‌ها می‌نشاند — تغییر faName و افزودنِ حساب تازه.
 *  خالص؛ خروجی: چه تغییر کرد تا لاگ/گزارش ساخته شود. */
export function applyPersonsVerdict(
  registry: PersonsRolesRegistry,
  tweets: TweetAccountEntry[],
  verdicts: Array<{ handle: string; person: { nameFa: string; name?: string; platform: 'x' | 'truth' }; verdict: PersonIntelVerdict }>,
  nowIso: string
): { changed: Array<{ handle: string; fromRole: string; toRole: string; status: PersonRoleStatus; evidence: string }>; tweetsChanged: boolean } {
  const changed: Array<{ handle: string; fromRole: string; toRole: string; status: PersonRoleStatus; evidence: string }> = [];
  let tweetsChanged = false;
  for (const { handle, person, verdict } of verdicts) {
    const existing = registry.persons.find((p) => p.handle === handle && p.platform === person.platform);
    if (verdict.status === 'unknown' || !verdict.roleFa) {
      if (existing) existing.checkedAt = nowIso; // حکم روشن نبود — دیده شد؛ هفتهٔ بعد دوباره
      continue;
    }
    const roleFa = roleFaWithFormerMark(verdict.roleFa, verdict.status);
    const oldRole = existing?.roleFa || '';
    if (existing) {
      if (existing.roleFa === roleFa && existing.status === verdict.status) {
        existing.checkedAt = nowIso; // همان نقش — فقط تازه‌سازی بازبینی
        continue;
      }
      existing.roleFa = roleFa;
      existing.status = verdict.status;
      existing.checkedAt = nowIso;
      if (verdict.evidence) existing.sources = [verdict.evidence, ...(existing.sources || [])].slice(0, 6);
      changed.push({ handle, fromRole: oldRole, toRole: roleFa, status: verdict.status, evidence: verdict.evidence });
    } else {
      registry.persons.push({
        handle,
        platform: person.platform,
        name: person.name,
        nameFa: person.nameFa,
        roleFa,
        status: verdict.status,
        checkedAt: nowIso,
        sources: verdict.evidence ? [verdict.evidence] : undefined,
      });
      changed.push({ handle, fromRole: '', toRole: roleFa, status: verdict.status, evidence: verdict.evidence });
    }
    // همگام‌سازی faName فهرست حساب‌ها — «اسرائیل کاتز (وزیر دفاع سابق رژیم صهیونیستی)»
    const faName = faNameFromRole(person.nameFa, roleFa);
    const acc = tweets.find((t) => t.handle === handle && (t.platform || 'x') === person.platform);
    if (acc) {
      if ((acc.faName || '') !== faName) { acc.faName = faName; tweetsChanged = true; }
    } else {
      // حساب تازه — فقط هندل معتبرِ ایکس (تروث‌سوشال از فهرست ربات جداگسته)
      if (person.platform === 'x' && /^[A-Za-z0-9_]{2,15}$/.test(handle)) {
        tweets.push({ handle, name: person.name, faName, platform: 'x' });
        tweetsChanged = true;
      }
    }
  }
  return { changed, tweetsChanged };
}

/** افزودن مسئولِ تازهٔ کشف‌شده به رجیستری + فهرست — بدون هندل هم رجیستری ثبت می‌شود
 *  (نقش دیده شد) اما حساب فقط با هندل معتبر افزوده می‌شود (خالص). */
export function addNewAppointee(
  registry: PersonsRolesRegistry,
  tweets: TweetAccountEntry[],
  a: NewAppointee,
  nowIso: string
): { added: boolean; tweetAdded: boolean } {
  if (!a.nameFa || !a.roleFa) return { added: false, tweetAdded: false };
  const handle = (a.handle || '').trim();
  const existsReg = registry.persons.some((p) => p.handle === handle && p.platform === 'x') || registry.persons.some((p) => p.nameFa === a.nameFa);
  if (!existsReg) {
    registry.persons.push({
      handle: handle || `pending:${a.nameFa}`,
      platform: 'x',
      name: a.name,
      nameFa: a.nameFa,
      roleFa: a.roleFa,
      status: 'current',
      sinceIso: nowIso,
      checkedAt: nowIso,
      sources: a.evidence ? [a.evidence] : undefined,
    });
  }
  let tweetAdded = false;
  if (handle && /^[A-Za-z0-9_]{2,15}$/.test(handle) && !tweets.some((t) => t.handle === handle)) {
    tweets.push({ handle, name: a.name, faName: faNameFromRole(a.nameFa, a.roleFa), platform: 'x' });
    tweetAdded = true;
  }
  return { added: !existsReg, tweetAdded };
}
