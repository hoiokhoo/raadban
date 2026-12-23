/**
 * 🔬 موتور پژوهش — کشف خودکار منابع خبری + ردیابی منشأ خبر («چه کسی اول گفت؟»)
 * خواستهٔ کاربر ۸ دسامبر ۲۰۲۶ (پرامپت کامل: docs/dec8-research-prompt.md):
 * «۱) ورک‌فلوی پژوهش در گیتهاب؛ تمامی منابع موثق و غیرموثق خودکار اضافه شوند + هر روز جست‌وجوی
 *  هوشمندِ منابع جدید؛ ۲) اخبار ردیابی شوند — خبرِ واردشده در منابع دیگر هم شناسایی شود و از
 *  ذکر منبع («به نقل از…») برای یافتن اولین گوینده استفاده شود؛ ۳) پس از مدتی آمار بدهد:
 *  فلان درصد اخبار مهم بین‌المللی را فلان سایت یا فلان توییت‌زننده نخست گفته؛ ۴) این منابعِ
 *  مطلع خودکار وارد منابع ربات شوند.»
 *
 * چهار مأموریت — مستقل از چرخهٔ ~۱۰دقیقه‌ای ربات (هیچ نوشتنی به bot/state.json؛ هیچ
 * ارسالی به کانال کاربر؛ خروجی‌ها: bot/research.json روی شاخهٔ research-state،
 * bot/sources.json فقط «انتها-به-انتها» در روزِ ارتقا، bot/research/last-report.md و
 * پیامِ اختیاری به چت مدیر):
 *
 *  ردیابی منشأ (هر اجرا): همهٔ منابع گرفته می‌شوند (پنجرهٔ ۴۸h — بازتر از پنجرهٔ ۳ساعتهٔ
 *  ربات)، داستان‌ها با همان mergeSimilarItems ربات خوشه‌بندیِ بین‌منبعی می‌شوند؛ نخستین
 *  گوینده = قدیمی‌ترین مُهر زمان، مگر آنکه ناشرِ قدیمی خودش «به نقل از X» بگوید (X منشأ
 *  است) یا خبر با بیانیه/توییتِ شخص آغاز شود (شخص، نخستین گوینده است). جست‌وجوی گستردهٔ
 *  گوگل‌نیوز همان خبر را در منابع بیرونی می‌یابد — اصلاح نخستین منبع + شاهد کشف منبع.
 *
 *  کشف منبع (روزانه): جست‌وجوی متای چرخشی + معدنِ ارجاع‌ها («به نقل از X» که X منبع ربات
 *  نیست) + دامنه‌های جست‌وجوی گسترده → نامزدهای شاهددار؛ کاوش فید RSS؛ ارتقا با پنج شرط
 *  (≥۳ روز مشاهده، امتیاز ≥۸، فید سالم، بی‌تکراری، سقف روزانه) → فقط append به sources.json.
 *
 *  آمار و گزارش (روزانه): سهم٪ نخست‌گوییِ اخبار مهم (۷ روز اخیر) + تأخیر دنباله‌روها +
 *  ارتقاهای امروز + نامزدهای زیر نظر؛ گزارش فارسی + خلاصهٔ فشرده به چت مدیر (اختیاری).
 *
 * همهٔ توابع محاسباتی خالص‌اند و در tests/research.test.ts پوشش دارند (الگوی ریپو —
 * خطای هر فاز فقط همان فاز را می‌کشد؛ بقیهٔ اجرا ادامه می‌یابد).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  fetchAllSources,
  makeIds,
  enToFaDigits,
  baleApi,
  parseFeed,
  parseTelegramPage,
  fetchTweetTimeline,
  readTweetAccounts,
  chainCall,
  type BotSource,
  type BotItem,
} from './bot';
import { mergeSimilarItems, tokensFa, strongAnchors, isDuplicateText, type HourlyItem } from './hourly';
import { importanceScore, jaccardSimilarity } from './news-intake';
import {
  lineKeyOf,
  conceptOf,
  lexicalSimOf,
  newNewsLine,
  recordLineMember,
  lineShortlist,
  trimLines,
  topNewsLines,
  buildLineMatchPrompt,
  parseLineMatch,
  buildNewsLinesSection,
  type NewsLine,
  type LineMember,
} from './newsline';
// هوشمندی اشخاص (۲۳ دسامبر) — ماژول خالص؛ فقط helpers رجیستری/پارس/همگام‌سازی
import {
  readPersonsRoles,
  writePersonsRoles,
  stripFaRoleParenthesis,
  roleFaFromFaName,
  roleFaWithFormerMark,
  faNameFromRole,
  buildPersonsIntelPrompt,
  parsePersonsIntelVerdict,
  buildAppointmentsPrompt,
  parseAppointmentsVerdict,
  applyPersonsVerdict,
  addNewAppointee,
  type PersonsRolesRegistry,
  type PersonRoleStatus,
} from './persons-intel';

// ---------- پیکربندی از محیط (دکمه‌ها در docs/dec8-research-prompt.md) ----------

const envInt = (name: string, dflt: number, min: number, max: number): number => {
  const n = Number(process.env[name]);
  if (!Number.isFinite(n) || n <= 0) return dflt;
  return Math.max(min, Math.min(max, Math.round(n)));
};

export const RESEARCH_CFG = {
  stateFile: process.env.RESEARCH_STATE_FILE || 'bot/research.json',
  sourcesFile: process.env.BOT_SOURCES_FILE || 'bot/sources.json',
  reportFile: process.env.RESEARCH_REPORT_FILE || 'bot/research/last-report.md',
  /** پنجرهٔ ردیابی داستان‌ها (ساعت) — بازتر از پنجرهٔ خبر ۳ساعتهٔ ربات: پژوهش باید
   *  منابعِ دیرجنب را هم ببیند تا «نخستین گوینده» واقعی پیدا شود */
  windowHours: envInt('RESEARCH_WINDOW_HOURS', 48, 6, 240),
  storyCap: envInt('RESEARCH_STORY_CAP', 4000, 200, 20000),
  /** جست‌وجوی گستردهٔ گوگل‌نیوز در هر اجرا — فقط مهم‌ترین داستان‌های هنوز‌جست‌وجو-نشده */
  wideQueries: envInt('RESEARCH_WIDE_QUERIES', 6, 0, 20),
  /** پرس‌وجوی متای روزانه (کشف منبع) — چرخشی با metaCursor */
  metaQueries: envInt('RESEARCH_META_QUERIES', 3, 1, 10),
  /** کاوش فید در روز (نامزدهای بدون فید + آزمایش فیدهای شناختهٔ بذر) — هر کاوش ≤۷ درخواست×۱۰ثانیه */
  feedProbes: envInt('RESEARCH_FEED_PROBES', 12, 0, 30),
  promoteMinScore: envInt('RESEARCH_PROMOTE_MIN_SCORE', 8, 3, 60),
  /** آستانهٔ ارتقای بذرهای فهرست‌شده (رسانه‌های شناخته‌شدهٔ جهانی/ایرانی) — سخت‌گیرانه‌تر از صفر، نرم‌تر از نامزدهای خودجوش */
  promoteMinScoreSeeded: envInt('RESEARCH_PROMOTE_MIN_SCORE_SEEDED', 6, 3, 60),
  promoteMinDays: envInt('RESEARCH_PROMOTE_MIN_DAYS', 3, 1, 30),
  promotePerDay: envInt('RESEARCH_PROMOTE_PER_DAY', 5, 1, 15),
  /** سقف کل منابع ربات — سپر ضد سیلِ ارتقاها (الان ۸۰) */
  maxSources: envInt('RESEARCH_MAX_SOURCES', 220, 80, 500),
  /** آستانهٔ «مهم» در آمار — سازگار با گیت اهمیت ربات (NEWS_IMPORTANCE_THRESHOLD=55) */
  importantMin: envInt('RESEARCH_IMPORTANT_MIN', 55, 0, 100),
  /** آستانهٔ اهمیت برای واجب‌شدن جست‌وجوی گسترده */
  wideImportanceMin: envInt('RESEARCH_WIDE_IMPORTANCE_MIN', 70, 0, 100),
  /** پنجرهٔ آمار گزارش (روز) */
  statsWindowDays: envInt('RESEARCH_STATS_WINDOW_DAYS', 7, 1, 30),
  dry: process.env.RESEARCH_DRY === '1',
  notify: process.env.RESEARCH_NOTIFY === '1',
  forceDaily: process.env.RESEARCH_FORCE_DAILY === '1',
  provenanceOnly: process.env.RESEARCH_PROVENANCE_ONLY === '1',
  /** سقف منابعِ بررسی‌شده در هر اجرا — فقط برای آزمایش محلی (۰ = همه) */
  maxFetchSources: envInt('RESEARCH_MAX_FETCH_SOURCES', 0, 0, 500),
  // ── خط خبری مفهومی (خواستهٔ ۲۲ دسامبر) — RESEARCH_NEWSLINE=0 خاموش می‌کند ──
  newsline: process.env.RESEARCH_NEWSLINE !== '0',
  /** سقف فراخوانی مدل تطبیق مفهومی در هر اجرا — سد هزینه */
  newslineAiCap: envInt('RESEARCH_NEWSLINE_AI_CAP', 4, 0, 20),
  /** آستانهٔ اهمیت داستان برای ورود به داوری مفهومی (خطوط فقط برای خبرهای مهم می‌سازیم) */
  newslineImportanceMin: envInt('RESEARCH_NEWSLINE_IMPORTANCE_MIN', 40, 0, 100),
  /** پنجرهٔ اتصال عضوهای تازه به خط (ساعت) — بازتر از پنجرهٔ ردیابی */
  newslineJoinWindowHours: envInt('RESEARCH_NEWSLINE_JOIN_WINDOW_HOURS', 96, 6, 480),
  // ── کشف منابع سوشال (خواستهٔ ۲۲ دسامبر: توییتر/تروث‌سوشال/کانال‌های تلگرامی) ──
  /** سقف کاوش سوشال در روز (کانال تلگرام/حساب ایکس/تروث) — ۲۳ دسامبر: ۸→۲۰ برای شاهدِ روزانهٔ همهٔ بذرهای تلگرامی + شاهد‌های سوشالی */
  socialProbes: envInt('RESEARCH_SOCIAL_PROBES', 20, 0, 40),
  /** شمار «روز شاهد» لازم برای ارتقای بذر تلگرامی — خواستهٔ ۲۳ دسامبر: «بعد از ۳ روز شاهد (خودکار)» */
  promoteMinFeedOkDays: envInt('RESEARCH_PROMOTE_MIN_FEED_OK_DAYS', 3, 1, 10),
  // ── هوشمندی اشخاص (خواستهٔ ۲۳ دسامبر): «هر هفته آخرین مسیولیت اشخاص رو رصد کنه و وقتی
  //    اشخاص جدیدی مسئولیت میگیرن به لیست اضافه بشن» — RESEARCH_PERSONS_INTEL=0 خاموش می‌کند ──
  personsIntel: process.env.RESEARCH_PERSONS_INTEL !== '0',
  /** دستهٔ اشخاصِ بررسی‌شده در هر دور هفتگی — پوشش کل فهرست در ~۵ دور برای ۴۱ حساب */
  personsBatch: envInt('RESEARCH_PERSONS_BATCH', 8, 2, 24),
  /** فاصلهٔ حداقلی دورهای بازبینی اشخاص (روز) — ۷ = هفتگی (خواستهٔ کاربر) */
  personsIntelIntervalDays: envInt('RESEARCH_PERSONS_INTERVAL_DAYS', 7, 2, 30),
  /** فایل رجیستری نقش‌ها — خروجی به main کامیت می‌شود (توسط ورک‌فلو) */
  personsRolesFile: process.env.BOT_PERSONS_ROLES_FILE || 'bot/persons-roles.json',
};

// ---------- مدل دادهٔ پایدار (research.json روی شاخهٔ research-state) ----------

/** یک داستان ردیابی‌شده — «چه کسی اول گفت؟» */
export interface ResearchStory {
  key: string;
  /** عنوان نماینده (۱۴۰ نویسهٔ اول متنِ بلندترین عضو) */
  title: string;
  /** متن نمایندهٔ کامل‌تر (تا ۵۰۰ نویسه) — سوخت تطبیق بین‌زبانی با نتایج جست‌وجو */
  matchText?: string;
  /** نخستین گوینده (نام نمایشی) — از زمان، ارجاع، یا سخنرانِ نخست */
  firstSource: string;
  firstAt: string | null;
  /** منشأِ یافته‌شده از ارجاع («به نقل از X») — متمایز از ناشرِ قدیمی‌تر */
  viaAttribution: string | null;
  /** همهٔ منابعی که این داستان را آورده‌اند */
  seenIn: string[];
  /** بین‌المللی است؟ (منبع غیرایرانی/زبان غیرفارسی) — آمار درصد روی این‌ها هم گزارش می‌شود */
  international: boolean;
  /** داستان چندمنبعی/ارجاع‌دار است؟ (نخست‌گوییِ تک‌منبعیِ بی‌ارجاع در آمار نمی‌نشیند) */
  multi: boolean;
  importance: number;
  firstSeenAt: string;
  lastSeenAt: string;
  sampleUrl?: string;
  /** آخرین جست‌وجوی گسترده — هر داستان یک‌بار جست‌وجو می‌شود، نه در هر اجرا */
  wideSearchedAt?: string;
  /** امتیازدهیِ کارنامه فقط یک‌بار در عمر داستان (ضد تورم شمارش در اجراهای بعدی) */
  scoredAt?: string;
  /** منابعی که در کارنامهٔ این داستان حساب شده‌اند — دنباله‌روهای تازه فقط یک‌بار می‌شمارند */
  scoredSources?: string[];
  /** کلید خط خبری مفهومی که این داستان عضو آن است (خواستهٔ ۲۲ دسامبر) */
  lineOf?: string;
  /** آخرین تلاش داوری مفهومی — پسخوردِ ≥۶ ساعت بین تلاش‌ها */
  lineTriedAt?: string;
}

/** کارنامهٔ یک منبع در نقش «گوینده/دنباله‌رو» */
export interface SourceScore {
  /** دفعات نخست‌گویی (منشأ داستان‌های چندمنبعی/ارجاع‌دار) */
  firstCount: number;
  /** دفعات دنباله‌روی (بازنشر داستان موجود) */
  relayCount: number;
  /** دفعاتی که منابع دیگر در ارجاع‌شان به آن اشاره کردند */
  attribCredited: number;
  /** مجموع دقایق عقب‌ماندگی از نخستین گوینده (برای میانگین) */
  lagSumMin: number;
  lagSamples: number;
  lastFirstAt?: string;
}

/** نامزدِ منبع جدید — «زیر نظر» تا ارتقا یا رد */
export interface Candidate {
  name: string;
  domain: string | null;
  /** پلتفرم منبع — rss (پیش‌فرض/دامنه‌محور) یا سوشال: telegram/twitter/truthsocial */
  platform?: 'rss' | 'telegram' | 'twitter' | 'truthsocial';
  /** شناسهٔ سوشال (تلگرام: نام کانال؛ ایکس/تروث: هندل بدون @) — برای دامنه‌ای‌ها null */
  handle?: string | null;
  language: string;
  region?: string;
  feedUrl: string | null;
  feedOk: boolean;
  /** شواهد: ارجاعِ منابع دیگر به آن */
  attribCredited: number;
  /** شواهد: دیده‌شدن در نتایج جست‌وجوی گسترده/متا */
  searchHits: number;
  /** شواهد: نخستین گویندهٔ داستانی در جست‌وجوی بیرونی */
  externalFirsts: number;
  firstSpottedAt: string;
  lastEvidenceAt: string;
  status: 'observing' | 'promoted' | 'rejected';
  promotedAt?: string;
  note?: string;
  /** بذر فهرست‌شده (SEED_SOURCES) — آستانهٔ ارتقای نرم‌تر، اما همان شواهدِ واقعی */
  seeded?: boolean;
  /** شمار شکست آزمایش فید — پس از ۴ شکست، فید شناخته حذف و به کاوش دامنه برمی‌گردد */
  feedFails?: number;
  /** شمار «روزهای شاهد» متمایز که پروب سوشال در هر کدام موفق بوده — شاهد ارتقای بذر تلگرامی (۲۳ دسامبر) */
  feedOkDays?: number;
  /** روزِ آخرین پروب موفق (dateKey) — ضد شمارش چندباره در همان روز */
  feedLastOkDay?: string;
}

export interface StatsDay {
  dateKey: string;
  /** داستان‌های مهمِ آماریِ بازه */
  tracked: number;
  top: Array<{ source: string; n: number; share: number }>;
}

export interface ResearchState {
  version: 1;
  stories: Record<string, ResearchStory>;
  /** خطوط خبری مفهومی — «مفهوم یکسان با ویرایش» (خواستهٔ ۲۲ دسامبر) */
  lines: Record<string, NewsLine>;
  scores: Record<string, SourceScore>;
  candidates: Record<string, Candidate>;
  promotedLog: Array<{ at: string; name: string; domain: string | null; evidence: string }>;
  statsHistory: StatsDay[];
  /** هوشمندی اشخاص — رصد هفتگی مسئولیت‌ها (۲۳ دسامبر) */
  persons?: PersonsIntelState;
  lastProvenanceAt?: string;
  lastDiscoveryDateKey?: string;
  /** نشانگر چرخش پرس‌وجوهای متای روزانه */
  metaCursor: number;
}

/** وضعیت هوشمندی اشخاص — پیوست state پژوهش (شاخهٔ research-state) */
export interface PersonsIntelState {
  /** آخرین دور بازبینی (ISO) — پاسدار فاصلهٔ هفتگی */
  lastRunAt?: string;
  /** نفر بعدی صف بازبینی — چرخش ناموفق‌ها/تازه‌ها را عادلانه می‌کند */
  cursor?: number;
  /** تغییرات ثبت‌شده — آخرین ۴۰ مورد */
  log?: Array<{ at: string; handle: string; fromRole: string; toRole: string; status: PersonRoleStatus; evidence?: string; tweetAdded?: boolean }>;
}

export function emptyResearchState(): ResearchState {
  return { version: 1, stories: {}, lines: {}, scores: {}, candidates: {}, promotedLog: [], statsHistory: [], metaCursor: 0 };
}

// ---------- ثبت ارجاعی — «به نقل از…» (خالص) ----------

export interface AttributionHit {
  /** نام نمایشی (فارسی برای رسانه‌های شناخته) */
  outlet: string;
  /** معادل لاتین — برای تطبیق با منابع ربات */
  outletEn?: string;
  /** دامنهٔ مرجع (اگر شناخته) — برای پلِ نامزد کشف‌شده */
  domain?: string;
  known: boolean;
  /** عبارت خام گرفته‌شده — برای نامزدهای ناشناخته */
  raw: string;
}

/** رسانه‌های مرجع — نام فارسی/لاتین + دامنه؛ گسترشِ OUTLETS در news-intake (خواستهٔ ۸ دسامبر:
 *  منابع «موثق و غیرموثق هر دو» — تبعیض با شواهد رفتاری پس از ورود، نه سانسورِ ورودی) */
