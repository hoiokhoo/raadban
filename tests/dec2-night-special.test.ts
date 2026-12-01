/**
 * خواستهٔ کاربر — ۲ دسامبر ۲۰۲۶:
 * ۱) «نقشه رو اشتباهی حذف کردی! نقشه ای که رادار هواشناسی رو نشون میدادو حذف کردی و خام رو
 *    نگه داشتی!!!» — گیف پیش‌بینی ۲۴ساعتهٔ بارش (نقشهٔ رادار هواشناسی) بازگشت؛ گیف رادار
 *    خام RainViewer (کاشی‌های تقریباً خالی روی ایران) حذف شد.
 * ۲) «در ضمن اخبار خاص رو اول تحلیل کن اگر اخبار ضد و خورد موشکی و حنگی بود اونم فق تو تایم
 *    شب ارسال کن نه اینکه در طول روز هم ارسال بشه!» — تحلیل اول با هوش مصنوعی؛ حکم جنگی فقط
 *    در پنجرهٔ شب (پیش‌فرض ۲۱ تا ۶ تهران)؛ روز → صف شب با تخلیهٔ یکجا در نخستین چرخهٔ شب.
 * ۳) «کل اخبار زمان بندی شده و توییتها رو بررسی کن ببین زمان بندشون جوری نباشه که سهمیهٔ
 *    گیتهاب رایگان رو تموم کنه!!!» — ریپو عمومی = دقایق نامحدود؛ با این حال زنجیرهٔ
 *    خودادامه + خواب ۷دقیقه‌ای داخل job + کرون دوم حذف شد (کرون تک‌خطی آفست‌دار).
 *
 * پوشش: هندسهٔ پنجرهٔ شب + envHour + داوری JSON تحلیل‌گر + مسیریابی سه‌راهی + هرس صف شب
 * + ماندگاری صف در merge + یکپارچگی ساختاری خط لوله و ورک‌فلو (کرون/تایم‌آوت/پنجرهٔ شب).
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  isQuietHour,
  envHour,
  validateSpecialAnalysis,
  routeSpecialCandidates,
  trimSpecialQueue,
  mergeSentState,
  DEFAULT_SPECIAL_ANALYST_PROMPT,
  type SpecialQueueItem,
  type SpecialVerdict,
} from '../bot/bot';

// ---------- پنجرهٔ شب خبر خاص — هندسهٔ خالص (۲۱ تا ۶) ----------

describe('پنجرهٔ شب خبر خاص (SPECIAL_NIGHT ۲۱→۶) — isQuietHour', () => {
  const NIGHT: [number, number] = [21, 6];

  test('شب از ۲۱:۰۰ آغاز می‌شود — ۲۰:۵۹ هنوز روز است', () => {
    expect(isQuietHour(20 * 60 + 59, ...NIGHT)).toBe(false);
    expect(isQuietHour(21 * 60, ...NIGHT)).toBe(true); // اولین دقیقهٔ شب
  });

  test('تمام نیمه‌شب تا بامداد داخل پنجره است (همپوشان با ساعت سکوت ۰-۶)', () => {
    expect(isQuietHour(23 * 60 + 59, ...NIGHT)).toBe(true);
    expect(isQuietHour(0, ...NIGHT)).toBe(true);
    expect(isQuietHour(3 * 60, ...NIGHT)).toBe(true);
    expect(isQuietHour(5 * 60 + 59, ...NIGHT)).toBe(true);
  });

  test('سپیدهٔ ۰۶:۰۰ پنجره می‌بندد — روزِ کامل بیرون است', () => {
    expect(isQuietHour(6 * 60, ...NIGHT)).toBe(false);
    expect(isQuietHour(9 * 60, ...NIGHT)).toBe(false);
    expect(isQuietHour(12 * 60, ...NIGHT)).toBe(false); // ظهر
    expect(isQuietHour(17 * 60, ...NIGHT)).toBe(false);
  });

  test('برابری آغاز/پایان = پنجرهٔ خاموش', () => {
    expect(isQuietHour(0, 21, 21)).toBe(false);
    expect(isQuietHour(23 * 60, 21, 21)).toBe(false);
  });
});

// ---------- envHour — مقدار صریح صفرِ نیمه‌شب هم پذیرفته می‌شود ----------

describe('envHour — پنجرهٔ شب قابل تنظیم با محیط', () => {
  test('بدون متغیر → پیش‌فرض؛ رشتهٔ خالی → پیش‌فرض', () => {
    const saved = { ...process.env };
    delete process.env.TEST_SP_NIGHT;
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(21);
    process.env.TEST_SP_NIGHT = '';
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(21);
    process.env.TEST_SP_NIGHT = '   ';
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(21);
    process.env.TEST_SP_NIGHT = 'abc';
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(21);
    process.env.TEST_SP_NIGHT = '99'; // بیرون از ۰..۲۴
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(21);
    // بازگرداندن محیط
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  });

  test('صفرِ صریح (نیمه‌شب) پذیرفته می‌شود — الگوی Number||dflt این را می‌بلعید', () => {
    process.env.TEST_SP_NIGHT = '0';
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(0);
    process.env.TEST_SP_NIGHT = '22';
    expect(envHour('TEST_SP_NIGHT', 21)).toBe(22);
    delete process.env.TEST_SP_NIGHT;
  });
});

// ---------- داوری تحلیل‌گر خبر خاص — JSON خالص ----------

describe('validateSpecialAnalysis — پاسخ تحلیلگر هوش مصنوعی', () => {
  test('شکل {items:[…]} با war و summaryFa', () => {
    const v = validateSpecialAnalysis({ items: [
      { n: 1, war: true, summaryFa: 'موشک کروز امروز از جنوب کشور شلیک شد؛ هدف مواضع دشمن اعلام شده است.' },
      { n: 2, war: false, summaryFa: 'مسابقهٔ فوتبال با توپ‌های مشابه...' },
    ] });
    expect(v).not.toBeNull();
    expect(v!.length).toBe(2);
    expect(v![0]!.war).toBe(true);
    expect(v![0]!.summaryFa).toContain('موشک');
    expect(v![1]!.war).toBe(false);
  });

  test('آرایهٔ خام و کلید t و رشته‌ای war هم پذیرفته می‌شوند', () => {
    expect(validateSpecialAnalysis([{ n: 1, war: true }])!.length).toBe(1);
    expect(validateSpecialAnalysis({ t: [{ n: 1, war: 'true' }] })![0]!.war).toBe(true);
    expect(validateSpecialAnalysis([{ n: 1, isWar: true }])![0]!.war).toBe(true);
  });

  test('مدخل نامعتبر حذف؛ n بیرون بازه حذف؛ خالی/زباله → null', () => {
    expect(validateSpecialAnalysis({ items: [{ n: 0, war: true }, { n: 201, war: true }] })).toBeNull(); // بدون مدخل معتبر — n بیرون ۱..۲۰۰
    expect(validateSpecialAnalysis({ items: [{ n: 1, war: false, summaryFa: 'فوتبال' }] })).not.toBeNull(); // خلاصه هست
    expect(validateSpecialAnalysis('نویشه')).toBeNull();
    expect(validateSpecialAnalysis(null)).toBeNull();
    expect(validateSpecialAnalysis({})).toBeNull();
  });

  test('پرامپت تحلیلگر — قرارداد JSON و مرز جنگ/غیرجنگ صریح است', () => {
    expect(DEFAULT_SPECIAL_ANALYST_PROMPT).toContain('"war"');
    expect(DEFAULT_SPECIAL_ANALYST_PROMPT).toContain('summaryFa');
    expect(DEFAULT_SPECIAL_ANALYST_PROMPT).toContain('ورزش');
    expect(DEFAULT_SPECIAL_ANALYST_PROMPT).toContain('زد و خورد');
  });
});

// ---------- مسیریابی سه‌راهی — شب/روز/غیرجنگی ----------

describe('routeSpecialCandidates — شب فوری، روز صف، غیرجنگی عادی', () => {
  const cands = [
    { id: 1, text: 'شلیک موشک بالستیک به پایگاه دشمن' },
    { id: 2, text: 'انفجار مهیب در بندر' },
    { id: 3, text: 'بازی فوتبال با توپ‌های ام‌کیو نوجوانان' },
  ];
  const verdicts: SpecialVerdict[] = [
    { war: true, summaryFa: 'موشک بالستیک به سمت پایگاه دشمن شلیک شد؛ منبع رسمی تأیید کرده و تلفات اعلام نشده است.' },
    { war: true }, // بدون خلاصه
    { war: false, summaryFa: 'رویداد ورزشی است' },
  ];

  test('شب → هر دو جنگی همین چرخه نارنجی؛ غیرجنگی عادی؛ خلاصهٔ تحلیلی جای متن می‌نشیند', () => {
    const r = routeSpecialCandidates(cands, verdicts, true);
    expect(r.immediate.length).toBe(2);
    expect(r.queued.length).toBe(0);
    expect(r.regular.length).toBe(1);
    expect(r.regular[0]!.id).toBe(3);
    // خلاصهٔ تحلیلی (≥۳۰ نویسه) جایگزین متن خام می‌شود — «اول تحلیل کن»
    expect(r.immediate[0]!.text).toContain('موشک بالستیک به سمت پایگاه');
    expect(r.immediate[0]!.text).not.toBe(cands[0]!.text);
    // بدون خلاصه → همان متن ترجمه‌شده
    expect(r.immediate[1]!.text).toBe(cands[1]!.text);
  });

  test('روز → جنگی صف شب (ارسال نمیشود)؛ غیرجنگی همچنان عادی', () => {
    const r = routeSpecialCandidates(cands, verdicts, false);
    expect(r.immediate.length).toBe(0);
    expect(r.queued.length).toBe(2);
    expect(r.regular.length).toBe(1);
  });

  test('حکم غایب (شکست مدل) → war محافظه‌کارانه — شب فوری/روز صف؛ چیزی گم نمیشود', () => {
    const none: SpecialVerdict[] = [];
    const night = routeSpecialCandidates(cands, none, true);
    expect(night.immediate.length).toBe(3); // همه-war
    const day = routeSpecialCandidates(cands, none, false);
    expect(day.queued.length).toBe(3);
    expect(day.immediate.length).toBe(0);
  });

  test('خلاصهٔ کوتاهتر از ۳۰ نویسه کنار گذاشته می‌شود — متن اصلی می‌ماند', () => {
    const short = [{ text: 'انفجار در هرمز' }];
    const v: SpecialVerdict[] = [{ war: true, summaryFa: 'کوتاه' }];
    const r = routeSpecialCandidates(short, v, true);
    expect(r.immediate[0]!.text).toBe('انفجار در هرمز');
  });
});

// ---------- هرس صف شب — TTL و سقف ----------

describe('trimSpecialQueue — مهلت ۳۶ ساعته و سقف ۶۰', () => {
  const now = Date.parse('2026-12-02T12:00:00Z');
  const item = (text: string, iso: string): SpecialQueueItem => ({ source: 'خبرگزاری تست', text, queuedAt: iso });

  test('قلم تازه می‌ماند؛ قدیمیتر از ۳۶ ساعت حذف', () => {
    const q = [
      item('کهنه', '2026-11-30T23:00:00Z'), // ~۳۷ ساعت قبل
      item('تازه', '2026-12-02T09:00:00Z'),
    ];
    const out = trimSpecialQueue(q, now);
    expect(out.length).toBe(1);
    expect(out[0]!.text).toBe('تازه');
  });

  test('سقف ۶۰ — تازهها می‌مانند؛ قلم بی‌متن و تاریخ نامعتبر حذف نمیشود/میشود درست', () => {
    const many: SpecialQueueItem[] = [];
    for (let i = 0; i < 65; i++) many.push(item(`خبر ${i}`, new Date(now - i * 60_000).toISOString()));
    const capped = trimSpecialQueue(many, now);
    expect(capped.length).toBe(60);
    expect(capped[0]!.text).toBe('خبر 5'); // ۶۰ تازهترین
    expect(capped[59]!.text).toBe('خبر 64');
    const messy = trimSpecialQueue([item('', '2026-12-02T10:00:00Z'), { source: 'x', text: 'بدون تاریخ', queuedAt: 'not-a-date' }], now);
    expect(messy.length).toBe(1); // بی‌متن حذف؛ تاریخ نامعتبر محافظه‌کارانه نگه داشته می‌شود
    expect(messy[0]!.text).toBe('بدون تاریخ');
  });
});

// ---------- ماندگاری صف شب در state ----------

describe('mergeSentState — صف خبر خاص در ادغام state گم نمیشود', () => {
  test('specialQueue دستنخورده منتقل می‌شود', () => {
    const st = {
      sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {},
      specialQueue: [{ source: 'خبرگزاری تست', text: 'حملهٔ موشکی', queuedAt: '2026-12-02T09:00:00Z' }],
    } as Parameters<typeof mergeSentState>[0];
    const merged = mergeSentState(st, ['a'], ['t'], Date.now());
    expect(merged.specialQueue?.length).toBe(1);
    expect(merged.specialQueue![0]!.text).toBe('حملهٔ موشکی');
  });
});

// ---------- یکپارچگی ساختاری خط لوله + ورک‌فلو ----------

describe('یکپارچگی خط لوله و ورک‌فلو (ساختاری)', () => {
  const src = readFileSync(resolve(import.meta.dir, '../bot/bot.ts'), 'utf8');
  const yml = readFileSync(resolve(import.meta.dir, '../.github/workflows/bale-bot.yml'), 'utf8');

  test('تحلیل اول + پنجرهٔ شب در هر دو خط خبر و توییت', () => {
    expect(src).toContain('specialNightNow = isQuietHour(');
    expect(src).toContain('await analyzeSpecialCandidates(spNewsCands.map((c) => c.text))');
    expect(src).toContain('await analyzeSpecialCandidates(spCandTw.map((b) => b.fa))');
    expect(src).toContain('const route = routeSpecialCandidates(spNewsCands, verdicts, specialNightNow);');
  });

  test('صف شب + تخلیهٔ شبانه سیم‌کشی شده است', () => {
    expect(src).toContain('await flushSpecialNightQueue(state, summary, specialNightNow, persistNow);');
    expect(src).toContain('state.specialQueue = trimSpecialQueue([');
    expect(src).toContain('specialQueue: st.specialQueue,'); // mergeSentState
    expect(src).toContain('specialNightStartHour: envHour(\'SPECIAL_NIGHT_START_HOUR\', 21)');
  });

  test('رفتار ۲۴ساعتهٔ خبر خاص حذف شد — روز صف می‌شود', () => {
    expect(src).not.toContain('نارنجی گردان — شبانه‌روز');
    expect(src).toContain('مورد در صف شب');
  });

  test('ورک‌فلو — پنجرهٔ شب خبر خاص پیکربندی شده', () => {
    expect(yml).toContain("SPECIAL_NIGHT_START_HOUR: '21'");
    expect(yml).toContain("SPECIAL_NIGHT_END_HOUR: '6'");
  });

  test('سهمیهٔ گیتهاب — کرون فهرست صریح آفست‌دار؛ زنجیرهٔ خودادامه با «خواب تطبیقی» به‌جای خواب ثابت', () => {
    expect(yml).toContain("cron: '3,13,23,33,43,53 * * * *'");
    expect(yml).not.toContain("cron: '3-53/10"); // بازه+گام در پارسر کرون گیت‌هاب قابل اتکا نیست — فهرست صریح
    expect(yml).not.toContain('6,16,26,36,46,56');
    // خواب ثابت ۷دقیقه‌ای حذف؛ خواب تطبیقی تا مرز ۱۰دقیقه‌ای بعدی (۶۰-۶۶۰s)
    expect(yml).not.toContain('sleep 420');
    expect(yml).toContain('SLEEP_S=$(( NEXT - NOW_S ))');
    expect(yml).toContain('[ "$SLEEP_S" -lt 60 ] && SLEEP_S=60');
    expect(yml).toContain('[ "$SLEEP_S" -gt 660 ] && SLEEP_S=660');
    expect(yml).toContain('BOT_DISPATCH_TOKEN'); // زنجیره موتور اصلی — کرون گیت‌هاب ناپایدار است
    expect(yml).toContain('timeout-minutes: 30'); // ربات + خواب تطبیقی تا ~۱۷ دقیقه؛ ۱۵ چرخه را لغو می‌کرد (آزمودهٔ ۲۲:۳۴ UTC)
    // ممیزی سهمیه مستند شده است — ریپوی عمومی = نامحدود
    expect(yml).toContain('رایگان و نامحدود');
    expect(yml).toContain('#212618'); // مرجع ناپایداری کرون
  });
});