const RESEARCH_OUTLETS: Array<{ re: RegExp; fa: string; en: string; domain: string }> = [
  { re: /بلومبرگ|bloomberg/i, fa: 'بلومبرگ', en: 'Bloomberg', domain: 'bloomberg.com' },
  { re: /رویترز|روترز|reuters/i, fa: 'رویترز', en: 'Reuters', domain: 'reuters.com' },
  { re: /آسوشیتد[\s\u200c]*پرس|آسوسیتد[\s\u200c]*پرس|خبرگزاری[\s\u200c]*AP|AP\s*News|apnews|associated\s*press/i, fa: 'آسوشیتدپرس', en: 'AP News', domain: 'apnews.com' },
  { re: /اف[\s\u200c]*پ|فرانسه[\s\u200c]*پرس|\bAFP\b|agence\s*france[\s-]*presse/i, fa: 'فرانس‌پرس', en: 'AFP', domain: 'afp.com' },
  { re: /الجزیره|al[\s-]*jazeera/i, fa: 'الجزیره', en: 'Al Jazeera', domain: 'aljazeera.com' },
  { re: /سی[\s\u200c]*ان[\s\u200c]*ان|\bCNN\b/i, fa: 'سی‌ان‌ان', en: 'CNN', domain: 'cnn.com' },
  { re: /بی[\s\u200c]*بی[\s\u200c]*سی|\bBBC\b/i, fa: 'بی‌بی‌سی', en: 'BBC', domain: 'bbc.com' },
  { re: /واشنگتن[\s\u200c]*پست|washington\s*post/i, fa: 'واشنگتن‌پست', en: 'Washington Post', domain: 'washingtonpost.com' },
  { re: /نیویورک[\s\u200c]*تایمز|new\s*york\s*times|\bNYT\b/i, fa: 'نیویورک‌تایمز', en: 'New York Times', domain: 'nytimes.com' },
  { re: /وال[\s\u200c]*استریت|wall\s*street\s*journal|\bWSJ\b/i, fa: 'وال‌استریت‌ژورنال', en: 'Wall Street Journal', domain: 'wsj.com' },
  { re: /فایننشل[\s\u200c]*تایمز|financial\s*times|\bFT\b/i, fa: 'فایننشل‌تایمز', en: 'Financial Times', domain: 'ft.com' },
  { re: /اسکای[\s\u200c]*نیوز|sky\s*news/i, fa: 'اسکای‌نیوز', en: 'Sky News', domain: 'sky.com' },
  { re: /راشا[\s\u200c]*تودی|\bRT\b|russia\s*today/i, fa: 'راشاتودی', en: 'RT', domain: 'rt.com' },
  { re: /فرانسه[\s\u200c]*۲۴|فرانس[\s\u200c]*۲۴|france\s*24/i, fa: 'فرانس۲۴', en: 'France 24', domain: 'france24.com' },
  { re: /دویچه[\s\u200c]*وله|\bDW\b|deutsche[\s-]*welle/i, fa: 'دویچه‌وله', en: 'DW', domain: 'dw.com' },
  { re: /گاردین|guardian/i, fa: 'گاردین', en: 'The Guardian', domain: 'theguardian.com' },
  { re: /تلگراف|telegraph/i, fa: 'تلگراف', en: 'The Telegraph', domain: 'telegraph.co.uk' },
  { re: /ایندیپندنت|independent/i, fa: 'ایندیپندنت', en: 'The Independent', domain: 'independent.co.uk' },
  { re: /اکسایوس|axios/i, fa: 'اکسایوس', en: 'Axios', domain: 'axios.com' },
  { re: /هاآرتس|haaretz/i, fa: 'هاآرتس', en: 'Haaretz', domain: 'haaretz.com' },
  { re: /تایمز[\s\u200c]*اسرائیل|times\s*of\s*israel/i, fa: 'تایمزاسرائیل', en: 'Times of Israel', domain: 'timesofisrael.com' },
  { re: /جروزالم|اورشلیم[\s\u200c]*پست|jerusalem\s*post/i, fa: 'جروزالم‌پست', en: 'Jerusalem Post', domain: 'jpost.com' },
  { re: /العربیة|al[\s-]*arabiya/i, fa: 'العربیه', en: 'Al Arabiya', domain: 'alarabiya.net' },
  { re: /\bTASS\b|\bتاس\b/i, fa: 'تاس', en: 'TASS', domain: 'tass.com' },
  { re: /شین[\s\u200c]*هوا|xinhua/i, fa: 'شین‌هوا', en: 'Xinhua', domain: 'xinhuanet.com' },
  { re: /اینترفکس|interfax/i, fa: 'اینترفکس', en: 'Interfax', domain: 'interfax.com' },
  { re: /کیودو|kyodo/i, fa: 'کیودو', en: 'Kyodo News', domain: 'kyodonews.net' },
  { re: /ان[\s\u200c]*بی[\s\u200c]*سی|\bNBC\b/i, fa: 'ان‌بی‌سی', en: 'NBC News', domain: 'nbcnews.com' },
  { re: /سی[\s\u200c]*بی[\s\u200c]*اس|\bCBS\b/i, fa: 'سی‌بی‌اس', en: 'CBS News', domain: 'cbsnews.com' },
  { re: /فاکس[\s\u200c]*نیوز|fox\s*news/i, fa: 'فاکس‌نیوز', en: 'Fox News', domain: 'foxnews.com' },
  // — ایرانی (خبرگزاری‌ها) —
  { re: /ایرنا|irna/i, fa: 'ایرنا', en: 'IRNA', domain: 'irna.ir' },
  { re: /ایسنا|isna/i, fa: 'ایسنا', en: 'ISNA', domain: 'isna.ir' },
  { re: /تسنیم|tasnim/i, fa: 'تسنیم', en: 'Tasnim', domain: 'tasnimnews.com' },
  { re: /خبرگزاری[\s\u200c]*مهر|mehrnews/i, fa: 'مهر', en: 'Mehr', domain: 'mehrnews.com' },
  { re: /خبرگزاری[\s\u200c]*فارس|fars\s*news/i, fa: 'فارس', en: 'Fars News', domain: 'farsnews.ir' },
  { re: /ایلنا|ilna/i, fa: 'ایلنا', en: 'ILNA', domain: 'ilna.news' },
  { re: /باشگاه[\s\u200c]*خبرنگاران/i, fa: 'باشگاه خبرنگاران', en: 'YJC', domain: 'yjc.news' },
  // — بین‌المللیِ فارسی‌زبان (موثق و غیرموثق، هر دو — خواستهٔ صریح کاربر) —
  { re: /رادیو[\s\u200c]*فردا|radio\s*farda/i, fa: 'رادیو فردا', en: 'Radio Farda', domain: 'radiofarda.com' },
  { re: /بی[\s\u200c]*بی[\s\u200c]*سی[\s\u200c]*فارسی/i, fa: 'بی‌بی‌سی فارسی', en: 'BBC Persian', domain: 'bbc.com' },
  { re: /ایران[\s\u200c]*اینترنشنال|iran\s*international/i, fa: 'ایران اینترنشنال', en: 'Iran Intl', domain: 'iranintl.com' },
  { re: /رادیو[\s\u200c]*زمان|radio\s*zamaneh/i, fa: 'رادیو زمان', en: 'Radio Zamaneh', domain: 'radiozamaneh.com' },
];

/** نشان‌های ارجاع فارسی/انگلیسی — قبل از نامِ رسانه می‌آیند */
const ATTRIB_FA_RE = /به[\s\u200c]*(?:نقل|گزارش|گفته|استناد|اعلام)[\s\u200c]*(?:از|به)?[\s\u200c]+([\u0600-\u06FF\u200c0-9][^،؛.!؟?\n]{2,48})/g;
const ATTRIB_EN_RE = /\b(?:according\s+to|citing|reported\s+by)\s+(?:(?:the)\s+)?((?:[A-Z][\w.'’-]*\s?){1,4})/gi;

/** واژه‌های پُرتی که نباید در نامِ گرفته‌شده بمانند */
const NAME_TAIL_STOP = /[\s\u200c]*(?:گفت|گفته|اعلام|گزارش|رسید|کرد|کردند|شد|است|بود|و|را|که|در|به|از|با|برای|آورده|نوشت|افزود|تصریح|اشاره|تأکید)[\s\u200c]*$/;

/** استخراج همهٔ ارجاع‌های «به نقل از X» / "citing X" از یک متن — خالص.
 *  اولویت: رسانهٔ شناخته (رژستری)؛ نامِ ناشناخته فقط با پاک‌سازی محافظه‌کارانه می‌ماند. */
export function extractAttributions(text: string): AttributionHit[] {
  const out: AttributionHit[] = [];
  const seen = new Set<string>();
  const push = (h: AttributionHit) => {
    if (!h || seen.has(h.outlet)) return;
    seen.add(h.outlet);
    out.push(h);
  };
  const t = (text || '').replace(/[\u200f\u200e]/g, ' ');
  for (const m of t.matchAll(ATTRIB_FA_RE)) {
    const raw = (m[1] || '').trim();
    const known = RESEARCH_OUTLETS.find((o) => o.re.test(raw));
    if (known) {
      push({ outlet: known.fa, outletEn: known.en, domain: known.domain, known: true, raw });
    } else {
      // نامِ ناشناخته — پاک‌سازی: حداکثر ۴ واژه، بدون واژه‌های دُم
      let name = raw.replace(NAME_TAIL_STOP, '').trim();
      const words = name.split(/[\s\u200c]+/).filter(Boolean).slice(0, 4);
      name = words.join('\u200c');
      if (name.replace(/[\u200c\s]/g, '').length >= 3) {
        push({ outlet: name, known: false, raw });
      }
    }
  }
  for (const m of t.matchAll(ATTRIB_EN_RE)) {
    const raw = (m[1] || '').trim();
    const known = RESEARCH_OUTLETS.find((o) => new RegExp(`\\b${o.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(raw));
    if (known) {
      push({ outlet: known.fa, outletEn: known.en, domain: known.domain, known: true, raw });
    } else if (/^[A-Z]/.test(raw) && raw.replace(/\s/g, '').length >= 3) {
      push({ outlet: raw.trim(), known: false, raw });
    }
  }
  return out;
}

/** آیا متن با بیانیه/توییتِ شخصِ توییت‌زننده آغاز می‌شود؟ («ترامپ: …»، «نتانیاهو: …»)
 *  — نخستین گویندهٔ چنین خبری خودِ شخص است (آمار «توییت‌زننده» همین‌جا ساخته می‌شود) */
const KNOWN_VOICES: Array<[RegExp, string]> = [
  [/ترامپ|trump/i, 'ترامپ'],
  [/خامنه[\s\u200c]*ای/, 'رهبری'],
  [/پزشکیان|pezeshkian/i, 'پزشکیان'],
  [/قالی[\s\u200c]*باف|qalibaf/i, 'قالیباف'],
  [/عراقچی|araghchi/i, 'عراقچی'],
  [/نتانی[\s\u200c]*اهو|netanyahu/i, 'نتانیاهو'],
  [/هرتسوغ|herzog/i, 'هرتسوغ'],
  [/پمپئو|pompeo/i, 'پمپئو'],
  [/روبیو|rubio/i, 'روبیو'],
  [/لاوروف|lavrov/i, 'لاوروف'],
  [/پوتین|putin/i, 'پوتین'],
  [/شی[\s\u200c]*جین[\s\u200c]*پینگ|jinping/i, 'شی‌جین‌پینگ'],
  [/اردوغان|erdogan/i, 'اردوغان'],
];

/** سخنرانِ نخستِ متن — فقط اگر در ۹۰ نویسهٔ آغاز، نامِ شناخته + جداکنندهٔ بیانیه باشد */
export function voiceLeadOf(text: string): string | null {
  const head = (text || '').slice(0, 90).replace(/[\u200f\u200e]/g, '');
  for (const [re, name] of KNOWN_VOICES) {
    const m = head.match(re);
    if (m && m.index !== undefined && m.index < 60) {
      const after = head.slice(m.index, m.index + name.length + 10);
      if (/[:：]/.test(after) || /در[\s\u200c]*(?:توییتی|توئیتی|بیانیه)/.test(head)) return name;
    }
  }
  return null;
}

// ---------- داوری «نخستین گوینده» (خالص) ----------

export interface StoryMember {
  source: string;
  text: string;
  /** مُهر زمان (epoch ms) — اعضای ورودی باید مُهر داشته باشند (پیش‌شرط ردیابی) */
  at: number;
}

export interface FirstVerdict {
  first: string | null;
  firstAt: number | null;
  /** منشأ از ارجاع — «به نقل از X»؛ ناشرِ قدیمی، دنباله‌روی X است */
  viaAttribution: string | null;
  /** قدیمی‌ترین ناشر (اگر ارجاع بود: دنباله‌رو) */
  earliestPublisher: string | null;
  /** سخنرانِ نخست (توییت‌زننده/بیانیه) */
  voice: string | null;
  /** داستان چندمنبعی/ارجاع‌دار است؟ (تک‌منبعیِ بی‌ارجاع = بدون داوری در آمار) */
  multi: boolean;
}

/** داوریِ نخستین گویندهٔ یک داستان — اولویت: سخنرانِ نخست > ارجاعِ ناشرِ قدیمی > قدیمی‌ترین مُهر.
 *  خالص و قطعی (بدون شبکه/مدل — الگوی ریپو). */
export function firstSourceOf(members: StoryMember[]): FirstVerdict {
  const out: FirstVerdict = { first: null, firstAt: null, viaAttribution: null, earliestPublisher: null, voice: null, multi: false };
  const ts = members.filter((m) => m && m.source && Number.isFinite(m.at)).sort((a, b) => a.at - b.at);
  if (ts.length === 0) return out;
  const earliest = ts[0];
  out.earliestPublisher = earliest.source;
  out.firstAt = earliest.at;
  // ۱) سخنران نخست — خبر با بیانیهٔ شخص آغاز می‌شود؛ شخص (توییت‌زننده) منشأ است
  const voice = voiceLeadOf(earliest.text);
  if (voice) {
    out.voice = voice;
    out.first = `${voice} (بیانیه/توییت)`;
    out.multi = true; // منشأ با قطعیت شناسایی شد — بیانیهٔ خودِ شخص است
    return out;
  }
  // ۲) ارجاعِ ناشرِ قدیمی — «به نقل از X» یعنی X منشأ است و قدیمی‌ترین ناشر، دنباله‌رو
  for (const hit of extractAttributions(earliest.text)) {
    if (hit.outlet === earliest.source) continue;
    out.viaAttribution = hit.outlet;
    out.first = hit.outlet;
    out.multi = true; // منشأ با ارجاع شناسایی شد
    return out;
  }
  // ۳) قدیمی‌ترین مُهر — نخست‌گویی فقط با تأییدِ دومنبعی در آمار می‌نشیند؛
  //    تک‌منبعیِ بی‌ارجاع ثبت می‌شود اما first=null (نمی‌توان «اول گفت» را قطعی داوری کرد)
  out.multi = ts.length >= 2;
  if (out.multi) out.first = earliest.source;
  return out;
}

/** اعمال داوری به کارنامهٔ منابع — خالص (جهش درون رکورد)؛ تأخیر فقط تا ۱۲ ساعت معتبر است */
export function applyVerdictToScores(
  scores: Record<string, SourceScore>,
  verdict: FirstVerdict,
  members: StoryMember[],
  nowIso: string,
): void {
  if (!verdict.first || !verdict.firstAt) return;
  const bump = (name: string): SourceScore => {
    const k = name || '?';
    if (!scores[k]) scores[k] = { firstCount: 0, relayCount: 0, attribCredited: 0, lagSumMin: 0, lagSamples: 0 };
    return scores[k];
  };
  if (verdict.viaAttribution) {
    const origin = bump(verdict.viaAttribution);
    origin.firstCount += 1;
    origin.attribCredited += 1;
    origin.lastFirstAt = nowIso;
    if (verdict.earliestPublisher && verdict.earliestPublisher !== verdict.viaAttribution) {
      bump(verdict.earliestPublisher).relayCount += 1;
    }
  } else {
    const first = bump(verdict.first);
    first.firstCount += 1;
    first.lastFirstAt = nowIso;
  }
  // دنباله‌روهای بعدی + نمونه‌های تأخیر
  for (const m of members) {
    if (!m.source) continue;
    if (verdict.viaAttribution ? m.source === verdict.earliestPublisher : m.source === verdict.first) continue;
    const relay = bump(m.source);
    relay.relayCount += 1;
    const lagMin = (m.at - verdict.firstAt) / 60_000;
    if (lagMin >= 1 && lagMin <= 720) {
      relay.lagSumMin += lagMin;
      relay.lagSamples += 1;
    }
  }
  // ارجاع‌های ثانویهٔ بقیهٔ اعضا — «همه به رویترز ارجاع داده‌اند» حتی اگر نخستین ناشر دیگری بود
  // (منشأِ ارجاعی بالاتر شمرده شد؛ تکرارش اینجا نمی‌آید — ضد شمارش دوباره)
  for (const m of members) {
    for (const hit of extractAttributions(m.text)) {
      if (!hit.known) continue;
      if (hit.outlet === m.source || hit.outlet === verdict.first || hit.outlet === verdict.viaAttribution) continue;
      bump(hit.outlet).attribCredited += 1;
    }
  }
}

/** شمارش دنباله‌روهای تازه — منابعی که بعداً به داستانِ ازقبل‌حساب‌شده پیوسته‌اند؛ فقط یک‌بار هر منبع (خالص) */
export function applyLateMembersToScores(
  scores: Record<string, SourceScore>,
  story: { firstSource: string; firstAt: string | null },
  members: StoryMember[],
): void {
  const firstAtMs = story.firstAt ? Date.parse(story.firstAt) : null;
  if (!firstAtMs) return;
  for (const m of members) {
    if (!m.source || m.source === story.firstSource) continue;
    if (!scores[m.source]) scores[m.source] = { firstCount: 0, relayCount: 0, attribCredited: 0, lagSumMin: 0, lagSamples: 0 };
    scores[m.source].relayCount += 1;
    const lagMin = (m.at - firstAtMs) / 60_000;
    if (lagMin >= 1 && lagMin <= 720) {
      scores[m.source].lagSumMin += lagMin;
      scores[m.source].lagSamples += 1;
    }
  }
}

/** بازگشتِ امتیاز نخست‌گویی هنگام تغییر منشأ (مثلاً با مُهر کهنه‌تر در جست‌وجوی گسترده) — خالص */
export function reassignFirstSource(
  scores: Record<string, SourceScore>,
  prevFirst: string | undefined,
  newFirst: string,
  nowIso: string,
): void {
  if (prevFirst && prevFirst !== newFirst) {
    const old = scores[prevFirst];
    if (old && old.firstCount > 0) old.firstCount -= 1;
  }
  if (!scores[newFirst]) scores[newFirst] = { firstCount: 0, relayCount: 0, attribCredited: 0, lagSumMin: 0, lagSamples: 0 };
  scores[newFirst].firstCount += 1;
  scores[newFirst].lastFirstAt = nowIso;
}

// ---------- ارجاع‌یابی سوشال — کانال تلگرام / حساب ایکس / تروث‌سوشال (خالص) ----------

/** ارجاع سوشالِ کاویده از متن خبر — خواستهٔ ۲۲ دسامبر: سرشاخه‌های توییتر/تروث‌سوشال/
 *  کانال‌های تلگرامی از دل خودِ اخبار و پیوندهایشان استخراج شوند */
export interface SocialRef {
  platform: 'telegram' | 'twitter' | 'truthsocial';
  /** شناسهٔ پاک — کانال تلگرام / هندل ایکس و تروث بدون @ */
  handle: string;
  /** مسیر یافتن: پیوند مستقیم یا اشارهٔ متنی */
  via: 'link' | 'mention';
}

/** مسیرهای غیرکانالی t.me — پیشوندِ s (پیش‌نمایش)، joinchat، share و… هرگز کانال نیستند */
const TG_LINK_PATH_BLOCK = new Set(['s', 'joinchat', 'share', 'addstickers', 'addemoji', 'login', 'proxy', 'socks', 'vpn', 'iv', 'addtheme']);
/** مسیرهای غیرحسابی x/twitter — intent/hashtag/search و… حساب نیستند */
const TW_LINK_PATH_BLOCK = new Set(['i', 'intent', 'search', 'hashtag', 'explore', 'share', 'home', 'login', 'signup', 'settings', 'messages', 'compose', 'notifications']);

const TG_LINK_RE = /(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\/([A-Za-z0-9_]{3,32})\b/g;
const TW_LINK_RE = /(?:https?:\/\/)?(?:www\.)?(?:twitter\.com|x\.com)\/([A-Za-z0-9_]{2,15})\b/g;
const TS_LINK_RE = /(?:https?:\/\/)?(?:www\.)?truthsocial\.com\/(?:users\/)?@?([A-Za-z0-9_.-]{2,30})\b/g;

/** اشاره‌های متنی: «@X در تلگرام» → تلگرام؛ «کانال تلگرامی @X» → تلگرام؛ «@X در توییتر/ایکس»
 *  → ایکس؛ «@X در تروث‌سوشال» → تروث. هندلِ لاتین لازم است (خالص) */
const TG_MENTION_RE = /@([A-Za-z][A-Za-z0-9_]{2,14})[\s\u200c]*(?:در|تو)?[\s\u200c]*(?:تلگرام)/g;
const TG_MENTION_RE2 = /کانال[\s\u200c]*تلگرام[\s\u200c]*ی?[\s\u200c]*@?([A-Za-z][A-Za-z0-9_]{2,14})/g;
const TW_MENTION_RE = /@([A-Za-z][A-Za-z0-9_]{2,14})[\s\u200c]*(?:در|تو)?[\s\u200c]*(?:توییتر|توئیتر|ایکس|twitter)/gi;
const TS_MENTION_RE = /@([A-Za-z][A-Za-z0-9_]{2,14})[\s\u200c]*(?:در|تو)?[\s\u200c]*(?:تروث[\s\u200c]*سوشال|truth[\s]*social)/gi;

/** استخراج همهٔ ارجاع‌های سوشال از متن — پیوندها + اشاره‌های متنیِ بدون‌ابهام؛
 *  اشاره‌های @ لاتینِ بدون زمینه (تلگرام/ایکس) نادیده می‌مانند (نویز). خالص. */
export function extractSocialRefs(text: string): SocialRef[] {
  const out: SocialRef[] = [];
  const seen = new Set<string>();
  const push = (platform: SocialRef['platform'], handle: string, via: SocialRef['via']) => {
    const h = (handle || '').toLowerCase();
    if (!h) return;
    const k = `${platform}:${h}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ platform, handle: h, via });
  };
  const t = (text || '').replace(/[\u200f\u200e]/g, ' ');
  for (const m of t.matchAll(TG_LINK_RE)) {
    if (TG_LINK_PATH_BLOCK.has(m[1].toLowerCase())) continue;
    push('telegram', m[1], 'link');
  }
  for (const m of t.matchAll(TW_LINK_RE)) {
    if (TW_LINK_PATH_BLOCK.has(m[1].toLowerCase())) continue;
    push('twitter', m[1], 'link');
  }
  for (const m of t.matchAll(TS_LINK_RE)) push('truthsocial', m[1], 'link');
  for (const re of [TG_MENTION_RE, TG_MENTION_RE2]) {
    for (const m of t.matchAll(re)) push('telegram', m[1], 'mention');
  }
  for (const m of t.matchAll(TW_MENTION_RE)) push('twitter', m[1], 'mention');
  for (const m of t.matchAll(TS_MENTION_RE)) push('truthsocial', m[1], 'mention');
  return out;
}

/** کلید پایدار داستان — همان titleKey ربات (هش عنوانِ نرمال‌شده) */
export function storyKeyOf(text: string): string {
  return makeIds({ content: text }).titleKey;
}

/** عنوان نمایشی داستان — ۱۴۰ نویسهٔ اول، تک‌خطی */
export function storyTitleOf(text: string): string {
  return (text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

/** آیا متنِ تازه به داستانِ موجود می‌خورد؟ — همان معناشناسیِ تجمیع‌کنندهٔ ربات
 *  (isDuplicateText با پل انکری) تا «همان داستان» در ردیابی و خوشه‌بندی یکی تعریف شود */
export function matchesStory(textTokens: Set<string>, story: ResearchStory): boolean {
  if (!story?.title) return false;
  return isDuplicateText(textTokens, tokensFa(story.title), { strong: 0.55 });
}

/** یافتن داستانِ موجودِ همان رویداد در پنجرهٔ اخیر — خالص؛ توکنِ متن یک‌بار ساخته می‌شود */
export function findExistingStory(
  stories: Record<string, ResearchStory>,
  text: string,
  sinceMs: number,
): ResearchStory | null {
  const T = tokensFa(text);
  let best: ResearchStory | null = null;
  for (const s of Object.values(stories)) {
    const last = Date.parse(s.lastSeenAt || '');
    if (!Number.isFinite(last) || last < sinceMs) continue;
    if (matchesStory(T, s)) {
      if (!best || last > Date.parse(best.lastSeenAt)) best = s;
    }
  }
  return best;
}

/** هرس داستان‌ها — سقف تعداد + عمر ۳۰ روز (کلید پژوهش می‌ماند، فقط کهنسال‌ها می‌روند) */
export function trimStories(stories: Record<string, ResearchStory>, cap: number, maxAgeMs: number, now: number): void {
  const cutoff = now - maxAgeMs;
  for (const [k, s] of Object.entries(stories)) {
    const last = Date.parse(s.lastSeenAt || '');
    if (!Number.isFinite(last) || last < cutoff) delete stories[k];
  }
  const keys = Object.keys(stories);
  if (keys.length <= cap) return;
  keys
    .map((k) => [k, Date.parse(stories[k].lastSeenAt || '')] as const)
    .sort((a, b) => a[1] - b[1])
    .slice(0, keys.length - cap)
    .forEach(([k]) => delete stories[k]);
}

// ---------- جست‌وجوی گستردهٔ گوگل‌نیوز (خالص: ساخت پرس‌وجو + پارس) ----------

/** واژه‌های عام خبری — برای «شناسایی داستان» بی‌ارزشند و پرس‌وجوی گوگل را منحرف می‌کنند
 *  («درباره»، «انتخاب»، «آمادگی»…)؛ شناسهٔ داستان «اسم‌ها» هستند نه واژه‌های عمومی */
const QUERY_FILLER = new Set([
  'درباره', 'تغییرات', 'گزارش', 'رسانه', 'رسانهها', 'امروز', 'دیروز', 'واکنش', 'هشدار',
  'تهدید', 'ادعا', 'نشست', 'جلسه', 'تصمیم', 'پایان', 'آغاز', 'اعلام', 'انتخاب', 'امادگی',
  'آمادگی', 'افزود', 'اشاره', 'تاکید', 'تأکید', 'بیان', 'سخن', 'اظهار', 'شرح', 'بررسی',
  'چرا', 'چگونه', 'مورد', 'میلیون', 'میلیارد', 'دلار', 'نفر', 'تنها', 'بزرگ', 'جدید',
  'دونالد', 'مشاور', 'دبیر', 'رئیس', 'رییس', 'معاون', 'سخنگو',
]);

/** پاک‌سازی نقطه‌گذاریِ بلوکِ عربی از توکن — «عربستان؛» → «عربستان» (توکنایزر مشترک ربات
 *  آن را نگه می‌دارد چون در بازهٔ یونیکدِ عربی است؛ گوگل با «؛» نتیجه‌ای نمی‌دهد) */
function cleanQueryToken(t: string): string {
  return t.replace(/[\u060C\u061A\u061B\u061F\u0640\u06D4]/g, '');
}

/** موضوع‌های بسیار پُرتکرار — کمترین شناسایی‌بخشی را دارند؛ در پرس‌وجو عقب می‌افتند تا
 *  تک‌واژهٔ سقوط‌یافته (نردبان تخریب) همیشه شناسهٔ متمایز باشد (شمخانی نه امریکا) */
const COMMON_TOPICS = new Set([
  'امریکا', 'آمریکا', 'ایران', 'اسرائیل', 'تهران', 'واشنگتن', 'روسیه', 'چین', 'جنگ', 'خبر',
  'دنیا', 'مردم', 'کشور', 'حکومت', 'دولت', 'رژیم', 'بازار', 'قیمت', 'سیاسی', 'نظامی', 'امنیت',
]);

/** پرس‌وجوی گوگل‌نیوز از شناسه‌های داستان — اولویت: نام لاتین → عدد شناسه → بلندترین
 *  واژهٔ فارسیِ غیرعمومی؛ سقف ۴ واژه (زنجیرهٔ طولانی AND در گوگل‌نیوز بی‌نتیجه می‌شود) */
export function buildSearchQuery(title: string, maxTerms = 4): string {
  const raw = [...tokensFa(title || '')].map(cleanQueryToken).filter((t) => t.length >= 4 && !QUERY_FILLER.has(t));
  const latin = raw.filter((t) => /^[a-z]/.test(t)).sort((a, b) => b.length - a.length);
  const nums = raw.filter((t) => !/^[a-z]/.test(t) && /^\d{3,}$/.test(t));
  // فارسی: واژه‌های متمایز جلوتر از موضوع‌های پُرتکرار — تک‌واژهٔ سقوطی، شناسهٔ خوب می‌شود
  const faAll = raw.filter((t) => !/^[a-z]/.test(t) && !/^\d+$/.test(t)).sort((a, b) => b.length - a.length);
  const faRare = faAll.filter((t) => !COMMON_TOPICS.has(t));
  const faCommon = faAll.filter((t) => COMMON_TOPICS.has(t));
  const out = [...latin.slice(0, 2), ...nums.slice(0, 1), ...faRare, ...faCommon];
  return [...new Set(out)].slice(0, maxTerms).join(' ');
}

export function googleNewsSearchUrl(query: string, lang: string): string {
  const u = new URL('https://news.google.com/rss/search');
  u.searchParams.set('q', query);
  if (lang === 'fa') {
    u.searchParams.set('hl', 'fa');
    u.searchParams.set('gl', 'IR');
    u.searchParams.set('ceid', 'IR:fa');
  } else {
    u.searchParams.set('hl', 'en');
    u.searchParams.set('gl', 'US');
    u.searchParams.set('ceid', 'US:en');
  }
  return u.toString();
}

export interface NewsSearchHit {
  title: string;
  domain: string;
  outletName: string;
  at: number | null;
  link?: string;
}

/** دامنهٔ نرمال — www./edition./m. پیشوندها حذف (طبق نتایج واقعی: edition.cnn.com → cnn.com) */
export function normalizeDomain(host: string): string {
  return (host || '').toLowerCase().replace(/^www\./, '').replace(/^(edition|m|mobile)\./, '').trim();
}

/** پرس‌وجوهای متای روزانه — کشف منابع جدید (چرخشی با metaCursor) */
export const META_QUERIES: Array<{ q: string; lang: string; region: string }> = [
  { q: 'خبرگزاری ایران اخبار', lang: 'fa', region: 'ایران' },
  { q: 'اخبار فوری ایران', lang: 'fa', region: 'ایران' },
  { q: 'خبرگزاری فارسی بین المللی', lang: 'fa', region: 'بین‌الملل' },
  { q: 'خبرگزاری اقتصادی ایران', lang: 'fa', region: 'ایران' },
  { q: 'اخبار تهران امروز', lang: 'fa', region: 'ایران' },
  { q: 'Iran breaking news', lang: 'en', region: 'بین‌الملل' },
  { q: 'Iran military news', lang: 'en', region: 'بین‌الملل' },
  { q: 'Strait of Hormuz news', lang: 'en', region: 'بین‌الملل' },
  { q: 'Iran Israel war news', lang: 'en', region: 'بین‌الملل' },
  { q: 'أخبار إيران', lang: 'ar', region: 'بین‌الملل' },
  { q: 'أخبار الخليج اليوم', lang: 'ar', region: 'بین‌الملل' },
  // پوشش جهانیِ پهن‌تر — منابع سراسر جهان برای «چه کسی اول گفت؟»
  { q: 'Middle East breaking news', lang: 'en', region: 'بین‌الملل' },
  { q: 'world news today', lang: 'en', region: 'بین‌الملل' },
  { q: 'Iran nuclear program news', lang: 'en', region: 'بین‌الملل' },
  { q: 'Russia Ukraine war news', lang: 'en', region: 'بین‌الملل' },
];

/**
 * بذر منابع شناخته‌شده — خبرگزاری‌ها/شبکه‌های خبری/سایت‌های خبری سراسر جهان و داخل ایران
 * (خواستهٔ کاربر ۱۲ دسامبر ۲۰۲۶: پوشش جهانی + ایران برای «چه کسی اول گفت؟»).
 *
 * منطق: هر رسانهٔ شناخته‌شده‌ای که هنوز منبعِ ربات نیست، به‌عنوان «نامزد بذر» وارد صف پژوهش
 * می‌شود و با همان شواهدِ واقعی (ارجاع/جست‌وجو/نخست‌گویی بیرونی) زیر نظر می‌رود. ارتقا به
 * منابع ربات فقط با پنج شرطِ ارتقا (فیدِ سالمِ آزموده‌شده + آستانهٔ امتیاز بذر + ۳ روز
 * مشاهده + سقف‌ها) — هیچ بذری مستقیم به موتور اصلی نمی‌رود.
 *
 * feedUrl فقط برای فیدهای آزموده‌شدهٔ محلی (۱۲ دسامبر) هاردکد شده؛ بقیه با کاوشِ خودکار
 * (probeDomainFeed) روی رانر پیدا می‌شوند. بذری که هرگز فید سالم پیدا نکند هرگز ارتقا
 * نمی‌گیرد و پس از ۳۰ روز از صف بیرون می‌آید.
 */
export interface SeedSource {
  name: string;
  domain: string;
  language: 'fa' | 'en' | 'ar' | 'he';
  region: string;
  kind: 'خبرگزاری' | 'شبکهٔ خبری' | 'سایت خبری';
  /** فید آزموده‌شده — اگر نبود، رانر خودش کاوش می‌کند */
  feedUrl?: string;
}

export const SEED_SOURCES: SeedSource[] = [
  // ───────── ایران — خبرگزاری‌ها و سایت‌های خبری (غیرِ تکراری با ۸۰ منبع فعلی) ─────────
  { name: 'تسنیم', domain: 'tasnimnews.com', language: 'fa', region: 'ایران', kind: 'خبرگزاری' },
  { name: 'تابناک', domain: 'tabnak.ir', language: 'fa', region: 'ایران', kind: 'سایت خبری', feedUrl: 'https://www.tabnak.ir/fa/rss' },
  { name: 'میزان', domain: 'mizanonline.ir', language: 'fa', region: 'ایران', kind: 'خبرگزاری', feedUrl: 'https://www.mizanonline.ir/fa/rss/allnews' },
  { name: 'خبرگزاری صدا و سیما', domain: 'iribnews.ir', language: 'fa', region: 'ایران', kind: 'خبرگزاری', feedUrl: 'https://www.iribnews.ir/fa/rss/allnews' },
  { name: 'جماران', domain: 'jamaran.ir', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'فرارو', domain: 'fararu.com', language: 'fa', region: 'ایران', kind: 'سایت خبری', feedUrl: 'https://www.fararu.com/fa/rss' },
  { name: 'نسیما', domain: 'nasimonline.ir', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'اقتصادنیوز', domain: 'eghtesadnews.com', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'بولتن‌نیوز', domain: 'bultannews.com', language: 'fa', region: 'ایران', kind: 'سایت خبری', feedUrl: 'https://www.bultannews.com/fa/rss/allnews' },
  { name: 'حوزه‌نیوز', domain: 'hawzahnews.com', language: 'fa', region: 'ایران', kind: 'سایت خبری', feedUrl: 'https://www.hawzahnews.com/fa/rss' },
  { name: 'خراسان', domain: 'khorasannews.com', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'سیاست‌روز', domain: 'siasatrooz.com', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'پارسینه', domain: 'parsine.com', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'مردم‌سالاری', domain: 'mardomsalari.com', language: 'fa', region: 'ایران', kind: 'سایت خبری' },
  { name: 'تهران‌تایمز', domain: 'tehrantimes.com', language: 'en', region: 'ایران', kind: 'سایت خبری', feedUrl: 'https://www.tehrantimes.com/rss' },
  { name: 'ایران‌دیلی', domain: 'irandaily.ir', language: 'en', region: 'ایران', kind: 'سایت خبری' },
  { name: 'ایفپی‌نیوز', domain: 'ifpnews.com', language: 'en', region: 'ایران', kind: 'سایت خبری' },
  { name: 'ایران‌فرانت‌پیج', domain: 'iranfrontpage.com', language: 'en', region: 'ایران', kind: 'سایت خبری' },
  { name: 'العالم', domain: 'alalam.ir', language: 'ar', region: 'ایران', kind: 'شبکهٔ خبری' },
  { name: 'ایران‌پرس', domain: 'iranpress.com', language: 'en', region: 'ایران', kind: 'خبرگزاری' },
  // ───────── اسرائیل ─────────
  { name: 'جروزالم‌پست', domain: 'jpost.com', language: 'en', region: 'اسرائیل', kind: 'سایت خبری', feedUrl: 'https://www.jpost.com/RSS/RSSFeedsHeadlines.aspx' },
  { name: 'وای‌نت', domain: 'ynetnews.com', language: 'en', region: 'اسرائیل', kind: 'سایت خبری' },
  { name: 'آی‌۲۴نیوز', domain: 'i24news.tv', language: 'en', region: 'اسرائیل', kind: 'شبکهٔ خبری' },
  // ───────── ترکیه ─────────
  { name: 'آناذولو', domain: 'aa.com.tr', language: 'en', region: 'ترکیه', kind: 'خبرگزاری' },
  { name: 'هریت‌دیلی‌نیوز', domain: 'hurriyetdailynews.com', language: 'en', region: 'ترکیه', kind: 'سایت خبری' },
  { name: 'دیلی‌صباح', domain: 'dailysabah.com', language: 'en', region: 'ترکیه', kind: 'سایت خبری' },
  // ───────── بریتانیا ─────────
  { name: 'میدل‌ایست‌آی', domain: 'middleeasteye.net', language: 'en', region: 'بریتانیا', kind: 'سایت خبری' },
  { name: 'نیوآرب', domain: 'newarab.com', language: 'en', region: 'بریتانیا', kind: 'سایت خبری' },
  { name: 'دیلی‌میل', domain: 'dailymail.co.uk', language: 'en', region: 'بریتانیا', kind: 'سایت خبری' },
  { name: 'میرور', domain: 'mirror.co.uk', language: 'en', region: 'بریتانیا', kind: 'سایت خبری' },
  { name: 'اکسپرس', domain: 'express.co.uk', language: 'en', region: 'بریتانیا', kind: 'سایت خبری' },
  // ───────── آمریکا ─────────
  { name: 'اکسایوس', domain: 'axios.com', language: 'en', region: 'آمریکا', kind: 'سایت خبری' },
  { name: 'ان‌بی‌سی‌نیوز', domain: 'nbcnews.com', language: 'en', region: 'آمریکا', kind: 'شبکهٔ خبری' },
  { name: 'سی‌بی‌اس‌نیوز', domain: 'cbsnews.com', language: 'en', region: 'آمریکا', kind: 'شبکهٔ خبری', feedUrl: 'https://www.cbsnews.com/latest/rss/main' },
  { name: 'ای‌بی‌سی‌نیوز', domain: 'abcnews.go.com', language: 'en', region: 'آمریکا', kind: 'شبکهٔ خبری', feedUrl: 'https://abcnews.go.com/abcnews/topstories' },
  { name: 'سی‌ان‌بی‌سی', domain: 'cnbc.com', language: 'en', region: 'آمریکا', kind: 'شبکهٔ خبری', feedUrl: 'https://www.cnbc.com/id/100003114/device/rss/rss.html' },
  { name: 'پی‌بی‌اس', domain: 'pbs.org', language: 'en', region: 'آمریکا', kind: 'شبکهٔ خبری' },
  { name: 'نیوزویک', domain: 'newsweek.com', language: 'en', region: 'آمریکا', kind: 'سایت خبری' },
  { name: 'تایم', domain: 'time.com', language: 'en', region: 'آمریکا', kind: 'سایت خبری' },
  { name: 'فوربس', domain: 'forbes.com', language: 'en', region: 'آمریکا', kind: 'سایت خبری' },
  { name: 'لس‌آنجلس‌تایمز', domain: 'latimes.com', language: 'en', region: 'آمریکا', kind: 'سایت خبری' },
  { name: 'بریتیبارت', domain: 'breitbart.com', language: 'en', region: 'آمریکا', kind: 'سایت خبری' },
  // ───────── فرانسه / اروپا ─────────
  { name: 'لوموند', domain: 'lemonde.fr', language: 'en', region: 'فرانسه', kind: 'سایت خبری', feedUrl: 'https://www.lemonde.fr/rss/une.xml' },
  { name: 'فیگارو', domain: 'lefigaro.fr', language: 'en', region: 'فرانسه', kind: 'سایت خبری' },
  { name: 'یورونیوز', domain: 'euronews.com', language: 'en', region: 'فرانسه', kind: 'شبکهٔ خبری' },
  { name: 'ولت', domain: 'welt.de', language: 'en', region: 'آلمان', kind: 'سایت خبری' },
  { name: 'اشپیگل بین‌الملل', domain: 'spiegel.de', language: 'en', region: 'آلمان', kind: 'سایت خبری', feedUrl: 'https://www.spiegel.de/international/index.rss' },
  { name: 'فاز', domain: 'faz.net', language: 'en', region: 'آلمان', kind: 'سایت خبری' },
  // ───────── روسیه ─────────
  { name: 'اینترفکس', domain: 'interfax.com', language: 'en', region: 'روسیه', kind: 'خبرگزاری' },
  { name: 'آر‌بی‌سی', domain: 'rbc.ru', language: 'en', region: 'روسیه', kind: 'سایت خبری' },
  { name: 'کومرسانت', domain: 'kommersant.ru', language: 'en', region: 'روسیه', kind: 'سایت خبری' },
  { name: 'گزتا.رو', domain: 'gazeta.ru', language: 'en', region: 'روسیه', kind: 'سایت خبری' },
  // ───────── شرق آسیا ─────────
  { name: 'ان‌اچ‌کی ورلد', domain: 'nhk.or.jp', language: 'en', region: 'ژاپن', kind: 'شبکهٔ خبری' },
  { name: 'آساهی شیمبون', domain: 'asahi.com', language: 'en', region: 'ژاپن', kind: 'سایت خبری' },
  { name: 'یونهاب', domain: 'en.yna.co.kr', language: 'en', region: 'کره جنوبی', kind: 'خبرگزاری' },
  { name: 'کوریا هرالد', domain: 'koreaherald.com', language: 'en', region: 'کره جنوبی', kind: 'سایت خبری' },
  { name: 'استریتس‌تایمز', domain: 'straitstimes.com', language: 'en', region: 'سنگاپور', kind: 'سایت خبری' },
  // ───────── جنوب آسیا / اقیانوسیه / آمریکا شمالی ─────────
  { name: 'ان‌دی‌تی‌وی', domain: 'ndtv.com', language: 'en', region: 'هند', kind: 'سایت خبری', feedUrl: 'https://feeds.feedburner.com/ndtvnews-world-news' },
  { name: 'هندوستان‌تایمز', domain: 'hindustantimes.com', language: 'en', region: 'هند', kind: 'سایت خبری' },
  { name: 'سی‌بی‌سی', domain: 'cbc.ca', language: 'en', region: 'کانادا', kind: 'شبکهٔ خبری' },
  { name: 'ای‌بی‌سی استرالیا', domain: 'abc.net.au', language: 'en', region: 'استرالیا', kind: 'شبکهٔ خبری', feedUrl: 'https://www.abc.net.au/news/feed/51120/rss.xml' },
  { name: 'سیدنی مورنینگ هرالد', domain: 'smh.com.au', language: 'en', region: 'استرالیا', kind: 'سایت خبری' },
];

// ─────────────────────────────────────────────────────────────────────────────
// بذرهای سوشال — خواستهٔ کاربر ۲۲ دسامبر ۲۰۲۶: «بازم بگردی و منابع جدید از توییتر و
// تروث سوشال و کانال‌های تلگرامی معروف و پر مخاطب رو هم پیدا و اضافه کنی».
//
// کانال‌های تلگرام: همگی با پروبِ واقعی t.me/s/<id> در ۲۲ دسامبر ۲۰۲۶ آزموده و تأیید شدند
// (عمومی + قابل‌دریافت؛ نام دقیق از عنوان صفحه). حساب‌های ایکس: هندل‌های خبرسازانِ سرشناس —
// سندیکاسیون ایکس از IP دیتاسنتر سهمیهٔ تنگ دارد؛ پروب ۴۲۹ = «نامعلوم» نه «خراب» و
// هر روز دوباره آزموده می‌شود (۴۲۹ شمارندهٔ شکست نمی‌گیرد). تروث‌سوشال: آرشیو عمومی فقط
// ترامپ را دارد و او از پیش در چرخهٔ توییت ربات (bot/tweets.json) هست — نامزد سوشالِ تروثِ دیگری
// صادقانه «بدون فید عمومی» می‌ماند و هرگز ساختگی ارتقا نمی‌گیرد.
// ارتقا همان پنج شرط با شواهد واقعی (ارجاع/جست‌وجو/نخست‌گویی بیرونی) + آستانهٔ بذر ≥۶.
// ─────────────────────────────────────────────────────────────────────────────

export interface SocialSeed {
  platform: 'telegram' | 'twitter' | 'truthsocial';
  /** کانال تلگرام / هندل ایکس و تروث بدون @ */
  handle: string;
  name: string;
  language: 'fa' | 'en' | 'ar' | 'tr' | 'fr';
  region: string;
  kind: string;
  /** مخاطب/شهرت — فقط یادداشتِ شفافیت بذر */
  audience?: string;
}

export const SOCIAL_SEEDS: SocialSeed[] = [
  // ── کانال‌های تلگرامی ایرانی (پروب‌شده ۲۲ دسامبر ۲۰۲۶ — همهٔ ۱۳ عمومی و فعال) ──
  { platform: 'telegram', handle: 'mehrnews', name: 'خبرگزاری مهر (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال خبرگزاری', audience: '۳۵۲هزار مشترک' },
  { platform: 'telegram', handle: 'irna_1313', name: 'ایرنا (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال خبرگزاری' },
  { platform: 'telegram', handle: 'Irna_en', name: 'IRNA English (Telegram)', language: 'en', region: 'ایران', kind: 'کانال خبرگزاری' },
  { platform: 'telegram', handle: 'isna94', name: 'ایسنا (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال خبرگزاری', audience: '۱۲۴هزار مشترک' },
  { platform: 'telegram', handle: 'khabaronline_ir', name: 'خبرآنلاین (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال خبرگزاری' },
  { platform: 'telegram', handle: 'farsna', name: 'خبرگزاری فارس (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال خبرگزاری' },
  { platform: 'telegram', handle: 'mashreghnews', name: 'خبرگزاری مشرق (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال خبرگزاری' },
  { platform: 'telegram', handle: 'tabnakonline', name: 'تابناک (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال سایت خبری' },
  { platform: 'telegram', handle: 'entekhab_ir', name: 'انتخاب (کانال تلگرام)', language: 'fa', region: 'ایران', kind: 'کانال سایت خبری' },
  // ── کانال‌های تلگرامی بین‌المللی معروف و پر مخاطب (پروب‌شده) ──
  { platform: 'telegram', handle: 'BBCPersian', name: 'بی‌بی‌سی فارسی (کانال تلگرام)', language: 'fa', region: 'بین‌الملل', kind: 'کانال شبکهٔ خبری' },
  { platform: 'telegram', handle: 'AjaNews', name: 'قناة الجزيرة (کانال تلگرام)', language: 'ar', region: 'قطر', kind: 'کانال شبکهٔ خبری' },
  { platform: 'telegram', handle: 'anadoluajansi', name: 'آناتولی (کانال تلگرام)', language: 'tr', region: 'ترکیه', kind: 'کانال خبرگزاری', audience: '۲۱هزار مشترک' },
  { platform: 'telegram', handle: 'France24', name: 'فرانس۲۴ (کانال تلگرام)', language: 'fr', region: 'فرانسه', kind: 'کانال شبکهٔ خبری' },
  { platform: 'telegram', handle: 'Bloomberg', name: 'بلومبرگ (کانال تلگرام)', language: 'en', region: 'آمریکا', kind: 'کانال شبکهٔ خبری' },
  // ── حساب‌های ایکسِ خبرسازان سرشناس — هندل‌های رسمی مشهور؛ پروب روزانه در رانر (۴۲۹ = نامعلوم) ──
  { platform: 'twitter', handle: 'Reuters', name: 'رویترز (ایکس)', language: 'en', region: 'بین‌الملل', kind: 'حساب ایکس خبرگزاری' },
  { platform: 'twitter', handle: 'AP', name: 'آسوشیتدپرس (ایکس)', language: 'en', region: 'آمریکا', kind: 'حساب ایکس خبرگزاری' },
  { platform: 'twitter', handle: 'cnnbrk', name: 'سی‌ان‌آن فوری (ایکس)', language: 'en', region: 'آمریکا', kind: 'حساب ایکس خبری', audience: '۶۰میلیون دنبال‌کننده' },
  { platform: 'twitter', handle: 'BBCBreaking', name: 'بی‌بی‌سی فوری (ایکس)', language: 'en', region: 'بریتانیا', kind: 'حساب ایکس خبری' },
  { platform: 'twitter', handle: 'nytimes', name: 'نیویورک‌تایمز (ایکس)', language: 'en', region: 'آمریکا', kind: 'حساب ایکس روزنامه' },
  { platform: 'twitter', handle: 'wsj', name: 'وال‌استریت‌ژورنال (ایکس)', language: 'en', region: 'آمریکا', kind: 'حساب ایکس روزنامه' },
  { platform: 'twitter', handle: 'AJEnglish', name: 'الجزیره انگلیسی (ایکس)', language: 'en', region: 'قطر', kind: 'حساب ایکس شبکهٔ خبری' },
  { platform: 'twitter', handle: 'AFP', name: 'فرانس‌پرس (ایکس)', language: 'en', region: 'فرانسه', kind: 'حساب ایکس خبرگزاری' },
  { platform: 'twitter', handle: 'IranIntl', name: 'ایران اینترنشنال (ایکس)', language: 'en', region: 'بین‌الملل', kind: 'حساب ایکس شبکهٔ خبری' },
  { platform: 'twitter', handle: 'BBCPersian', name: 'بی‌بی‌سی فارسی (ایکس)', language: 'fa', region: 'بین‌الملل', kind: 'حساب ایکس شبکهٔ خبری' },
  // ── OSINTهای معتبر — خواستهٔ کاربر ۲۳ دسامبر: «هندل‌های توییتر بیشتری (مثلاً OSINTهای معتبر)
  //    به بذرها اضافه کن». همهٔ هندل‌ها در همان روز با جست‌وجوی وب صحه‌گذاری شدند (حساب‌های
  //    زنده و سرشناسِ رصد منبع‌باز/تحلیل نظامی)؛ ارتقا همچنان فقط با ۳ روز شاهد/شواهد واقعی.
  { platform: 'twitter', handle: 'sentdefender', name: 'OSINTdefender (ایکس)', language: 'en', region: 'بین‌الملل', kind: 'حساب ایکس OSINT', audience: 'رصد منبع‌باز اروپا/جنگ‌ها' },
  { platform: 'twitter', handle: 'Osinttechnical', name: 'OSINTtechnical (ایکس)', language: 'en', region: 'آمریکا', kind: 'حساب ایکس OSINT' },
  { platform: 'twitter', handle: 'IranObserver0', name: 'Iran Observer (ایکس)', language: 'en', region: 'ایران/بین‌الملل', kind: 'حساب ایکس OSINT ایران‌محور' },
  { platform: 'twitter', handle: 'AuroraIntel', name: 'Aurora Intel (ایکس)', language: 'en', region: 'خاورمیانه', kind: 'حساب ایکس OSINT ایران‌محور' },
  { platform: 'twitter', handle: 'WarMonltor', name: 'War Monitor (ایکس)', language: 'en', region: 'بین‌الملل', kind: 'حساب ایکس OSINT جنگ‌محور' },
  { platform: 'twitter', handle: 'visegrad24', name: 'ویزه‌گراد ۲۴ (ایکس)', language: 'en', region: 'اروپای مرکزی', kind: 'حساب ایکس خبری/OSINT' },
  { platform: 'twitter', handle: 'GeromanAT', name: 'GEROMAN — تحلیل نظامی (ایکس)', language: 'en', region: 'اروپا', kind: 'حساب ایکس تحلیل نظامی', audience: '~۳۳۷هزار دنبال‌کننده' },
];

/** نام نمایشی سوشال از هندل/پلتفرم — برای نامزدهای خودجوش (خالص) */
export function socialDisplayName(platform: 'telegram' | 'twitter' | 'truthsocial', handle: string): string {
  const h = (handle || '').trim();
  if (platform === 'telegram') return `@${h} (کانال تلگرام)`;
  if (platform === 'twitter') return `@${h} (ایکس)`;
  return `@${h} (تروث‌سوشال)`;
}

/** پارس خوراک جست‌وجوی گوگل‌نیوز — <source url="https://domain">Name</source> در هر آیتم؛
 *  پسوند « - نام رسانه» از عنوان کنده می‌شود تا شباهت‌سنجی تمیز بماند */
export function parseGoogleNewsXml(xml: string, maxItems = 30): NewsSearchHit[] {
  const out: NewsSearchHit[] = [];
  for (const block of (xml || '').split(/<item[\s>]/i).slice(1, maxItems + 1)) {
    let title = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
      ?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() || '';
    const src = block.match(/<source[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/source>/i);
    const dateStr = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim() || '';
    const link = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1]?.trim()
      || block.match(/<link[^>]*href="([^"]+)"/i)?.[1]?.trim();
    let domain = '';
    let outletName = '';
    if (src) {
      outletName = src[2].replace(/&amp;/g, '&').trim();
      try { domain = normalizeDomain(new URL(src[1]).hostname); } catch { domain = normalizeDomain(src[1].replace(/^https?:\/\//, '').split('/')[0]); }
    }
    if (!domain && link) {
      try { domain = normalizeDomain(new URL(link).hostname); } catch { /* بدون لینک */ }
    }
    if (!title || !domain) continue;
    title = title.replace(/\s[-–—]\s[^-–—]{2,40}$/, '').trim(); // «... - Al Jazeera»
    const t = dateStr ? Date.parse(dateStr) : NaN;
    out.push({ title, domain, outletName: outletName || domain, at: Number.isFinite(t) ? t : null, link });
  }
  return out;
}

/** آیا نتیجهٔ جست‌وجو همان داستان است؟ — ژاکارد ≥۰٫۱۵ یا ≥۲ لنگر مشترک + پنجرهٔ زمانی ±۴۸h
 *  (جست‌وجو با واژه‌های خودِ داستان ساخته شده؛ این صافی ضد انحراف پرس‌وجوست) */
export function hitMatchesStory(hit: NewsSearchHit, story: ResearchStory): boolean {
  if (!hit?.title || !story?.title) return false;
  const words = jaccardSimilarity(hit.title, story.title);
  const a = strongAnchors(tokensFa(hit.title));
  const b = strongAnchors(tokensFa(story.title));
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  if (!(words >= 0.15 || shared >= 2)) return false;
  // پنجرهٔ زمانی — نتیجهٔ دور از عمر داستان، انحرافِ پرس‌وجو است نه همان خبر
  if (hit.at !== null) {
    const first = story.firstAt ? Date.parse(story.firstAt) : NaN;
    const last = Date.parse(story.lastSeenAt || '');
    if (Number.isFinite(first) && Math.abs(hit.at - first) > 48 * 3600_000) return false;
    if (!Number.isFinite(first) && Number.isFinite(last) && Math.abs(hit.at - last) > 48 * 3600_000) return false;
  }
  return true;
}

// ---------- کشف فید RSS (خالص + شبکه) ----------

/** مسیرهای رایج فید — به‌ترتیب احتمال؛ فقط ۳تای اول برای هر دامنه آزموده می‌شود */
export const COMMON_FEED_PATHS = ['/feed', '/rss', '/feed.xml', '/rss.xml', '/?feed=rss2', '/fa/rss'];

/** یافتن فید از HTML صفحهٔ اصلی — <link rel="alternate" type="application/rss+xml"> (خالص) */
export function findFeedLinkInHtml(html: string, siteUrl: string): string | null {
  const links = html.match(/<link[^>]+rel=["']alternate["'][^>]*>/gi) || [];
  for (const tag of links) {
    if (!/application\/(rss|atom)\+xml/i.test(tag)) continue;
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    try { return new URL(href, siteUrl).toString(); } catch { /* href خام */ }
  }
  return null;
}

/** گیرندهٔ HTTP سبک با مهلت و پیروی از تغییر مسیر (گوگل‌نیوز ۳۰۲ می‌دهد) */
async function httpGet(url: string, timeoutMs: number, accept: string): Promise<{ ok: boolean; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; raadban-research/1.0)', Accept: accept },
      redirect: 'follow',
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    return { ok: res.ok && !!text, text };
  } catch {
    return { ok: false, text: '' };
  } finally {
    clearTimeout(timer);
  }
}

/** فید سالم = حداقل یک آیتم با عنوان/شرح (خالص) */
export function feedLooksValid(xml: string): boolean {
  return parseFeed(xml, 5).some((f) => (f.title || f.desc || '').trim().length >= 10);
}

/** کاوش فید یک دامنه — اول لینکِ alternate صفحهٔ اصلی، بعد همهٔ مسیرهای رایج (شبکه)؛
 *  مسیرهای ایرانی مثل /fa/rss هم آزموده می‌شوند (یافتهٔ محلی ۱۲ دسامبر) */
export async function probeDomainFeed(domain: string): Promise<{ feedUrl: string | null }> {
  const siteUrl = `https://${domain}`;
  const home = await httpGet(siteUrl, 10_000, 'text/html,application/xhtml+xml');
  if (home.ok) {
    const alt = findFeedLinkInHtml(home.text, siteUrl);
    if (alt) {
      const r = await httpGet(alt, 10_000, 'application/rss+xml,application/xml,*/*');
      if (r.ok && feedLooksValid(r.text)) return { feedUrl: alt };
    }
  }
  for (const p of COMMON_FEED_PATHS) {
    const cand = siteUrl + p;
    const r = await httpGet(cand, 8_000, 'application/rss+xml,application/xml,*/*');
    if (r.ok && feedLooksValid(r.text)) return { feedUrl: cand };
  }
  return { feedUrl: null };
}

/** شمارش «روز شاهد» سوشال — خالص. روزِ تازهٔ موفق → شمارندهٔ روزها بالا؛ شکستِ پیاپی
 *  (۴ بار مثل فید دامنه‌ای) → شاهد صفر می‌شود (شاهدِ شکسته). ۴۲۹/نامعلوم دست نمی‌زند.
 *  خواستهٔ ۲۳ دسامبر: «ارتقای بذرهای تلگرام بعد از ۳ روز شاهد (خودکار)» — خودِ این
 *  شمارنده، شاهدِ ارتقاست: کانالی که ۳ روزِ متفاوت زنده و عمومی دیده شد شاهد واقعی دارد */
export function countWitnessDay(c: Candidate, ok: boolean, dayKey: string): 'counted' | 'same-day' | 'failed' | 'reset' {
  if (!ok) {
    c.feedFails = (c.feedFails ?? 0) + 1;
    if (c.feedFails >= 4) {
      c.feedOk = false;
      c.feedOkDays = 0;
      return 'reset';
    }
    return 'failed';
  }
  c.feedOk = true;
  c.feedFails = 0;
  if (c.feedLastOkDay === dayKey) return 'same-day';
  c.feedOkDays = (c.feedOkDays ?? 0) + 1;
  c.feedLastOkDay = dayKey;
  return 'counted';
}

/** کاوش سلامت نامزد سوشال (خواستهٔ ۲۲ دسامبر) — تلگرام: صفحهٔ عمومی t.me/s/؛
 *  ایکس: سندیکاسیون عمومی (۴۲۹ = «نامعلوم» — سهمیهٔ IP است نه فید خراب؛ فردا دوباره)؛
 *  تروث: آرشیو عمومی فقط ترامپ را دارد — دیگران صادقانه بی‌فید می‌مانند (هیچ ساختگی).
 *  ۲۳ دسامبر: هر نتیجهٔ واقعی از countWitnessDay می‌گذرد — «روزهای شاهد» جمع می‌شوند */
export async function probeSocialCandidate(c: Candidate, dayKey: string): Promise<void> {
  const handle = (c.handle || '').replace(/^@/, '').toLowerCase().trim();
  if (!handle) return;
  if (c.platform === 'telegram') {
    const res = await httpGet(`https://t.me/s/${handle}`, 10_000, 'text/html,application/xhtml+xml');
    const ok = res.ok && parseTelegramPage(res.text).some((p) => (p.text || '').trim().length >= 25);
    countWitnessDay(c, ok, dayKey);
    return;
  }
  if (c.platform === 'twitter') {
    const r = await fetchTweetTimeline(handle, 15_000);
    if (r.ok && r.tweets.length > 0) {
      countWitnessDay(c, true, dayKey);
    } else if (r.rateLimited) {
      // ۴۲۹ سهمیهٔ IP — نامعلوم: نه سالم نه خراب؛ شمارندهٔ شکست نمی‌گیرد تا فردا دوباره آزموده شود
      if (!c.note?.includes('۴۲۹')) c.note = `${c.note ?? ''} · پروب ۴۲۹ (سهمیهٔ IP — دوباره آزموده می‌شود)`.trim();
    } else {
      countWitnessDay(c, false, dayKey);
    }
    return;
  }
  if (c.platform === 'truthsocial') {
    if (handle !== 'realdonaldtrump') {
      c.note = 'تروث‌سوشال: آرشیو عمومی فقط ترامپ را دارد — بی‌فید عمومی (هیچ ساختگی)';
    } else {
      c.note = 'ترامپ از پیش در چرخهٔ توییت ربات (tweets.json) هست — تکراری';
    }
  }
}

// ---------- نامزد: امتیاز، ارتقا، رد (خالص) ----------

/** امتیاز شواهد نامزد — ارجاع×۳ + جست‌وجو×۲ + نخست‌گوییِ بیرونی×۴ */
export function candidateScore(c: Candidate): number {
  return c.attribCredited * 3 + c.searchHits * 2 + c.externalFirsts * 4;
}

/** روزهای مشاهدهٔ نامزد تا حال */
export function daysObservedOf(c: Candidate, now: number): number {
  const first = Date.parse(c.firstSpottedAt || '');
  if (!Number.isFinite(first)) return 0;
  return Math.max(0, Math.floor((now - first) / 86_400_000));
}

/** پنج شرط ارتقا — «هوشمند»: شواهد کافی + فید سالم + بی‌تکراری + سقف‌ها.
 *  بذرِ فهرست‌شده (رسانهٔ شناخته‌شدهٔ جهانی/ایرانی) آستانهٔ نرم‌تری دارد (پیش‌داوریِ
 *  فهرستِ دستی) اما هنوز باید شواهدِ واقعی + فیدِ سالم + روزهای مشاهده داشته باشد؛
 *  تجمیع‌گرها هرگز ارتقا نمی‌گیرند حتی اگر نامزدِ قدیمی باشند (پادبندِ ارتقا)
 *
 *  ۲۳ دسامبر — «ارتقای بذرهای تلگرام بعد از ۳ روز شاهد (خودکار)»: بذر تلگرامیِ
 *  فهرست‌شده، خودِ «روزهای شاهد» را شاهد می‌گیرد — کانالی که ۳ روزِ متمایز زنده و
 *  عمومی دیده شد (feedOkDays ≥ ۳) همان شواهدِ واقعی است؛ امتیازِ ارجاع/جست‌وجو برایش
 *  لازم نیست (کانال‌های خبری تلگرامی کمتر در ارجاع‌های متنیِ سایت‌ها دیده می‌شوند) */
export function shouldPromoteCandidate(c: Candidate, now: number, opts: { minScore: number; minDays: number; promotedToday: number; perDay: number; totalSources: number; maxSources: number; minScoreSeeded?: number; minFeedOkDays?: number }): boolean {
  if (c.status !== 'observing') return false;
  // سوشال (۲۲ دسامبر): فید = خودِ پلتفرم (t.me/s/ یا سندیکاسیون) — feedUrl ندارد؛ فقط feedOk آزموده‌شده لازم است
  const isSocial = !!c.platform && c.platform !== 'rss';
  if (isSocial ? !c.feedOk : (!c.feedUrl || !c.feedOk)) return false;
  if (isAggregatorDomain(c.domain)) return false;
  if (opts.totalSources + opts.promotedToday >= opts.maxSources) return false;
  if (opts.promotedToday >= opts.perDay) return false;
  // بذر تلگرامی (۲۳ دسامبر): شاهد = ۳ روزِ زنده‌بودنِ متمایز — به‌جای امتیاز شواهد
  if (c.seeded && c.platform === 'telegram') {
    return (c.feedOkDays ?? 0) >= (opts.minFeedOkDays ?? 3) && daysObservedOf(c, now) >= opts.minDays;
  }
  const minScore = c.seeded ? (opts.minScoreSeeded ?? opts.minScore) : opts.minScore;
  return candidateScore(c) >= minScore && daysObservedOf(c, now) >= opts.minDays;
}

/** نامزد مرده — ۱۴ روز بدون شاهدِ کافی یا ۳۰ روز زیر نظر → رد (صف پژوهش تمیز می‌ماند) */
export function shouldRejectCandidate(c: Candidate, now: number): boolean {
  if (c.status !== 'observing') return false;
  const days = daysObservedOf(c, now);
  if (days >= 14 && candidateScore(c) < 3) return true;
  return days >= 30;
}

/** حدس منطقه از دامنه/نام — برای فیلد منابع ربات (خالص) */
export function regionGuessOf(domain: string | null, name: string): string {
  const d = (domain || '').toLowerCase();
  if (/(\.|^)ir$/.test(d) || /ایران|ایرنا|ایسنا|تسنیم|خبرگزاری/.test(name)) return 'ایران';
  if (/(\.|^)il$/.test(d) || /اسرائیل|israel|jpost/.test(d + name)) return 'اسرائیل';
  if (/(\.|^)ru$/.test(d) || /روسیه|russia|tass/.test(d + name)) return 'روسیه';
  if (/(\.|^)tr$/.test(d) || /ترکیه|turkey|anadolu|trt/.test(d + name)) return 'ترکیه';
  if (/(\.|^)eg$/.test(d)) return 'مصر';
  if (/(\.|^)sa$/.test(d) || /السعودی/.test(name)) return 'عربستان';
  if (/(\.|^)ae$/.test(d)) return 'امارات';
  if (/(\.|^)qa$/.test(d) || /الجزیره|aljazeera/.test(d)) return 'قطر';
  if (/(\.|^)cn$/.test(d) || /چین|china|cgtn|xinhua/.test(d + name)) return 'چین';
  if (/آمریکا|washington|nytimes|nbc|cbs|fox|axios|apnews/.test(d + name)) return 'آمریکا';
  if (/بریتانیا|bbc|sky|guardian|telegraph|independent/.test(d + name)) return 'بریتانیا';
  if (/فرانسه|france24|afp/.test(d + name)) return 'فرانسه';
  if (/آلمان|dw\.com|deutsche/.test(d + name)) return 'آلمان';
  return 'بین‌الملل';
}

/** ساخت مدخل منبع ربات از نامزدِ ارتقایافته — فقط append می‌شود، هرگز دست‌کاری نه.
 *  سوشال: تلگرام → شناسه کانال (t.me/s/)؛ ایکس/تروث → هندل (سندیکاسیون/آرشیو) (خالص) */
export function buildPromotedSource(c: Candidate): BotSource {
  const name = (c.name || c.handle || c.domain || 'منبع جدید').replace(/\s+/g, ' ').trim().slice(0, 60);
  const langOk = (l: string): string => ['fa', 'en', 'ar', 'he', 'tr', 'fr'].includes(l) ? l : 'en';
  if (c.platform === 'telegram' && c.handle) {
    return {
      name, platform: 'telegram', identifier: c.handle,
      url: `https://t.me/${c.handle}`, language: langOk(c.language),
      region: c.region || regionGuessOf(null, name), priority: 'عادی',
    };
  }
  if (c.platform === 'twitter' && c.handle) {
    return {
      name, platform: 'twitter', identifier: c.handle.toLowerCase(),
      url: `https://x.com/${c.handle}`, language: langOk(c.language),
      region: c.region || regionGuessOf(null, name), priority: 'عادی',
    };
  }
  if (c.platform === 'truthsocial' && c.handle) {
    return {
      name, platform: 'truthsocial', identifier: c.handle.toLowerCase(),
      url: `https://truthsocial.com/@${c.handle}`, language: langOk(c.language),
      region: c.region || regionGuessOf(null, name), priority: 'عادی',
    };
  }
  return {
    name,
    platform: 'rss',
    identifier: c.feedUrl as string,
    url: c.domain ? `https://${c.domain}` : undefined,
    language: ['fa', 'en', 'ar', 'he'].includes(c.language) ? c.language : 'en',
    region: c.region || regionGuessOf(c.domain, name),
    priority: 'عادی',
  };
}

/** آیا این نامزد از پیش در منابع ربات هست؟ — تطبیق نام/شناسه/دامنه (خالص)؛
 *  سوشال: تطبیق پلتفرم + هندل هم (کانال تلگرام/حساب ایکسِ تکراری نمی‌نشیند) */
export function isKnownSource(existing: BotSource[], cand: { name: string; domain: string | null; feedUrl: string | null; platform?: string; handle?: string | null }): boolean {
  const norm = (s: string) => (s || '').toLowerCase().replace(/[\s\u200c_-]+/g, '');
  const candName = norm(cand.name);
  const candDomain = (cand.domain || '').toLowerCase();
  const candFeed = (cand.feedUrl || '').toLowerCase();
  const domainOf = (u: string): string => {
    try { return normalizeDomain(new URL(u).hostname); } catch { return ''; }
  };
  for (const s of existing) {
    if (candName.length >= 3 && norm(s.name) === candName) return true;
    // سوشال — تطبیق پلتفرم + شناسه (هندل)
    if (cand.platform && cand.handle && s.platform === cand.platform
      && (s.identifier || '').toLowerCase().replace(/^@/, '').trim() === cand.handle.toLowerCase()) return true;
    // دامنهٔ هم شناسه و هم صفحهٔ اصلی بررسی می‌شود (شناسه گاهی پروکسی گوگل‌نیوز است و
    // دامنهٔ واقعی ناشر فقط در url می‌نشیند)
    if (candDomain && [s.identifier, s.url].some((u) => domainOf(u || '') === candDomain)) return true;
    if (candFeed && s.identifier?.toLowerCase() === candFeed) return true;
  }
  return false;
}

/** دامنهٔ هر منبع ربات — برای فیلتر نامزدها (خالص) */
export function sourceDomains(srcs: BotSource[]): Set<string> {
  const out = new Set<string>();
  for (const s of srcs) {
    for (const u of [s.identifier, s.url]) {
      if (!u) continue;
      try { out.add(normalizeDomain(new URL(u).hostname)); } catch { /* شناسهٔ غیر URL (تلگرام) */ }
    }
  }
  return out;
}

/** دامنه‌های غیرخبری — سوشال‌مدیا/دانشنامه/فروشگاه هرگز نامزد منبعِ ربات نمی‌شوند؛
 *  محتوای وایرال (یوتیوب/فیس‌بوک) داستانِ خبری می‌سازد اما «منبع خبری» نیست */
const NON_NEWS_DOMAINS = new Set([
  'youtube.com', 'youtu.be', 'facebook.com', 'instagram.com', 'x.com', 'twitter.com',
  'tiktok.com', 'reddit.com', 'wikipedia.org', 'linkedin.com', 't.me', 'telegram.me',
  'pinterest.com', 'amazon.com', 'medium.com', 'quora.com', 'discord.com', 'twitch.tv',
]);

/** آیا دامنهٔ غیرخبری است؟ (خالص) */
export function isNonNewsDomain(domain: string | null): boolean {
  if (!domain) return false;
  const d = normalizeDomain(domain);
  if (NON_NEWS_DOMAINS.has(d)) return true;
  // زیردامنه‌های سوشال (m.facebook.com و…)
  return [...NON_NEWS_DOMAINS].some((b) => d.endsWith(`.${b}`));
}

/** دامنه‌های تجمیع‌گر/پروکسی خبر — بازنشرِ سریع دارند اما «دست اول» نیستند؛
 *  خواستهٔ کاربر ۱۲ دسامبر: ارتقا فقط به «منابع معتبر و دست اول»، پس تجمیع‌گرها
 *  نامزد نمی‌شوند (داستان‌شان همواره از رسانهٔ اصلی‌شان می‌آید) */
const AGGREGATOR_DOMAINS = new Set([
  'news.google.com', 'yahoo.com', 'aol.com', 'msn.com', 'apple.news',
  'flipboard.com', 'newsnow.co.uk', 'ground.news', 'smartnews.com',
  'drudgereport.com', 'khabarfarsi.com', 'digarban.com', 'khabarban.com',
  'akhbarak.net', 'magiran.com',
]);

/** آیا دامنهٔ تجمیع‌گر خبر است؟ (خالص) */
export function isAggregatorDomain(domain: string | null): boolean {
  if (!domain) return false;
  const d = normalizeDomain(domain);
  if (AGGREGATOR_DOMAINS.has(d)) return true;
  return [...AGGREGATOR_DOMAINS].some((b) => d.endsWith(`.${b}`));
}

/** کلید یکتای نامزد — دامنه در اولویت، وگرنه نامِ نرمال (خالص) */
export function candidateKeyOf(domain: string | null, name: string): string {
  if (domain) return 'd:' + normalizeDomain(domain);
  return 'n:' + (name || '').toLowerCase().replace(/[\s\u200c_-]+/g, '').slice(0, 48);
}

/** کلید یکتای نامزد سوشال — پلتفرم + هندل (خالص) */
export function socialCandidateKey(platform: 'telegram' | 'twitter' | 'truthsocial', handle: string): string {
  const prefix = platform === 'telegram' ? 'tg' : platform === 'twitter' ? 'tw' : 'ts';
  return `${prefix}:${(handle || '').toLowerCase().replace(/^@/, '').trim()}`;
}

/** ثبت شاهد روی نامزد — جهش درون state؛ خالص. پلتفرم/هندل سوشال هم پذیرفته می‌شود
 *  (نامزد سوشال دامنه ندارد — کلیدش tg:/tw:/ts: هندل است) */
export function addCandidateEvidence(
  state: ResearchState,
  input: { name: string; domain: string | null; language: string; region?: string; kind: 'attrib' | 'search' | 'externalFirst'; nowIso: string;
    platform?: 'telegram' | 'twitter' | 'truthsocial'; handle?: string | null },
): Candidate {
  const isSocial = !!input.platform && !!input.handle;
  const key = isSocial
    ? socialCandidateKey(input.platform!, input.handle!)
    : candidateKeyOf(input.domain, input.name);
  let c = state.candidates[key];
  if (!c) {
    c = {
      name: input.name.slice(0, 60),
      domain: input.domain,
      platform: input.platform ?? 'rss',
      handle: isSocial ? input.handle!.toLowerCase() : null,
      language: input.language || 'en',
      region: input.region,
      feedUrl: null,
      feedOk: false,
      attribCredited: 0,
      searchHits: 0,
      externalFirsts: 0,
      firstSpottedAt: input.nowIso,
      lastEvidenceAt: input.nowIso,
      status: 'observing',
    };
    state.candidates[key] = c;
  }
  if (input.kind === 'attrib') c.attribCredited += 1;
  else if (input.kind === 'search') c.searchHits += 1;
  else c.externalFirsts += 1;
  c.lastEvidenceAt = input.nowIso;
  return c;
}

/** بذرِ منابع شناخته‌شده در صف نامزدها — خالص و ایدمپوتنت (خواستهٔ ۱۲ دسامبر).
 *  هر بذر که: دامنه‌اش منبعِ ربات نباشد و نامزدِ موجود نباشد → نامزدِ «زیر نظر» می‌شود
 *  با فیدِ شناخته (اگر فهرست شده) اما feedOk=false — آزمایش فید همان مسیرِ پادبندِ
 *  کامل است (۳-ب). بذرِ در صف یا منبعِ موجود دست‌نخورده می‌ماند. برمی‌گرداند: تعداد تازه */
export function seedCandidates(state: ResearchState, seeds: SeedSource[], existingDomains: Set<string>, nowIso: string): number {
  let added = 0;
  for (const s of seeds) {
    const dom = normalizeDomain(s.domain);
    if (!dom || existingDomains.has(dom)) continue; // از پیش منبعِ ربات است → نامزد لازم نیست
    const key = candidateKeyOf(dom, s.name);
    if (state.candidates[key]) continue; // از پیش نامزد است (شاید خودجوش با شواهد) → دست‌نخورده
    state.candidates[key] = {
      name: s.name.slice(0, 60),
      domain: dom,
      language: s.language,
      region: s.region,
      feedUrl: s.feedUrl ?? null,
      feedOk: false, // همیشه با آزمایشِ واقعی مُهر می‌شود — «بررسی کامل» پیش از ارتقا
      attribCredited: 0,
      searchHits: 0,
      externalFirsts: 0,
      firstSpottedAt: nowIso,
      lastEvidenceAt: nowIso,
      status: 'observing',
      seeded: true,
      note: `بذر فهرست‌شده (${s.kind})`,
    };
    added += 1;
  }
  return added;
}

/** بذرهای سوشال در صف نامزدها — خواستهٔ ۲۲ دسامبر. خالص و ایدمپوتنت:
 *  بذرِ سوشال که (۱) منبعِ ربات نباشد (تطبیق پلتفرم+هندل)، (۲) در چرخهٔ توییت ربات
 *  (tweets.json — افراد/مقامات) نباشد و (۳) نامزدِ موجود نباشد → نامزدِ زیرنظر می‌شود
 *  (feedOk=false — آزمایش واقعی در رانر؛ پادبند کامل). برمی‌گرداند: تعداد تازه */
export function seedSocialCandidates(
  state: ResearchState,
  seeds: SocialSeed[],
  existingSocial: Set<string>, // کلیدهای «platform:handle» منابعِ فعلی ربات
  existingTwitterAccounts: Set<string>, // هندل‌های tweets.json (+ truth/handle)
  nowIso: string,
): number {
  let added = 0;
  for (const s of seeds) {
    const handle = (s.handle || '').toLowerCase().replace(/^@/, '').trim();
    if (!handle) continue;
    if (existingSocial.has(`${s.platform}:${handle}`)) continue; // از پیش منبع ربات است
    if (existingTwitterAccounts.has(handle)) continue; // از پیش در چرخهٔ توییت ربات هست
    const key = socialCandidateKey(s.platform, handle);
    if (state.candidates[key]) continue; // از پیش نامزد است — دست‌نخورده
    state.candidates[key] = {
      name: s.name.slice(0, 60),
      domain: null,
      platform: s.platform,
      handle,
      language: s.language,
      region: s.region,
      feedUrl: null,
      feedOk: false,
      attribCredited: 0,
      searchHits: 0,
      externalFirsts: 0,
      firstSpottedAt: nowIso,
      lastEvidenceAt: nowIso,
      status: 'observing',
      seeded: true,
      note: `بذر سوشال فهرست‌شده (${s.kind})${s.audience ? ` — ${s.audience}` : ''}`,
    };
    added += 1;
  }
  return added;
}

// ---------- آمار و گزارش (خالص) ----------

export interface FirstShareRow { source: string; n: number; share: number }

/** سهم٪ نخست‌گوییِ اخبار مهمِ بازه — آمار «فلان درصد … فلان سایت گفته» (خالص) */
export function computeFirstSourceStats(
  stories: Record<string, ResearchStory>,
  now: number,
  opts: { windowDays: number; importantMin: number; internationalOnly?: boolean },
): { window: number; tracked: number; rows: FirstShareRow[] } {
  const since = now - opts.windowDays * 86_400_000;
  const counts = new Map<string, number>();
  let tracked = 0;
  for (const s of Object.values(stories)) {
    const last = Date.parse(s.lastSeenAt || '');
    if (!Number.isFinite(last) || last < since) continue;
    if (!s.multi || !s.firstSource) continue;
    if (s.importance < opts.importantMin) continue;
    if (opts.internationalOnly && !s.international) continue;
    tracked += 1;
    counts.set(s.firstSource, (counts.get(s.firstSource) || 0) + 1);
  }
  const rows = [...counts.entries()]
    .map(([source, n]) => ({ source, n, share: tracked > 0 ? Math.round((n / tracked) * 1000) / 10 : 0 }))
    .sort((a, b) => b.n - a.n || a.source.localeCompare(b.source));
  return { window: opts.windowDays, tracked, rows };
}

/** میانگین تأخیر دنباله‌روی (دقیقه) — «چقدر دیر بازنشر کرد؟» (خالص) */
export function avgLagOf(scores: Record<string, SourceScore>, source: string): number | null {
  const s = scores[source];
  if (!s || s.lagSamples === 0) return null;
  return Math.round(s.lagSumMin / s.lagSamples);
}

const faNum = (n: number | string): string => enToFaDigits(String(n));

/** گزارش فارسیِ روزانه — چهار بخش: آمار نخست‌گویی، ارتقاهای امروز، نامزدها، روش‌شناسی (خالص) */
export function buildReportMarkdown(input: {
  dateFa: string;
  dateKey: string;
  stats: { window: number; tracked: number; rows: FirstShareRow[] };
  intlStats: { tracked: number; rows: FirstShareRow[] };
  scores: Record<string, SourceScore>;
  promotedToday: Array<{ name: string; domain: string | null; evidence: string }>;
  observingTop: Array<{ name: string; domain: string | null; score: number; days: number; feedOk: boolean }>;
  totals: { stories: number; sources: number; candidates: number; seeded?: number };
  /** خطوط خبری چندعضوی فعال — بخش ۴ گزارش (خواستهٔ ۲۲ دسامبر؛ اختیاری برای سازگاری) */
  newsLines?: NewsLine[];
  /** تعداد اتصال مفهومیِ امروز — شمار کارهای «بازنشر با ویرایشِ دستکاری‌شده» */
  semanticJoins?: number;
}): string {
  const L: string[] = [];
  L.push(`# 🔬 گزارش پژوهش — ${input.dateFa}`);
  L.push('');
  L.push(`> تاریخ: ${faNum(input.dateKey)} — بازهٔ آمار: ${faNum(input.stats.window)} روز اخیر`);
  L.push('');
  L.push(`**داستان‌های مهمِ ردیابی‌شده:** ${faNum(input.stats.tracked)}  |  **منابع فعال ربات:** ${faNum(input.totals.sources)}  |  **نامزدهای زیر نظر:** ${faNum(input.totals.candidates)}${input.totals.seeded !== undefined ? ` (بذر فهرست‌شده: ${faNum(input.totals.seeded)})` : ''}`);
  L.push('');
  L.push('## ۱) چه کسی اول گفت؟ — سهم منابع از نخست‌گویی اخبار مهم');
  L.push('');
  if (input.stats.rows.length === 0) {
    L.push('_هنوز دادهٔ کافی نیست — آمار پس از چند روز ردیابی معنا پیدا می‌کند._');
  } else {
    L.push('| # | منبع اولیه | نخست‌گویی | سهم | تأخیر دنباله‌روها |');
    L.push('| --- | --- | --- | --- | --- |');
    input.stats.rows.slice(0, 15).forEach((r, i) => {
      const lag = avgLagOf(input.scores, r.source);
      L.push(`| ${faNum(i + 1)} | ${r.source} | ${faNum(r.n)} | ${faNum(r.share)}٪ | ${lag !== null ? `${faNum(lag)} دقیقه` : '—'} |`);
    });
    L.push('');
    L.push(`**تفکیک اخبار مهم بین‌المللی (${faNum(input.intlStats.tracked)} داستان):**`);
    if (input.intlStats.rows.length > 0) {
      L.push(input.intlStats.rows.slice(0, 5).map((r, i) => `${faNum(i + 1)}. ${r.source} — ${faNum(r.share)}٪`).join('  \n'));
    } else {
      L.push('_داستان بین‌المللیِ مهم در این بازه ثبت نشد._');
    }
  }
  L.push('');
  L.push('## ۲) منابع جدیدِ امروزی — ارتقای خودکار به منابع ربات');
  L.push('');
  if (input.promotedToday.length === 0) {
    L.push('_امروز نامزدی شرایط ارتقا (≥۳ روز مشاهده + امتیاز شواهد ≥۸، برای بذرهای فهرست‌شده ≥۶ + فید سالم) را پیدا نکرد._');
  } else {
    for (const p of input.promotedToday) {
      L.push(`- **${p.name}**${p.domain ? ` (${p.domain})` : ''} — شواهد: ${p.evidence}`);
    }
  }
  L.push('');
  L.push('## ۳) نامزدهای زیر نظر (۱۰ برتر از نظر شواهد)');
  L.push('');
  if (input.observingTop.length === 0) {
    L.push('_نامزد فعالی در صف نیست._');
  } else {
    L.push('| # | نامزد | امتیاز | روزهای مشاهده | فید |');
    L.push('| --- | --- | --- | --- | --- |');
    input.observingTop.forEach((c, i) => {
      L.push(`| ${faNum(i + 1)} | ${c.name}${c.domain ? ` (${c.domain})` : ''} | ${faNum(c.score)} | ${faNum(c.days)} | ${c.feedOk ? '✅' : '⏳'} |`);
    });
  }
  L.push('');
  // ── بخش ۴: خطوط خبری — مفهوم یکسان با ویرایش (خواستهٔ ۲۲ دسامبر) ──
  L.push(buildNewsLinesSection(input.newsLines ?? [], input.stats.window));
  L.push('');
  L.push('## ۵) روش‌شناسی');
  L.push('');
  L.push('- نخستین منبع = قدیمی‌ترین مُهر زمانِ انتشار میان منابعِ حاملِ همان داستان؛ اگر قدیمی‌ترین ناشر خودش «به نقل از X» بگوید، منشأ X است؛ خبرِ آغازشده با بیانیه/توییت شخص، به خودِ شخص نسبت داده می‌شود.');
  L.push('- داستان‌ها با خوشه‌بندی بین‌منبعی (پنجرهٔ ۴۸ ساعته، بازتر از چرخهٔ ۳ساعتهٔ ربات) شناسایی و در پنجرهٔ ۷روزهٔ آمار شمرده می‌شوند؛ آمار فقط داستان‌های چندمنبعی/ارجاع‌دار و مهم (امتیاز ≥۵۵) را می‌شمارد.');
  L.push('- جست‌وجوی گستردهٔ گوگل‌نیوز مهم‌ترین داستان‌ها را در منابع بیرونی می‌یابد: اصلاح نخستین منبع و شاهد برای کشف منابع جدید.');
  L.push('- ارتقای منبع فقط با: ≥۳ روز مشاهده، امتیاز شواهد ≥۸ (ارجاع×۳ + جست‌وجو×۲ + نخست‌گویی بیرونی×۴)، فیدِ سالمِ آزموده‌شده، نبودِ تکرار و سقف روزانه؛ افزودن فقط انتها-به-انتهاست و هیچ منبع موجود حذف/ویرایش نمی‌شود.');
  L.push('- بذر منابع شناخته‌شده (خبرگزاری‌ها/شبکه‌های خبری سراسر جهان و داخل ایران) هر روز وارد صف پژوهش می‌شوند اما هیچ‌کدام مستقیم به موتور اصلی نمی‌رود: همان شواهدِ واقعی + فیدِ سالمِ آزموده‌شده + آستانهٔ امتیاز بذر (≥۶) لازم است؛ تجمیع‌گرهای خبر (خبرفارسی/دیگران…) هرگز نامزد/ارتقا نمی‌شوند تا فقط منابع «دست اول» وارد شوند.');
  L.push('- منابع سوشال (خواستهٔ ۲۲ دسامبر): بذرهای کانال‌های تلگرامِ معروف (۱۴ کانال پروب‌شده) و حساب‌های ایکسِ خبرسازان سرشناس + استخراج خودکار پیوندهای t.me/x.com/truthsocial و اشاره‌های «@X در توییتر/تلگرام» از متن اخبار؛ ارتقا همان پنج شرط است — تلگرام با آزمایش t.me/s/، ایکس با سندیکاسیون عمومی (۴۲۹ = نامعلوم، نه خراب؛ دوباره آزموده می‌شود)، تروث‌سوشال فقط حساب‌های دارای آرشیو عمومی (فقط ترامپ — از پیش در چرخهٔ توییت ربات هست).');
  L.push('- خط خبری (خواستهٔ ۲۲ دسامبر): داستان‌های مهم که واژگانی یکی نمی‌شوند با داوری مفهومی مدل در یک خط جمع می‌شوند — «بازنشر با دستکاری کمی» همان خط است؛ رویداد/عدد/مکان/کنشگر متفاوت = خط جدا؛ سقف فراخوانی مدل در هر اجرا (۴) با پالایش اولیهٔ سست (ژاکارد ≥۰٫۰۸ یا لنگر مشترک).');
  return L.join('\n');
}

/** خلاصهٔ فشرده برای چت مدیر — حداکثر ~۱۲ خط (خالص) */
export function buildNotifyText(input: { dateFa: string; stats: { tracked: number; rows: FirstShareRow[] }; promotedToday: Array<{ name: string; domain: string | null; evidence: string }>; observingTop: Array<{ name: string; score: number }>; newsLines?: NewsLine[] }): string {
  const L: string[] = [`🔬 گزارش پژوهش — ${input.dateFa}`];
  L.push('');
  L.push(`چه کسی اول گفت؟ (${faNum(input.stats.tracked)} خبر مهم ردیابی‌شده):`);
  if (input.stats.rows.length === 0) L.push('هنوز دادهٔ کافی نیست.');
  else input.stats.rows.slice(0, 5).forEach((r, i) => L.push(`${faNum(i + 1)}. ${r.source} — ${faNum(r.share)}٪`));
  L.push('');
  L.push(input.promotedToday.length > 0
    ? `✅ منبع جدید به ربات اضافه شد: ${input.promotedToday.map((p) => p.name).join('، ')}`
    : 'امروز منبع جدیدی شرایط ارتقا نیافت.');
  if (input.observingTop.length > 0) {
    L.push(`👀 زیر نظر: ${input.observingTop.slice(0, 3).map((c) => `${c.name} (${faNum(c.score)})`).join('، ')}`);
  }
  if (input.newsLines && input.newsLines.length > 0) {
    const top = input.newsLines[0];
    L.push(`🔗 خط خبری چندشاخه: «${top.concept.slice(0, 50)}…» — ${faNum(top.members.length)} نسخه از ${faNum(new Set(top.members.map((m) => m.source)).size)} منبع`);
  }
  return L.join('\n');
}

// ---------- بارگذاری/ذخیره ----------

export function loadResearchState(path: string): ResearchState {
  try {
    if (!existsSync(path)) return emptyResearchState();
    const raw = JSON.parse(readFileSync(path, 'utf8')) as Partial<ResearchState>;
    return {
      version: 1,
      stories: raw.stories && typeof raw.stories === 'object' ? raw.stories : {},
      lines: raw.lines && typeof raw.lines === 'object' ? raw.lines : {},
      scores: raw.scores && typeof raw.scores === 'object' ? raw.scores : {},
      candidates: raw.candidates && typeof raw.candidates === 'object' ? raw.candidates : {},
      promotedLog: Array.isArray(raw.promotedLog) ? raw.promotedLog.slice(-500) : [],
      statsHistory: Array.isArray(raw.statsHistory) ? raw.statsHistory.slice(-60) : [],
      persons: raw.persons && typeof raw.persons === 'object' ? raw.persons as PersonsIntelState : undefined,
      lastProvenanceAt: typeof raw.lastProvenanceAt === 'string' ? raw.lastProvenanceAt : undefined,
      lastDiscoveryDateKey: typeof raw.lastDiscoveryDateKey === 'string' ? raw.lastDiscoveryDateKey : undefined,
      metaCursor: Number.isFinite(raw.metaCursor) ? Math.max(0, Math.floor(Number(raw.metaCursor))) : 0,
    };
  } catch (e) {
    console.error(`❌ خواندن ${path} ناموفق — از صفر شروع می‌کنیم (state پژوهش بازسازی می‌شود):`, e instanceof Error ? e.message : String(e));
    return emptyResearchState();
  }
}

export function saveResearchState(path: string, s: ResearchState): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(s));
  renameSync(tmp, path);
}

function loadSources(path: string): BotSource[] {
  try {
    const arr = JSON.parse(readFileSync(path, 'utf8')) as BotSource[];
    return (Array.isArray(arr) ? arr : []).filter((s) =>
      s && ['rss', 'telegram', 'twitter', 'truthsocial'].includes(s.platform) && s.identifier);
  } catch {
    return [];
  }
}

/** کلیدهای سوشالِ منابعِ فعلی ربات — «platform:handle» (خالص) */
export function existingSocialKeys(srcs: BotSource[]): Set<string> {
  const out = new Set<string>();
  for (const s of srcs || []) {
    if (!s || !['telegram', 'twitter', 'truthsocial'].includes(s.platform)) continue;
    const h = (s.identifier || '').replace(/^@/, '').toLowerCase().trim();
    if (h) out.add(`${s.platform}:${h}`);
  }
  return out;
}

/** هندل‌های چرخهٔ توییت ربات (tweets.json) — ایکس + «truth/<hendel>» برای تروث (خالص) */
export function twitterAccountHandles(file: string): Set<string> {
  const out = new Set<string>();
  try {
    for (const acc of readTweetAccounts(file)) {
      const h = (acc.handle || '').replace(/^@/, '').toLowerCase().trim();
      if (h) out.add(acc.platform === 'truth' ? `truth/${h}` : h);
    }
  } catch { /* فایل نبود/خراب — خالی */ }
  return out;
}

function tehranParts(now: number): { dateKey: string; hour: number; dateFa: string } {
  const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const hh = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour12: false, hour: '2-digit' }).format(now));
  let dateFa = '';
  try {
    dateFa = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', dateStyle: 'long' }).format(now);
  } catch { dateFa = dateKey; }
  return { dateKey, hour: hh, dateFa };
}

// ═══════════════════════════════════════════════════════════════════════════════
// هوشمندی اشخاص (خواستهٔ ۲۳ دسامبر) — «هر هفته آخرین مسیولیت اشخاص رو رصد کنه و وقتی
// اشخاص جدیدی مسئولیت میگیرن به لیست اضافه بشن». ریشهٔ کار: توییت کاتز با عنوان «وزیر
// دفاع» رفته بود در حالی که او «وزیر دفاع سابق» است — نقش‌ها از رجیستری persons-roles.json
// (نگهدارندهٔ حکم‌های صحه‌گذاری‌شده) به faName فهرست حساب‌ها همگام می‌شوند. هر دور:
//  ۱) بذرِ اولیه از خودِ فهرست حساب‌ها (پرانتزِ faName)؛
//  ۲) دستهٔ اشخاصِ «کمترین بازبینی‌شده»؛ شواهد تیتری از گوگل‌نیوز؛ داوری مدل → حکم نقش؛
//  ۳) کشف انتصاب‌های تازه از تیترهای انتصاب — شخص + هندلِ در-تیتر با پروبِ وجودِ حساب؛
//  ۴) خروجی‌ها: persons-roles.json + tweets.json — کامیت به main توسط ورک‌فلو.
// ═══════════════════════════════════════════════════════════════════════════════

/** پرس‌وجوهای کشف انتصاب تازه — چرخشی با persons.cursor؛ هر دور ۲ تای بعدی */
export const APPOINTMENT_QUERIES: Array<{ q: string; lang: string }> = [
  { q: 'وزیر جدید', lang: 'fa' },
  { q: 'نخست وزیر جدید', lang: 'fa' },
  { q: 'سردبیل دولت', lang: 'fa' },
  { q: 'فرمانده جدید', lang: 'fa' },
  { q: 'سخنگوی جدید', lang: 'fa' },
  { q: 'appointed as new', lang: 'en' },
  { q: 'sworn in as', lang: 'en' },
  { q: 'new defense minister', lang: 'en' },
  { q: 'new prime minister', lang: 'en' },
  { q: 'new foreign minister', lang: 'en' },
];

export interface PersonsIntelOutcome {
  ran: boolean;
  reason?: string;
  checked: number;
  roleChanges: number;
  newAppointees: number;
  addedHandles: string[];
  tweetsChanged: boolean;
}

/** دورِ هوشمندی اشخاص — در فاز روزانه فراخوانده می‌شود؛ پاسدار فاصلهٔ هفتگی در state. */
export async function runPersonsIntel(state: ResearchState, nowIso: string, now: number): Promise<PersonsIntelOutcome> {
  const out: PersonsIntelOutcome = { ran: false, checked: 0, roleChanges: 0, newAppointees: 0, addedHandles: [], tweetsChanged: false };
  if (!RESEARCH_CFG.personsIntel) { out.reason = 'خاموش (RESEARCH_PERSONS_INTEL=0)'; return out; }
  const ps = state.persons ?? {};
  const last = ps.lastRunAt ? Date.parse(ps.lastRunAt) : NaN;
  if (Number.isFinite(last) && now - last < RESEARCH_CFG.personsIntelIntervalDays * 86_400_000) {
    out.reason = `دور قبلی تازه است (${RESEARCH_CFG.personsIntelIntervalDays}روزه)`;
    return out;
  }
  out.ran = true;
  try {
    const tweetsFile = process.env.BOT_TWEETS_FILE || 'bot/tweets.json';
    const accounts = readTweetAccounts(tweetsFile);
    if (accounts.length === 0) { out.reason = 'فهرست حساب‌ها خالی است'; return out; }
    // ۱) رجیستری + بذرِ اولیه از پرانتزِ faName — هر حساب ایکس یک شخصِ رصد‌شده است
    const registry = readPersonsRoles(RESEARCH_CFG.personsRolesFile);
    for (const acc of accounts) {
      if (acc.platform === 'truth') continue; // آینهٔ همان شخص در ایکس — یک‌بار رصد کافی است
      const known = registry.persons.some((p) => p.handle === acc.handle);
      if (known) continue;
      const nameFa = stripFaRoleParenthesis(acc.faName || acc.name || acc.handle);
      registry.persons.push({
        handle: acc.handle,
        platform: 'x',
        name: acc.name,
        nameFa,
        roleFa: roleFaFromFaName(acc.faName || ''),
        status: 'unknown',
      });
    }
    // ۲) دستهٔ «کمترین بازبینی‌شده» — ناشناخته‌ها اول؛ بعد کهنه‌ترین بازبینی
    const ordered = [...registry.persons]
      .map((p, i) => ({ p, i }))
      .sort((a, b) => {
        const ta = a.p.checkedAt ? Date.parse(a.p.checkedAt) : 0;
        const tb = b.p.checkedAt ? Date.parse(b.p.checkedAt) : 0;
        if (ta !== tb) return ta - tb;
        return a.i - b.i;
      })
      .slice(0, RESEARCH_CFG.personsBatch)
      .map(({ p }) => p);
    const evidenceByPerson: string[][] = [];
    for (const p of ordered) {
      // شواهد تیتری — نام لاتین برای غیرایرانی‌ها (تیترهای انگلیسی)؛ نام فارسی برای ایرانی‌ها
      const useFa = /[\u0600-\u06FF]/.test(p.nameFa || '');
      const q = useFa ? (p.nameFa || '') : (p.name || p.nameFa || '');
      const lang = useFa ? 'fa' : 'en';
      const hits: string[] = [];
      if (q && q.length >= 4) {
        const res = await httpGet(googleNewsSearchUrl(q, lang), 10_000, 'application/rss+xml,application/xml,*/*');
        if (res.ok) {
          for (const h of parseGoogleNewsXml(res.text, 12)) {
            if (h.at !== null && now - h.at > 45 * 86_400_000) continue; // فقط شواهد تازه (۴۵ روز)
            hits.push(`${h.title.slice(0, 110)}${h.at ? ` (${new Date(h.at).toISOString().slice(0, 10)})` : ''}`);
            if (hits.length >= 6) break;
          }
        }
      }
      evidenceByPerson.push(hits);
      await new Promise((r) => setTimeout(r, 400)); // فاصلهٔ مؤدبانه با گوگل‌نیوز
    }
    // داوری مدل — یک فراخوانی برای کل دسته
    const verdicts: Array<{ handle: string; person: { nameFa: string; name?: string; platform: 'x' | 'truth' }; verdict: import('./persons-intel').PersonIntelVerdict }> = [];
    if (ordered.length > 0) {
      const prompt = buildPersonsIntelPrompt(
        ordered.map((p) => ({ nameFa: p.nameFa, roleKnown: p.roleFa })),
        evidenceByPerson
      );
      const ai = await chainCall(prompt, 'داوری نقش‌ها بر پایهٔ شواهد تیترها:', { maxTokens: 1600, timeoutMs: 60_000 });
      if (ai.ok && ai.content) {
        const parsed = parsePersonsIntelVerdict(ai.content, ordered.length);
        parsed.forEach((v, i) => {
          const p = ordered[v.n - 1] ?? ordered[i];
          if (!p) return;
          verdicts.push({ handle: p.handle, person: { nameFa: p.nameFa, name: p.name, platform: p.platform }, verdict: v });
        });
      } else {
        console.warn('⚠️ هوشمندی اشخاص: داوری مدل این دور ننشست — هفتهٔ بعد دوباره');
      }
    }
    const applied = applyPersonsVerdict(registry, accounts, verdicts, nowIso);
    out.checked = ordered.length;
    out.roleChanges = applied.changed.length;
    out.tweetsChanged = applied.tweetsChanged;
    for (const c of applied.changed) {
      console.log(`👔 هوشمندی اشخاص: ${c.handle} «${c.fromRole || '—'}» → «${c.toRole}» (${c.status})${c.evidence ? ` — شاهد: ${c.evidence.slice(0, 70)}` : ''}`);
    }
    // ۳) کشف انتصاب‌های تازه — تیترهای انتصاب → شخص + هندلِ در-تیتر → پروبِ وجود
    const aqCursor = Number(ps.cursor) || 0;
    const pickedQueries: Array<{ q: string; lang: string }> = [];
    for (let i = 0; i < 2; i++) pickedQueries.push(APPOINTMENT_QUERIES[(aqCursor + i) % APPOINTMENT_QUERIES.length]);
    ps.cursor = (aqCursor + 2) % APPOINTMENT_QUERIES.length;
    const appointHeadlines: string[] = [];
    for (const aq of pickedQueries) {
      const res = await httpGet(googleNewsSearchUrl(aq.q, aq.lang), 10_000, 'application/rss+xml,application/xml,*/*');
      if (!res.ok) continue;
      for (const h of parseGoogleNewsXml(res.text, 12)) {
        if (h.at !== null && now - h.at > 21 * 86_400_000) continue; // انتصاب: فقط ۳ هفتهٔ اخیر
        appointHeadlines.push(h.title.slice(0, 130));
        if (appointHeadlines.length >= 24) break;
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    if (appointHeadlines.length > 0) {
      const ap = await chainCall(buildAppointmentsPrompt(appointHeadlines), 'کشف انتصاب‌های تازه:', { maxTokens: 900, timeoutMs: 45_000 });
      if (ap.ok && ap.content) {
        const appointees = parseAppointmentsVerdict(ap.content);
        for (const a of appointees) {
          // هندل فقط وقتی در خود تیترها آمده — پروبِ وجودِ واقعی حساب پیش از افزودن
          if (a.handle) {
            const probe = await fetchTweetTimeline(a.handle, 10_000);
            if (!probe.ok) {
              console.warn(`⚠️ هوشمندی اشخاص: هندل @${a.handle} برای «${a.nameFa}» در دسترس نبود (${probe.error || 'نامعلوم'}) — افزوده نشد (صادقانه)`);
              a.handle = undefined; // هندل را رها کن؛ نقش در رجیستری ثبت می‌شود
            }
          }
          const r = addNewAppointee(registry, accounts, a, nowIso);
          if (r.tweetAdded) {
            out.addedHandles.push(a.handle || '');
            out.tweetsChanged = true;
            console.log(`➕ مسئول تازه به فهرست توییت ربات رفت: @${a.handle} — «${a.nameFa} (${a.roleFa})»${a.evidence ? ` — شاهد: ${a.evidence.slice(0, 70)}` : ''}`);
          } else if (r.added) {
            console.log(`👁 نقش تازه دیده شد (بدون هندلِ در-تیتر): «${a.nameFa} (${a.roleFa})» — در رجیستری ثبت شد`);
          }
          if (r.added) out.newAppointees += 1;
        }
      }
    }
    // ۴) خروجی‌ها — رجیستری همیشه؛ فهرست حساب‌ها فقط اگر تغییر کرد
    if (!RESEARCH_CFG.dry) {
      writePersonsRoles(RESEARCH_CFG.personsRolesFile, registry);
      if (out.tweetsChanged) writeFileSync(tweetsFile, JSON.stringify(accounts, null, 1) + '\n');
    }
    // state — پاسدار هفتگی + گزارش تغییرات
    state.persons = {
      ...ps,
      lastRunAt: nowIso,
      log: [...(ps.log || []), ...applied.changed.map((c) => ({ at: nowIso, handle: c.handle, fromRole: c.fromRole, toRole: c.toRole, status: c.status, evidence: c.evidence }))].slice(-40),
    };
    console.log(`🧠 هوشمندی اشخاص: ${enToFaDigits(String(out.checked))} شخص بازبینی شد · ${enToFaDigits(String(out.roleChanges))} تغییر نقش · ${enToFaDigits(String(out.addedHandles.length))} حساب تازه${out.reason ? '' : ''}`);
  } catch (e) {
    console.error('❌ فاز هوشمندی اشخاص شکست خورد (بقیهٔ اجرا ادامه می‌یابد):', e instanceof Error ? e.message : String(e));
  }
  return out;
}

// ---------- اجرا ----------

interface RunSummary {
  mode: string;
  fetched: number;
  clusters: number;
  storiesNew: number;
  storiesSeen: number;
  wideQueries: number;
  wideHits: number;
  candidatesNew: number;
  /** بذرهای تازهٔ فهرست‌شده که این اجرا وارد صف شدند */
  seedsNew: number;
  /** خطوط خبری تازهٔ ساخته‌شده (خواستهٔ ۲۲ دسامبر) */
  linesNew: number;
  /** اتصال‌های مفهومیِ ثبت‌شده در این اجرا — «بازنشر با ویرایشِ از-دست‌رفته در خوشه‌بندی» */
  semanticJoins: number;
  promoted: string[];
  reportFile: string;
  notified: boolean;
  /** اشخاص بازبینی‌شدهٔ دور هوشمندی (۲۳ دسامبر) */
  personsChecked?: number;
  personsRoleChanges?: number;
  personsAdded?: string[];
  error?: string;
}

export async function runResearch(): Promise<RunSummary> {
  const summary: RunSummary = {
    mode: 'provenance', fetched: 0, clusters: 0, storiesNew: 0, storiesSeen: 0,
    wideQueries: 0, wideHits: 0, candidatesNew: 0, seedsNew: 0, linesNew: 0, semanticJoins: 0,
    promoted: [], reportFile: '', notified: false,
  };
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const tz = tehranParts(now);
  const state = loadResearchState(RESEARCH_CFG.stateFile);
  const srcs0 = loadSources(RESEARCH_CFG.sourcesFile);
  const srcs = RESEARCH_CFG.maxFetchSources > 0 ? srcs0.slice(0, RESEARCH_CFG.maxFetchSources) : srcs0;

  // حالت اجرا: دستی (پرچم) > خودکار (اولین اجرای بعد از ۴ بامداد تهران، روزانه)
  const daily = RESEARCH_CFG.forceDaily
    || (!RESEARCH_CFG.provenanceOnly && tz.hour >= 4 && state.lastDiscoveryDateKey !== tz.dateKey);
  summary.mode = daily ? 'provenance+daily' : 'provenance';

  // ═══ فاز ۱ — ردیابی منشأ: منابع → خوشهٔ بین‌منبعی → نخستین گوینده ═══
  try {
    const { items } = await fetchAllSources(srcs);
    summary.fetched = items.length;
    const windowStart = now - RESEARCH_CFG.windowHours * 3600_000;
    const stampd = items.filter((it) =>
      it.publishedAt && it.publishedAt.getTime() >= windowStart && (it.content || '').length >= 40);
    const byId = new Map<string, BotItem>(stampd.map((it) => [it.id, it] as const));
    const hItems: HourlyItem[] = stampd.map((it) => ({
      id: it.id, source: it.sourceName, text: it.content, at: it.publishedAt!.toISOString(), cat: it.category,
    }));
    const clusters = mergeSimilarItems(hItems, 0.42);
    summary.clusters = clusters.length;
    const matchSince = now - RESEARCH_CFG.windowHours * 2 * 3600_000;
    const updatedStories: ResearchStory[] = [];
    // پادبند سوشال (خواستهٔ ۲۲ دسامبر) — نامزدِ سوشالِ از-پیش-پوشش‌داده‌شده نمی‌سازیم
    const existingSocial = existingSocialKeys(srcs0);
    const tweetHandles = twitterAccountHandles(process.env.BOT_TWEETS_FILE || 'bot/tweets.json');

    for (const cl of clusters) {
      // اعضا با مُهر زمان + خودِ BotItem (زبان/منطق/لینک) — از ids خوشه
      const memberItems = cl.ids.map((id) => byId.get(id)).filter((b): b is BotItem => !!b);
      if (memberItems.length === 0) continue;
      const members: StoryMember[] = memberItems.map((b) => ({ source: b.sourceName, text: b.content, at: (b.publishedAt ?? new Date()).getTime() }));
      const verdict = firstSourceOf(members);
      const title = storyTitleOf(cl.text);
      const existing = findExistingStory(state.stories, cl.text, matchSince);
      const isNew = !existing;
      const memberSources = [...new Set(memberItems.map((b) => b.sourceName))];
      let story: ResearchStory;
      if (isNew) {
        story = {
          key: storyKeyOf(cl.text),
          title,
          firstSource: verdict.first || '',
          firstAt: verdict.firstAt ? new Date(verdict.firstAt).toISOString() : null,
          viaAttribution: verdict.viaAttribution,
          seenIn: [],
          international: memberItems.some((b) => b.language !== 'fa' || b.region !== 'ایران'),
          multi: verdict.multi,
          importance: importanceScore(cl.text),
          firstSeenAt: nowIso,
          lastSeenAt: nowIso,
        };
        state.stories[story.key] = story;
        summary.storiesNew += 1;
      } else {
        story = existing;
        summary.storiesSeen += 1;
      }
      // اصلاح نخست‌گویی فقط با شاهدِ قوی‌تر (مُهر کهنه‌تر)؛ امتیازِ منبع قبلی با reassign بازپرداخت می‌شود
      const prevFirstAt = story.firstAt ? Date.parse(story.firstAt) : null;
      let prevFirst: string | undefined;
      if (verdict.first && verdict.firstAt) {
        if (!story.firstSource || story.firstSource === '' || prevFirstAt === null || verdict.firstAt < prevFirstAt) {
          prevFirst = story.firstSource || undefined;
          story.firstSource = verdict.first;
          story.firstAt = new Date(verdict.firstAt).toISOString();
          story.viaAttribution = verdict.viaAttribution;
        }
      }
      story.multi = story.multi || verdict.multi;
      story.importance = Math.max(story.importance, importanceScore(cl.text));
      story.international = story.international || memberItems.some((b) => b.language !== 'fa' || b.region !== 'ایران');
      story.lastSeenAt = nowIso;
      for (const b of memberItems) if (!story.seenIn.includes(b.sourceName)) story.seenIn.push(b.sourceName);
      const withUrl = memberItems.find((b) => b.url);
      if (withUrl?.url) story.sampleUrl = withUrl.url;
      // ── کارنامهٔ منابع — دقیقاً یک‌بار شمارش در عمر داستان + دلتاهای مجاز (ضد تورم) ──
      const alreadyScored = !!story.scoredAt;
      if (!alreadyScored && story.firstSource && story.firstAt) {
        // نخستین شمارش: نخست‌گویی + همهٔ دنباله‌روهای کنونی
        applyVerdictToScores(state.scores, {
          first: story.firstSource,
          firstAt: Date.parse(story.firstAt),
          viaAttribution: story.viaAttribution,
          earliestPublisher: verdict.earliestPublisher,
          voice: verdict.voice,
          multi: verdict.multi,
        }, members, nowIso);
        story.scoredAt = nowIso;
        story.scoredSources = memberSources;
      } else {
        // داستانِ شمرده‌شده: (الف) منشأ عوض شد → فقط جابه‌جایی امتیاز نخست‌گویی؛ (ب) دنباله‌رو تازه → فقط همان
        if (prevFirst && prevFirst !== story.firstSource) {
          reassignFirstSource(state.scores, prevFirst, story.firstSource, nowIso);
        }
        const scoredBefore = new Set(story.scoredSources ?? []);
        const lateMembers = members.filter((m) => !scoredBefore.has(m.source));
        if (lateMembers.length > 0 && story.firstSource) {
          applyLateMembersToScores(state.scores, story, lateMembers);
          story.scoredSources = [...new Set([...(story.scoredSources ?? []), ...memberSources])];
        }
      }
      // نامزد از ارجاع‌ها: منشأِ ارجاع‌شده که منبع ربات نیست → «معدن ارجاع‌ها»
      for (const b of memberItems) {
        for (const hit of extractAttributions(b.content)) {
          if (!hit.outlet || hit.outlet === b.sourceName) continue;
          if (isKnownSource(srcs0, { name: hit.outletEn || hit.outlet, domain: hit.domain ?? null, feedUrl: null })) continue;
          if (isNonNewsDomain(hit.domain ?? null)) continue; // پادبند: دامنهٔ غیرخبری نامزد نمی‌شود
          if (isAggregatorDomain(hit.domain ?? null)) continue; // تجمیع‌گر — نامزدِ «دست اول» نمی‌شود
          const before = Object.keys(state.candidates).length;
          addCandidateEvidence(state, {
            name: hit.outlet, domain: hit.domain ?? null, language: hit.known ? 'en' : 'fa',
            kind: 'attrib', nowIso,
          });
          if (Object.keys(state.candidates).length > before) summary.candidatesNew += 1;
        }
        // ── نامزد سوشال از دل خبر (خواستهٔ ۲۲ دسامبر): پیوندهای t.me/x.com/truthsocial +
        //    اشاره‌های «@X در تلگرام/توییتر/تروث» — هر اشاره یک شاهدِ «ارجاع» است ──
        for (const ref of extractSocialRefs(b.content)) {
          if (existingSocial.has(`${ref.platform}:${ref.handle}`)) continue; // از پیش منبعِ ربات است
          if (tweetHandles.has(ref.handle) || tweetHandles.has(`truth/${ref.handle}`)) continue; // چرخهٔ توییت ربات پوششش می‌دهد
          const before = Object.keys(state.candidates).length;
          addCandidateEvidence(state, {
            name: socialDisplayName(ref.platform, ref.handle),
            domain: null, language: b.language || 'fa', region: b.region,
            platform: ref.platform, handle: ref.handle,
            kind: 'attrib', nowIso,
          });
          if (Object.keys(state.candidates).length > before) summary.candidatesNew += 1;
        }
      }
      updatedStories.push(story);
    }
    state.lastProvenanceAt = nowIso;

    // ═══ فاز ۱.۵ — خط خبری: مفهوم یکسان با ویرایش (خواستهٔ ۲۲ دسامبر) ═══
    // داستانِ مهمِ بدون-خط با پالایش اولیهٔ سست به خطوط کاندید می‌رسد؛ داوری مفهومی مدل
    // (سقف هر اجرا) نسخه‌های «دستکاری‌شده» را در همان خط دنبال می‌کند؛ بدون کاندید = خط تازه.
    if (RESEARCH_CFG.newsline) {
      const joinSince = now - RESEARCH_CFG.newslineJoinWindowHours * 3600_000;
      let aiCalls = 0;
      /** خط تازه بساز — کلیدِ تکراری: عضوِ تازه در همان خط می‌نشیند (جای هم را نمی‌گیرند) */
      const foundLine = (concept: string, m: LineMember, story: ResearchStory): void => {
        const key = lineKeyOf(concept);
        const existing = state.lines[key];
        if (existing) {
          recordLineMember(existing, m);
          story.lineOf = key;
          return;
        }
        const line = newNewsLine(concept, m.source, m.at, m, nowIso);
        state.lines[line.key] = line;
        story.lineOf = line.key;
        summary.linesNew += 1;
      };
      for (const story of updatedStories) {
        if (story.importance < RESEARCH_CFG.newslineImportanceMin) continue;
        const myLine = story.lineOf ? state.lines[story.lineOf] : undefined;
        if (myLine) { myLine.lastAt = nowIso; continue; } // عضو قدیمی — فقط تازگی خط
        const triedAt = story.lineTriedAt ? Date.parse(story.lineTriedAt) : NaN;
        if (Number.isFinite(triedAt) && now - triedAt < 6 * 3600_000) continue; // پسخورد ۶ ساعته
        const member: LineMember = {
          storyKey: story.key,
          source: story.firstSource || story.seenIn[0] || '؟',
          at: story.firstAt || story.firstSeenAt,
          title: story.title,
          lexicalSim: 1,
          joinedBy: 'lexical',
          joinedAt: nowIso,
        };
        const shortlist = lineShortlist(story.title, state.lines, joinSince);
        if (shortlist.length === 0) {
          // هیچ خطِ مرتبطی نیست → خط تازه (عضو بنیان‌گر) — بدون فراخوانی مدل
          foundLine(conceptOf(story.title), member, story);
          continue;
        }
        if (aiCalls >= RESEARCH_CFG.newslineAiCap) { story.lineTriedAt = nowIso; continue; } // سقف مدل — اجرای بعد دوباره
        aiCalls += 1;
        const concepts = shortlist.map((l) => l.concept);
        const { system, user } = buildLineMatchPrompt(story.title, concepts);
        const ai = await chainCall(system, user, { maxTokens: 220, timeoutMs: 45_000 });
        if (!ai.ok) { story.lineTriedAt = nowIso; continue; } // خطای مدل — داوری نشد؛ بعداً دوباره
        const idx = parseLineMatch(ai.content, concepts.length);
        if (idx === null) {
          // داوری: مفهوم متفاوت → خط تازه مستقل
          foundLine(conceptOf(story.title), member, story);
          story.lineTriedAt = nowIso;
          continue;
        }
        const line = shortlist[idx - 1];
        const sim = lexicalSimOf(story.title, line.concept);
        const res = recordLineMember(line, { ...member, lexicalSim: sim, joinedBy: 'semantic' });
        story.lineOf = line.key;
        story.lineTriedAt = nowIso;
        if (res.added) {
          summary.semanticJoins += 1;
          if (sim < 0.28) console.log(`🔗 خط خبری: «${story.title.slice(0, 60)}…» مفهوماً به «${line.concept.slice(0, 60)}…» پیوست (شباهت واژگانی ${Math.round(sim * 100)}٪ — بازنشر ویرایش‌شده)`);
        }
      }
      console.log(`خطوط خبری: ${summary.linesNew} تازه · ${summary.semanticJoins} اتصال مفهومی (${aiCalls} داوری مدل)`);
    }

    // ═══ فاز ۲ — جست‌وجوی گسترده: همان خبر در منابع بیرونی ═══
    const existingDomains = sourceDomains(srcs0);
    const widePool = updatedStories
      .filter((s) => !s.wideSearchedAt && s.importance >= RESEARCH_CFG.wideImportanceMin && (s.international || s.multi))
      .sort((a, b) => b.importance - a.importance)
      .slice(0, RESEARCH_CFG.wideQueries);
    for (const story of widePool) {
      const q = buildSearchQuery(story.title);
      story.wideSearchedAt = nowIso;
      if (!q || q.length < 4) continue;
      // تخریبِ سازگارانه: گوگل‌نیوزِ فارسی پرس‌وجوی چندواژه‌ای را سخت AND می‌گیرد و غالباً
      // صفر نتیجه می‌دهد (یافتهٔ واقعی: «نتانیاهو آیزنکوت» = ۰، اما هر واژه جدا = ۷۴/۱۴)؛
      // نردبان: پرس‌وجوی کامل → ۲ واژهٔ نخست → تک‌واژهٔ شناسه — تطبیق نهایی داستان را جدا می‌کند
      const terms = q.split(' ').filter(Boolean);
      const attempts = [q];
      if (terms.length > 2) attempts.push(terms.slice(0, 2).join(' '));
      if (terms.length > 1) attempts.push(terms[0]);
      let hits: NewsSearchHit[] = [];
      let lang = 'fa';
      for (const attempt of attempts) {
        if (!attempt || attempt.length < 4) continue;
        lang = /^[a-z]/.test(attempt.split(' ')[0]) ? 'en' : 'fa';
        const res = await httpGet(googleNewsSearchUrl(attempt, lang), 12_000, 'application/rss+xml,application/xml,*/*');
        if (!res.ok) continue;
        summary.wideQueries += 1;
        hits = parseGoogleNewsXml(res.text, 30);
        if (hits.length > 0) break;
      }
      if (hits.length === 0) continue;
      for (const hit of hits) {
        if (!hitMatchesStory(hit, story)) continue;
        summary.wideHits += 1;
        // مُهر کهنه‌تر در دامنهٔ بیرونی → اصلاح نخستین گوینده (امتیاز قبلی بازگشته)
        if (hit.at && story.firstAt && hit.at < Date.parse(story.firstAt)) {
          const prev = story.firstSource;
          story.firstSource = hit.outletName;
          story.firstAt = new Date(hit.at).toISOString();
          story.viaAttribution = null;
          reassignFirstSource(state.scores, prev, hit.outletName, nowIso);
        }
        if (existingDomains.has(hit.domain)) continue;
        if (isNonNewsDomain(hit.domain)) continue; // سوشال‌مدیا/دانشنامه — داستان می‌سازد، منبعِ ربات نمی‌شود
        if (isAggregatorDomain(hit.domain)) continue; // تجمیع‌گر — نامزدِ «دست اول» نمی‌شود
        const before = Object.keys(state.candidates).length;
        addCandidateEvidence(state, { name: hit.outletName, domain: hit.domain, language: lang, kind: 'search', nowIso });
        if (Object.keys(state.candidates).length > before) summary.candidatesNew += 1;
      }
    }
  } catch (e) {
    summary.error = `provenance: ${e instanceof Error ? e.message : String(e)}`;
    console.error('❌ فاز ردیابی منشأ شکست خورد (بقیهٔ اجرا ادامه می‌یابد):', summary.error);
  }

  // ═══ فاز ۳ — روزانه: کشف منبع، ارتقا، آمار، گزارش ═══
  const promotedToday: Array<{ at: string; name: string; domain: string | null; evidence: string }> = [];
  let reportMd = '';
  /** خطوط خبری برتر بازه — در فاز روزانه پر می‌شود؛ در اعلان مدیر هم می‌آید */
  let linesTop: NewsLine[] = [];
  if (daily) {
    try {
      const existingDomains = sourceDomains(srcs0);
      // ۳-الف) بذر منابع شناخته‌شده (خبرگزاری‌ها/شبکه‌های جهانی و ایران) — ایدمپوتنت؛
      // فقط نامزدهای تازه ثبت می‌شوند، ارتقا همان پنج شرط با آستانهٔ بذر است
      summary.seedsNew = seedCandidates(state, SEED_SOURCES, existingDomains, nowIso);
      if (summary.seedsNew > 0) console.log(`🌱 بذرهای تازه در صف پژوهش: ${summary.seedsNew}`);
      // ۳-الف‌ب) بذرهای سوشال (خواستهٔ ۲۲ دسامبر) — ۱۴ کانال تلگرام پروب‌شده + حساب‌های ایکسِ
      // خبرسازان سرشناس؛ همان شواهدِ واقعی + پادبندهای کامل؛ نامزدِ تکراری با منابع/چرخهٔ توییت نمی‌نشیند
      const tweetHandlesNow = twitterAccountHandles(process.env.BOT_TWEETS_FILE || 'bot/tweets.json');
      const socialSeedsNew = seedSocialCandidates(state, SOCIAL_SEEDS, existingSocialKeys(srcs0), tweetHandlesNow, nowIso);
      if (socialSeedsNew > 0) console.log(`🌱 بذرهای سوشالِ تازه در صف پژوهش: ${socialSeedsNew}`);
      summary.seedsNew += socialSeedsNew;
      // ۳-ب) جست‌وجوی متای چرخشی — کشف منابع جدید
      const picked: Array<typeof META_QUERIES[number]> = [];
      for (let i = 0; i < RESEARCH_CFG.metaQueries; i++) {
        picked.push(META_QUERIES[(state.metaCursor + i) % META_QUERIES.length]);
      }
      state.metaCursor = (state.metaCursor + RESEARCH_CFG.metaQueries) % META_QUERIES.length;
      for (const mq of picked) {
        const res = await httpGet(googleNewsSearchUrl(mq.q, mq.lang), 12_000, 'application/rss+xml,application/xml,*/*');
        if (!res.ok) continue;
        for (const hit of parseGoogleNewsXml(res.text, 30)) {
          if (existingDomains.has(hit.domain)) continue;
          if (isNonNewsDomain(hit.domain)) continue; // سوشال‌مدیا/دانشنامه — نامزد منبع نمی‌شود
          if (isAggregatorDomain(hit.domain)) continue; // تجمیع‌گر — نامزدِ «دست اول» نمی‌شود
          if (isKnownSource(srcs0, { name: hit.outletName, domain: hit.domain, feedUrl: null })) continue;
          const before = Object.keys(state.candidates).length;
          addCandidateEvidence(state, { name: hit.outletName, domain: hit.domain, language: mq.lang, region: mq.region, kind: 'search', nowIso });
          if (Object.keys(state.candidates).length > before) summary.candidatesNew += 1;
        }
      }
      // ۳-ج) کاوش فید (سقف روزانه) — فیدِ شناختهٔ بذر مستقیم آزموده می‌شود؛
      // شکستِ پیاپیِ فید شناخته → حذف و کاوش دامنه (۴ شکست؛ ضد فیدهای مرده)
      let probed = 0;
      const observing = Object.values(state.candidates)
        .filter((c) => c.status === 'observing' && !c.feedOk && (c.feedUrl || c.domain) && candidateScore(c) >= 2)
        .sort((a, b) => candidateScore(b) - candidateScore(a));
      for (const c of observing) {
        if (probed >= RESEARCH_CFG.feedProbes) break;
        probed += 1;
        if (c.feedUrl) {
          const r = await httpGet(c.feedUrl, 10_000, 'application/rss+xml,application/xml,*/*');
          if (r.ok && feedLooksValid(r.text)) { c.feedOk = true; c.feedFails = 0; }
          else {
            c.feedFails = (c.feedFails ?? 0) + 1;
            if (c.feedFails >= 4) c.feedUrl = null; // فید شناخته از کار افتاده → کاوش دامنه
          }
        } else if (c.domain) {
          const { feedUrl } = await probeDomainFeed(c.domain);
          if (feedUrl) { c.feedUrl = feedUrl; c.feedOk = true; }
        }
      }
      // ۳-ج‌ب) کاوش سوشال (سقف روزانه — خواستهٔ ۲۲ دسامبر) — تلگرام t.me/s/، ایکس سندیکاسیون،
      // تروث فقط آرشیوی؛ نامزدِ سوشالِ بی‌شاهد (امتیاز <۲) کاوش نمی‌شود (همان انضباط دامنه‌ای)
      // ۲۳ دسامبر — «۳ روز شاهد» (خودکار): (۱) بذرهای سوشالِ فهرست‌شده بی‌امتیاز هم کاوش
      // می‌شوند (فهرستِ دستی = پیش‌انتخاب؛ شاهدشان همین پروب‌های واقعی است) و (۲) بذر تلگرامیِ
      // سالم که هنوز ۳ روز شاهد ندارد هر روز دوباره کاوَش می‌شود تا روزهای شاهدش جمع شود.
      let socialProbed = 0;
      const socialObserving = Object.values(state.candidates)
        .filter((c) => {
          if (c.status !== 'observing' || !c.platform || c.platform === 'rss' || !c.handle) return false;
          const witnessPending = c.seeded && c.platform === 'telegram' && (c.feedOkDays ?? 0) < RESEARCH_CFG.promoteMinFeedOkDays;
          if (witnessPending) return true; // بذر تلگرامی — شاهد جمع می‌شود (چه feedOk چه نه)
          return !c.feedOk && candidateScore(c) >= 2; // همان قاعدهٔ ۲۲ دسامبر
        })
        .sort((a, b) => candidateScore(b) - candidateScore(a));
      for (const c of socialObserving) {
        if (socialProbed >= RESEARCH_CFG.socialProbes) break;
        socialProbed += 1;
        await probeSocialCandidate(c, tz.dateKey);
      }
      // ۳-د) ارتقا — پنج شرط + سقف روزانه/کل؛ فقط append به sources.json
      let currentSources = loadSources(RESEARCH_CFG.sourcesFile);
      for (const c of Object.values(state.candidates)) {
        if (shouldRejectCandidate(c, now)) {
          c.status = 'rejected';
          c.note = 'بی‌شاهد در ۱۴ روز / بیش از ۳۰ روز زیر نظر';
          continue;
        }
        if (promotedToday.length >= RESEARCH_CFG.promotePerDay) break;
        if (!shouldPromoteCandidate(c, now, {
          minScore: RESEARCH_CFG.promoteMinScore, minScoreSeeded: RESEARCH_CFG.promoteMinScoreSeeded, minDays: RESEARCH_CFG.promoteMinDays,
          minFeedOkDays: RESEARCH_CFG.promoteMinFeedOkDays,
          promotedToday: promotedToday.length, perDay: RESEARCH_CFG.promotePerDay,
          totalSources: currentSources.length, maxSources: RESEARCH_CFG.maxSources,
        })) continue;
        if (isKnownSource(currentSources, { name: c.name, domain: c.domain, feedUrl: c.feedUrl, platform: c.platform, handle: c.handle })) continue;
        // پادبند سوشال (خواستهٔ ۲۲ دسامبر) — نامزدِ تکراری با چرخهٔ توییت ربات (فرد/مقام)
        // هرگز ارتقا نمی‌گیرد (دوباره‌مانیتورینگ ممنوع)؛ تروثِ غیر از آرشیوی ترامپ فید عمومی ندارد
        if (c.platform === 'truthsocial') {
          if (c.handle?.toLowerCase() !== 'realdonaldtrump') { continue; } // بدون آرشیو عمومی — قابلیت ارتقا ندارد
          if (tweetHandlesNow.has(`truth/${c.handle.toLowerCase()}`)) { c.status = 'rejected'; c.note = 'از پیش در چرخهٔ توییت ربات (tweets.json)'; continue; }
        }
        if (c.platform === 'twitter' && tweetHandlesNow.has(c.handle?.toLowerCase() || '')) {
          c.status = 'rejected';
          c.note = 'از پیش در چرخهٔ توییت ربات (tweets.json)';
          continue;
        }
        const entry = buildPromotedSource(c);
        currentSources = [...currentSources, entry];
        c.status = 'promoted';
        c.promotedAt = nowIso;
        const logEntry = {
          at: nowIso, name: entry.name, domain: c.domain,
          evidence: `رجوع منابع دیگر: ${c.attribCredited} · دیده‌شدن در جست‌وجو: ${c.searchHits} · نخست‌گویی بیرونی: ${c.externalFirsts} · ${daysObservedOf(c, now)} روز زیر نظر${c.platform === 'telegram' && c.seeded ? ` · ${c.feedOkDays ?? 0} روز شاهد زنده (t.me/s/)` : ''}${c.seeded ? ' · بذر فهرست‌شده' : ''}`,
        };
        promotedToday.push(logEntry);
        state.promotedLog.push(logEntry);
      }
      if (promotedToday.length > 0 && !RESEARCH_CFG.dry) {
        writeFileSync(RESEARCH_CFG.sourcesFile, JSON.stringify(currentSources, null, 1) + '\n');
      }
      // ۳-س) هوشمندی اشخاص — رصد هفتگی مسئولیت‌ها + افزودن مسئولان تازه (۲۳ دسامبر):
      // رجیستری persons-roles.json و faName فهرست توییت‌ها زنده به‌روز می‌شوند؛ ورک‌فلو
      // هر دو فایل را به main کامیت می‌کند و ربات چرخهٔ بعد همین‌جا می‌خواند.
      const personsOut = await runPersonsIntel(state, nowIso, now);
      summary.personsChecked = personsOut.checked;
      summary.personsRoleChanges = personsOut.roleChanges;
      summary.personsAdded = personsOut.addedHandles;
      if (!personsOut.ran && personsOut.reason) console.log(`ℹ️ هوشمندی اشخاص این اجرا نشد: ${personsOut.reason}`);
      // ۳-ت) آمار + تاریخچه + گزارش
      const statsAll = computeFirstSourceStats(state.stories, now, { windowDays: RESEARCH_CFG.statsWindowDays, importantMin: RESEARCH_CFG.importantMin });
      const statsIntl = computeFirstSourceStats(state.stories, now, { windowDays: RESEARCH_CFG.statsWindowDays, importantMin: RESEARCH_CFG.importantMin, internationalOnly: true });
      state.statsHistory.push({ dateKey: tz.dateKey, tracked: statsAll.tracked, top: statsAll.rows.slice(0, 10) });
      if (state.statsHistory.length > 60) state.statsHistory = state.statsHistory.slice(-60);
      const linesTopNow = topNewsLines(state.lines, now - RESEARCH_CFG.statsWindowDays * 86_400_000, 2, 12);
      linesTop = linesTopNow;
      const observingTop = Object.values(state.candidates)
        .filter((c) => c.status === 'observing')
        .map((c) => ({ name: c.name, domain: c.domain, score: candidateScore(c), days: daysObservedOf(c, now), feedOk: c.feedOk }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      reportMd = buildReportMarkdown({
        dateFa: tz.dateFa, dateKey: tz.dateKey,
        stats: statsAll, intlStats: statsIntl,
        scores: state.scores,
        promotedToday,
        observingTop,
        newsLines: linesTop,
        semanticJoins: summary.semanticJoins,
        totals: {
          stories: Object.keys(state.stories).length,
          sources: srcs0.length,
          candidates: Object.values(state.candidates).filter((c) => c.status === 'observing').length,
          seeded: Object.values(state.candidates).filter((c) => c.status === 'observing' && c.seeded).length,
        },
      });
      if (RESEARCH_CFG.reportFile && !RESEARCH_CFG.dry) {
        try {
          mkdirSync(dirname(RESEARCH_CFG.reportFile), { recursive: true });
          writeFileSync(RESEARCH_CFG.reportFile, reportMd);
          summary.reportFile = RESEARCH_CFG.reportFile;
        } catch (e) {
          console.error('❌ نوشتن گزارش ناموفق:', e instanceof Error ? e.message : String(e));
        }
      } else {
        summary.reportFile = '(dry-run — گزارش در کنسول)';
      }
      state.lastDiscoveryDateKey = tz.dateKey;
    } catch (e) {
      summary.error = `${summary.error ? `${summary.error} | ` : ''}daily: ${e instanceof Error ? e.message : String(e)}`;
      console.error('❌ فاز روزانه شکست خورد:', e instanceof Error ? e.message : String(e));
    }
  }

  // ═══ فاز ۴ — هرس، ذخیره، اعلان مدیر ═══
  trimStories(state.stories, RESEARCH_CFG.storyCap, 30 * 86_400_000, now);
  trimLines(state.lines, RESEARCH_CFG.storyCap, 30 * 86_400_000, now);
  if (!RESEARCH_CFG.dry) {
    try {
      saveResearchState(RESEARCH_CFG.stateFile, state);
    } catch (e) {
      summary.error = `${summary.error ? `${summary.error} | ` : ''}save: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  if (daily && RESEARCH_CFG.notify) {
    const token = (process.env.BALE_BOT_TOKEN || '').trim();
    const chat = (process.env.BALE_ADMIN_CHAT || '').trim();
    if (token && chat) {
      try {
        const text = buildNotifyText({
          dateFa: tz.dateFa,
          stats: computeFirstSourceStats(state.stories, now, { windowDays: RESEARCH_CFG.statsWindowDays, importantMin: RESEARCH_CFG.importantMin }),
          promotedToday,
          newsLines: linesTop,
          observingTop: Object.values(state.candidates)
            .filter((c) => c.status === 'observing')
            .map((c) => ({ name: c.name, score: candidateScore(c) }))
            .sort((a, b) => b.score - a.score),
        });
        await baleApi(token, 'sendMessage', { chat_id: chat, text });
        summary.notified = true;
      } catch (e) {
        console.error('❌ ارسال گزارش به مدیر ناموفق (اجرا ادامه می‌یابد):', e instanceof Error ? e.message : String(e));
      }
    } else {
      console.log('ℹ️ اعلان مدیر خواسته شد اما BALE_BOT_TOKEN/BALE_ADMIN_CHAT تنظیم نیست');
    }
  }
  summary.promoted = promotedToday.map((p) => p.name);
  if (reportMd && RESEARCH_CFG.dry) {
    console.log('\n===== پیش‌نمایش گزارش (dry-run) =====');
    console.log(reportMd);
    console.log('===== پایان پیش‌نمایش =====\n');
  }
  return summary;
}

if (import.meta.main) {
  runResearch()
    .then((s) => {
      console.log('=== خلاصهٔ پژوهش ===');
      console.log(JSON.stringify(s, null, 2));
    })
    .catch((e) => {
      console.error('❌ خطای مهلک پژوهش:', e instanceof Error ? e.stack || e.message : e);
      process.exitCode = 1;
    });
}
