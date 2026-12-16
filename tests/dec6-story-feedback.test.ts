/**
 * قابلیت‌های ۶ دسامبر ۲۰۲۶ — دو خواستهٔ کاربر:
 *  ۱) حافظهٔ «ادامهٔ داستان»: «به تحلیل‌ها شمارهٔ دنباله بدهید (روایت رویدادهای چندروزه
 *     مثل مذاکرات: «پیشرفت ۳») — هیچ ربات ایرانی این را ندارد»
 *  ۲) بازخورد دکمه‌ای: «زیر کارت جنگ/تحلیل دکمهٔ «مهم بود / مهم نبود» — بعد از دو هفته،
 *     امتیاز اهمیت خودکار از رفتار واقعی کاربر یاد گرفته می‌شود»
 *
 * پوشش:
 *  • stories.ts — تطبیق قطعی (۲ کلیدواژه / هم‌تأییدی / کلیدواژهٔ بلند)، شمارهٔ دنبالهٔ
 *    روزانه (هر روز حداکثر یک bump)، داستان تازه + تکرارنیست، هرس انقضا/سقف، بنر فارسی،
 *    اعتبارسنجی خروجی کشف AI (واژهٔ عمومی ممنوع).
 *  • news-intake.ts — وزن آموخته در اهمیت‌سنجی: بعد از سقف LOW، فقط مثبت روی جنگ+ایران.
 *  • bot.ts — کیبورد بازخورد (callback کوتاه)، اعمال رأی (چندرأی‌شدن ممنوع، تغییر رأی =
 *    پس‌گیری)، پنجرهٔ ۱۴روزهٔ یادگیری، وزن داستان از نسبت رأی، آستانهٔ ±۵، ثبت کد پیش از
 *    ارسال + برداشت، هرس ۳۰۰تایی، حمل state در mergeSentState.
 */
import { describe, expect, test } from 'bun:test';
import {
  addNewStories,
  bumpStories,
  formatStoryBanner,
  loadStories,
  matchStoriesInTexts,
  storyPromptBlock,
  trimStories,
  validateStorySpotOut,
  type StoryLine,
} from '../bot/stories';
import { filterByImportance, importanceScore } from '../bot/news-intake';
import {
  applyFeedbackCallback,
  buildLearnedWeights,
  feedbackKeyboard,
  mergeSentState,
  pruneFeedbackMsgs,
  registerFeedbackMsg,
  takePendingFeedbackMsgs,
  touchStories,
  validFeedbackOf,
  type BotState,
  type FeedbackState,
} from '../bot/bot';
import { dateKeyOf, shiftDateKey, tripleDateOf, weekdayFaOf, type QamariBasis } from '../bot/calendar';
import { tehranParts } from '../bot/digest';

// ---------- کمکی تست ----------

const NOW = Date.parse('2026-12-06T14:00:00.000Z'); // ~۱۷:۳۰ تهران — ۱۴۰۵/۰۹/۱۵
const NOW_ISO = new Date(NOW).toISOString();
const DAY = '2026-12-06';
const DAY_PREV = '2026-12-05';

function mkStory(p: Partial<StoryLine> = {}): StoryLine {
  return {
    id: 's0',
    title: 'مذاکرات هسته‌ای ایران و آمریکا',
    keywords: ['مذاکرات غیرمستقیم', 'برجام'],
    seq: 2,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    lastDay: DAY_PREV,
    ...p,
  };
}

function mkFeedbackState(p: Partial<FeedbackState> = {}): FeedbackState {
  return {
    since: new Date(NOW - 15 * 86_400_000).toISOString(), // ۱۵ روز پیش — پنجرهٔ یادگیری سپری
    msgs: {
      wabc123: { kind: 'war', at: NOW_ISO, stories: ['s0'], voters: {} },
      gdef456: { kind: 'geo', at: NOW_ISO, slotKey: '2026-12-06T21:00', voters: {} },
    },
    votes: {},
    ...p,
  };
}

// ---------- stories.ts — تطبیق قطعی ----------

describe('۶ دسامبر — تطبیق قطعی داستان (matchStoriesInTexts)', () => {
  const st = [mkStory()];

  test('دو کلیدواژهٔ متمایز در پیکره → منطبق', () => {
    const r = matchStoriesInTexts(['رند چهارم مذاکرات غیرمستقیم امروز ادامه یافت و طرفان دربارهٔ بازگشت به برجام گفت‌وگو کردند'], st);
    expect(r.matched).toEqual(['s0']);
    expect(r.detail.s0!.keywordHits).toBe(2);
  });

  test('یک کلیدواژهٔ کوتاه در یک متن → منطبق نیست (ضد مثبت‌کاذب)', () => {
    const r = matchStoriesInTexts(['گزارشی دربارهٔ برجام منتشر شد'], st);
    expect(r.matched).toEqual([]);
  });

  test('یک کلیدواژهٔ کوتاه در دو متن متفاوت (هم‌تأییدی) → منطبق', () => {
    const r = matchStoriesInTexts(['خبرگزاری اول: برجام دوباره مطرح شد', 'خبرگزاری دوم: دربارهٔ برجام اظهارنظر شد'], st);
    expect(r.matched).toEqual(['s0']);
    expect(r.detail.s0!.textHits).toBe(2);
  });

  test('یک کلیدواژهٔ بلند و خاص (≥۸ نویسه) در یک متن → منطبق', () => {
    const s = mkStory({ keywords: ['مذاکرات غیرمستقیم'] });
    const r = matchStoriesInTexts(['دور تازهٔ مذاکرات غیرمستقیم آغاز شد'], [s]);
    expect(r.matched).toEqual(['s0']);
  });

  test('زیررشته تصادفی نمی‌خورد — «برجام» داخل «برجامینه» نیست', () => {
    const r = matchStoriesInTexts(['کلمهٔ برجامینه در این متن است'], st);
    expect(r.matched).toEqual([]);
  });

  test('واژهٔ عمومی هرگز کلیدواژهٔ داستان نیست — داستان بی‌کلیدواژهٔ معتبر حذف (loadStories)', () => {
    const raw = [
      mkStory({ id: 's1', keywords: ['ایران', 'جنگ'] }), // هر دو عمومی → حذف
      mkStory({ id: 's2' }), // سالم
      { id: 'bad', title: 'x', keywords: ['برجام'], seq: 3, createdAt: NOW_ISO, updatedAt: NOW_ISO, lastDay: DAY }, // عنوان کوتاه
    ];
    const out = loadStories(raw);
    expect(out.map((s) => s.id)).toEqual(['s2']);
  });
});

// ---------- stories.ts — شمارهٔ دنبالهٔ روزانه ----------

describe('۶ دسامبر — شمارهٔ دنباله (bumpStories): هر روز تهران حداکثر یک افزایش', () => {
  test('روز تازه → قسمت +۱؛ همان روز → فقط ارجاع', () => {
    const b1 = bumpStories([mkStory()], ['s0'], DAY, NOW_ISO);
    expect(b1.bumped[0]!.seq).toBe(3);
    const b2 = bumpStories(b1.stories, ['s0'], DAY, NOW_ISO); // همان روز دوباره
    expect(b2.bumped.length).toBe(0);
    expect(b2.touched[0]!.seq).toBe(3); // ارجاعِ همان قسمت
    const b3 = bumpStories(b2.stories, ['s0'], '2026-12-07', NOW_ISO); // فردا
    expect(b3.bumped[0]!.seq).toBe(4);
    expect(b3.bumped[0]!.lastDay).toBe('2026-12-07');
  });
});

// ---------- stories.ts — داستان تازه + تکرارنیست + هرس ----------

describe('۶ دسامبر — داستان تازه، تکرارنیست، هرس (addNewStories/trimStories)', () => {
  test('پیشنهاد معتبر → قسمت ۱؛ تکراری → ادامهٔ همان روزِ داستان موجود', () => {
    const st = [mkStory()];
    const r = addNewStories(st, [
      { title: 'تنش تازه در تنگهٔ هرمز', keywords: ['تنگه هرمز', 'ناوگان تجاری'] },
      { title: 'مذاکرات هسته‌ای ایران و آمریکا — روند جدید', keywords: ['مذاکرات غیرمستقیم', 'توافق'] }, // همان داستان
    ], DAY, NOW_ISO);
    expect(r.added.length).toBe(1);
    expect(r.added[0]!.seq).toBe(1);
    expect(r.added[0]!.lastDay).toBe(DAY);
    expect(r.duplicates.length).toBe(1); // پیشنهاد دوم = ادامهٔ داستان موجود → قسمت +۱ همان روز
    expect(r.stories.find((s) => s.id === 's0')!.seq).toBe(3);
  });

  test('پیشنهاد بد (کلیدواژهٔ عمومی / کمتر از دو) → رد', () => {
    const r = addNewStories([], [
      { title: 'عنوان کوتاه', keywords: ['برجام'] }, // عنوان < ۶
      { title: 'یک رویداد مهم سیاسی', keywords: ['ایران', 'جنگ'] }, // کلیدواژه‌های عمومی
      { title: 'رویداد با یک کلیدواژه', keywords: ['تنگه هرمز'] }, // < ۲ کلیدواژه
    ], DAY, NOW_ISO);
    expect(r.added.length).toBe(0);
  });

  test('هرس — ۱۰ روز بی‌اشاره = بسته؛ سقف ۴۰', () => {
    const fresh = mkStory();
    const idle = mkStory({ id: 's1', updatedAt: new Date(NOW - 11 * 86_400_000).toISOString() });
    expect(trimStories([fresh, idle], NOW).map((s) => s.id)).toEqual(['s0']);
    const many = Array.from({ length: 45 }, (_, i) => mkStory({ id: `s${i}` }));
    expect(trimStories(many, NOW).length).toBe(40);
  });
});

// ---------- stories.ts — بنر + پرامپت + اعتبارسنجی AI ----------

describe('۶ دسامبر — بنر فارسی + زمینهٔ پرامپت + اعتبارسنج خروجی کشف AI', () => {
  test('بنر: فقط قسمت ≥۲؛ ارقام فارسی؛ حداکثر ۳ داستان؛ قسمت ۱ نمایشی نیست', () => {
    const sts = [
      mkStory({ id: 's0', title: 'مذاکرات هسته‌ای', seq: 4 }),
      mkStory({ id: 's1', title: 'تنش هرمز', seq: 2 }),
      mkStory({ id: 's2', title: 'آتش‌بس غزه', seq: 7 }),
      mkStory({ id: 's3', title: 'تازه‌رسیده', seq: 1 }),
    ];
    const banner = formatStoryBanner(sts, ['s0', 's1', 's2', 's3']);
    expect(banner).toContain('📖 در جریان:');
    expect(banner).toContain('آتش‌بس غزه (قسمت ۷)'); // مرتب بر اساس seq
    expect(banner).toContain('مذاکرات هسته‌ای (قسمت ۴)');
    expect(banner).toContain('تنش هرمز (قسمت ۲)');
    expect(banner).not.toContain('تازه‌رسیده'); // قسمت ۱ — هنوز «ادامه» نیست
    expect(banner).not.toContain('(قسمت 1)'); // ارقام فارسی
  });

  test('بیش از ۳ داستان → فقط ۳ مورد اول', () => {
    const sts = Array.from({ length: 5 }, (_, i) => mkStory({ id: `s${i}`, title: `داستان ${i}`, seq: 5 - i }));
    const banner = formatStoryBanner(sts, sts.map((s) => s.id));
    expect(banner.split('•').length - 1).toBe(2); // ۳ داستان = ۲ جداکننده
    expect((banner.match(/\(قسمت/g) || []).length).toBe(3);
  });

  test('بلوک پرامپت — داستان‌ها با شمارهٔ دنباله', () => {
    const blk = storyPromptBlock([mkStory()]);
    expect(blk).toContain('مذاکرات هسته‌ای ایران و آمریکا — قسمت ۲');
  });

  test('اعتبارسنج خروجی AI — ردیف بد حذف؛ کلیدواژهٔ عمومی پاک؛ ساختار خراب = null', () => {
    const ok = validateStorySpotOut({ new: [
      { title: 'تنش تازه در تنگهٔ هرمز', keywords: ['تنگه هرمز', 'ناوگان', 'ایران'] },
      { title: 'پیشنهاد بد', keywords: ['ایران'] }, // کلیدواژهٔ عمومی → پس از پاک < ۲ → حذف
    ] });
    expect(ok).not.toBeNull();
    expect(ok!.new.length).toBe(1);
    expect(ok!.new[0]!.keywords).toEqual(['تنگه هرمز', 'ناوگان']);
    expect(validateStorySpotOut({ nope: [] })).toBeNull();
    expect(validateStorySpotOut('خراب')).toBeNull();
  });
});

// ---------- news-intake.ts — وزن آموخته در اهمیت‌سنجی ----------

describe('۶ دسامبر — اهمیت‌سنجی با وزن آموخته (importanceScore)', () => {
  const low = 'ثبت‌نام اعتکاف استانی آغاز شد — مهلت ثبت‌نام اعلام شد'; // LOW — سقف ۵۰
  const borderline = 'وزیر خارجه از توافق آزمایشی تازه خبر داد'; // ‎۴۰+۱۴ = ۵۴ — زیر آستانهٔ ۵۵
  const learned = { topics: [{ keywords: ['توافق آزمایشی'], boost: 8 }] };

  test('بدون وزن — عین قبل: LOW زیر آستانه؛ مرزی ۵۴ زیر آستانه؛ جنگ+ایران = ۱۰۰', () => {
    expect(importanceScore(low)).toBeLessThanOrEqual(50);
    expect(importanceScore(borderline)).toBe(54);
    expect(importanceScore('حملهٔ موشکی به پایگاه آمریکا در عراق؛ ایران')).toBe(100);
  });

  test('وزن مثبت بعد از سقف LOW اعمال می‌شود — خبر مرزی محبوب از آستانه می‌گذرد؛ خبر سراسر کم‌اهمیت با ۸+ نجات نمی‌یابد', () => {
    expect(importanceScore(borderline, learned)).toBe(62); // ۵۴ + ۸ — بالای آستانهٔ ۵۵
    expect(importanceScore(low, learned)).toBeLessThanOrEqual(50); // پایه ۱۳ — سقف کم‌اهمیت نجات‌ناپذیر
    const neg = importanceScore(borderline, { topics: [{ keywords: ['توافق آزمایشی'], boost: -8 }] });
    expect(neg).toBe(46); // وزن منفی هم اثر دارد اما نه روی جنگ+ایران
  });

  test('روی جنگ+ایران فقط وزن مثبت می‌نشیند (۱۰۰→۱۰۰+)، منفی هرگز نمی‌شکند', () => {
    expect(importanceScore('حملهٔ موشکی؛ ایران', { topics: [{ keywords: ['حمله'], boost: -8 }] })).toBe(100);
    expect(importanceScore('حملهٔ موشکی؛ ایران', { topics: [{ keywords: ['حمله'], boost: 5 }] })).toBe(100); // سقف ۱۰۰
  });

  test('وزن از فیلتر اهمیت هم عبور می‌کند (filterByImportance learned) — خبر مرزی فقط با وزن آموخته می‌ماند', () => {
    const items = [{ text: low }, { text: borderline }];
    const noLearn = filterByImportance(items, { threshold: 55, minKeep: 0 });
    expect(noLearn.kept.length).toBe(0); // ۱۳ و ۵۴ — هر دو زیر آستانه
    const withLearn = filterByImportance(items, { threshold: 55, minKeep: 0, learned });
    expect(withLearn.kept.map((i) => i.text)).toEqual([borderline]); // ۶۲ — فقط مرزیِ محبوب
  });
});

// ---------- bot.ts — کیبورد بازخورد + اعمال رأی ----------

describe('۶ دسامبر — کیبورد و رأی بازخورد (feedbackKeyboard/applyFeedbackCallback)', () => {
  test('کیبورد: دو دکمه با callback کوتاه (≤ ۶۴ بایت)، ساختار inline', () => {
    const kb = feedbackKeyboard('wxyz12ab') as { inline_keyboard: Array<Array<{ text: string; callback_data: string }>> };
    expect(kb.inline_keyboard.length).toBe(1);
    const row = kb.inline_keyboard[0]!;
    expect(row.map((b) => b.text)).toEqual(['⭐ مهم بود', '🌿 مهم نبود']);
    expect(row[0]!.callback_data).toBe('fb|wxyz12ab|1');
    expect(row[1]!.callback_data).toBe('fb|wxyz12ab|0');
    for (const b of row) expect(b.callback_data.length).toBeLessThanOrEqual(64);
  });

  test('رأی: ثبت در موضوع‌ها (war + داستان)، چندرأی‌شدن ممنوع، تغییر رأی = پس‌گیری', () => {
    const fb = mkFeedbackState();
    const r1 = applyFeedbackCallback(fb, 'fb|wabc123|1', 'u1');
    expect(r1.applied).toBe(true);
    expect(fb.votes!.war!.up).toBe(1);
    expect(fb.votes!.s0!.up).toBe(1); // رأی به داستانِ همان پیام هم می‌نشیند
    expect(fb.since).toBeTruthy();
    // همان کاربر همان رأی → شمرده نمی‌شود (فقط toast)
    const r2 = applyFeedbackCallback(fb, 'fb|wabc123|1', 'u1');
    expect(r2.applied).toBe(false);
    expect(fb.votes!.war!.up).toBe(1);
    // تغییر رأی → رأی قبلی پس گرفته می‌شود
    applyFeedbackCallback(fb, 'fb|wabc123|0', 'u1');
    expect(fb.votes!.war!.up).toBe(0);
    expect(fb.votes!.war!.down).toBe(1);
    expect(fb.votes!.s0!.up).toBe(0);
    expect(fb.votes!.s0!.down).toBe(1);
    // کاربر دوم مستقل است
    applyFeedbackCallback(fb, 'fb|wabc123|1', 'u2');
    expect(fb.votes!.war!.up).toBe(1);
  });

  test('کد ناشناس / callback بدشکل → اعمال نمی‌شود', () => {
    const fb = mkFeedbackState();
    expect(applyFeedbackCallback(fb, 'fb|zzz999|1', 'u1').applied).toBe(false);
    expect(applyFeedbackCallback(fb, 'هرچی', 'u1').applied).toBe(false);
    expect(applyFeedbackCallback(fb, 'fb|wabc123|2', 'u1').applied).toBe(false);
  });
});

// ---------- bot.ts — ثبت کد + هرس + حمل state ----------

describe('۶ دسامبر — ثبت کد بازخورد پیش از ارسال + هرس + mergeSentState', () => {
  test('register → کد w/g یکتا؛ take → خالی؛ دوباره کد تازه', () => {
    takePendingFeedbackMsgs(); // پاک‌سازی ممکن از تست‌های قبلی
    const c1 = registerFeedbackMsg('war', { stories: ['s0'] });
    const c2 = registerFeedbackMsg('geo', { slotKey: '2026-12-06T21:00' });
    expect(c1[0]).toBe('w');
    expect(c2[0]).toBe('g');
    expect(c1).not.toBe(c2);
    const pending = takePendingFeedbackMsgs();
    expect(pending[c1]!.kind).toBe('war');
    expect(pending[c1]!.stories).toEqual(['s0']);
    expect(pending[c2]!.slotKey).toBe('2026-12-06T21:00');
    expect(Object.keys(takePendingFeedbackMsgs()).length).toBe(0); // برداشت = خالی
  });

  test('هرس پیام‌های دکمه‌دار — ۳۰۰ کد آخر می‌مانند (مرتب بر اساس زمان)', () => {
    const msgs = Object.fromEntries(
      Array.from({ length: 305 }, (_, i) => [`w${String(i).padStart(4, '0')}`, {
        kind: 'war' as const,
        at: new Date(NOW - (305 - i) * 60_000).toISOString(),
      }]),
    );
    const pruned = pruneFeedbackMsgs(msgs, 300);
    expect(Object.keys(pruned).length).toBe(300);
    expect(pruned['w0304']).toBeTruthy(); // تازه‌ترین
    expect(pruned['w0000']).toBeUndefined(); // قدیمی‌ترین حذف
  });

  test('mergeSentState — stories و feedback دست‌نخورده منتقل می‌شوند', () => {
    const st: BotState = {
      sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {},
      stories: [mkStory()],
      feedback: mkFeedbackState(),
    };
    const merged = mergeSentState(st, [], [], NOW);
    expect(merged.stories).toBe(st.stories);
    expect(merged.feedback).toBe(st.feedback);
  });

  test('validFeedbackOf — فیلد بد حذف؛ state قدیمی چرخه را نمی‌کشد', () => {
    const v = validFeedbackOf({
      since: 'خراب',
      updateOffset: -3,
      msgs: { wabc: { kind: 'war', at: NOW_ISO, stories: ['s0', 'bad!'] }, x: { kind: 'other', at: NOW_ISO } },
      votes: { war: { up: 2, down: -1 }, geo: { up: 1, down: 0, updatedAt: NOW_ISO } },
    });
    expect(v!.since).toBeUndefined();
    expect(v!.updateOffset).toBeUndefined();
    expect(Object.keys(v!.msgs!)).toEqual(['wabc']);
    expect(v!.msgs!.wabc!.stories).toEqual(['s0']); // «bad!» حذف
    expect(v!.votes!.geo!.up).toBe(1);
    expect(v!.votes!.war).toBeUndefined();
  });
});

// ---------- bot.ts — پنجرهٔ یادگیری دو هفته‌ای ----------

describe('۶ دسامبر — یادگیری از رفتار واقعی کاربران (buildLearnedWeights)', () => {
  const stories = [mkStory(), mkStory({ id: 's9', title: 'تنش هرمز', keywords: ['تنگه هرمز'], seq: 3, lastDay: DAY_PREV })];

  test('پیش از ۱۴ روز یا کمتر از ۳۰ رأی → خاموش (هیچ رأیی اثر ندارد)', () => {
    const young: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {}, stories };
    young.feedback = mkFeedbackState({ since: new Date(NOW - 5 * 86_400_000).toISOString() });
    young.feedback.votes = { war: { up: 20, down: 0 }, geo: { up: 15, down: 0 } };
    expect(buildLearnedWeights(young, NOW).active).toBe(false);

    const few: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {}, stories };
    few.feedback = mkFeedbackState(); // ۱۵ روز پیش اما فقط ۱۰ رأی
    few.feedback.votes = { war: { up: 6, down: 4 } };
    expect(buildLearnedWeights(few, NOW).active).toBe(false);
  });

  test('بعد از پنجره → فعال: وزن داستان از نسبت رأی، آستانه از نسبت کلی (با ≥۵۰ رأی)', () => {
    const st: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {}, stories };
    st.feedback = mkFeedbackState();
    st.feedback.votes = {
      war: { up: 30, down: 2 }, // نسبت کلی ۴۸/۵۲ = ۰٫۹۲ > ۰٫۶۵ → آستانه −۵
      geo: { up: 16, down: 4 },
      s0: { up: 5, down: 0 }, // ۱٫۰ → ‎+۸
      s9: { up: 1, down: 4 }, // ۰٫۲ → ‎−۵ (گردِ (۰٫۲−۰٫۵)×۱۶)
    };
    const w = buildLearnedWeights(st, NOW);
    expect(w.active).toBe(true);
    expect(w.thresholdAdj).toBe(-5);
    const s0w = w.topics.find((t) => t.keywords.includes('برجام'));
    const s9w = w.topics.find((t) => t.keywords.includes('تنگه هرمز'));
    expect(s0w!.boost).toBe(8);
    expect(s9w!.boost).toBe(-5);
  });

  test('کم‌ارزش‌دانستن کلی (نسبت < ۰٫۳۵ با ≥۵۰ رأی) → آستانه +۵ (حجم کمتر)', () => {
    const st: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {}, stories };
    st.feedback = mkFeedbackState();
    st.feedback.votes = { war: { up: 5, down: 30 }, geo: { up: 5, down: 15 } }; // نسبت ۰٫۲۲
    const w = buildLearnedWeights(st, NOW);
    expect(w.thresholdAdj).toBe(5);
  });
});

// ---------- bot.ts — touchStories (سطح state، بدون AI) ----------

describe('۶ دسامبر — touchStories: تطبیق + شماره‌گذاری + بنر در یک فراخوان', () => {
  test('داستان منطبق → bump روزانه + بنر فارسی؛ state.stories به‌روز (قطعی نسبت به روز تهرانِ واقعی)', () => {
    const todayKey = tehranParts(Date.now()).dateKey;
    const yesterdayKey = shiftDateKey(todayKey, -1);
    // سناریو ۱ — داستان دیروز دیده شده → امروز قسمت جدید (seq+۱)
    const st: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {}, stories: [mkStory({ lastDay: yesterdayKey })] };
    const r = touchStories(st, ['دور چهارم مذاکرات غیرمستقیم و بازگشت به برجام بررسی شد']);
    expect(r.ids).toEqual(['s0']);
    expect(r.banner).toContain('مذاکرات هسته‌ای ایران و آمریکا (قسمت ۳)');
    expect(st.stories![0]!.seq).toBe(3);
    expect(st.stories![0]!.lastDay).toBe(todayKey);
    // سناریو ۲ — همان امروز دوباره → فقط ارجاع (بدون bump دوم)
    const r2 = touchStories(st, ['گزارش تازه‌ای از مذاکرات غیرمستقیم و برجام آمد']);
    expect(st.stories![0]!.seq).toBe(3);
    expect(r2.banner).toContain('(قسمت ۳)');
  });

  test('بدون داستان زنده / بدون تطبیق → بنر خالی، بی‌اثر', () => {
    const empty: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {} };
    expect(touchStories(empty, ['هر متنی']).banner).toBe('');
    // داستان «زنده» (updatedAt تازه) — تاریخ ثابت ۶ دسامبر پس از ۱۰ روز بی‌اشائه هرس می‌شود (تست قدیمی بمب زمانی بود)
    const freshIso = new Date().toISOString();
    const st: BotState = { sentIds: {}, sentTitles: {}, sentTitleTexts: {}, sentMsgTexts: {}, stories: [mkStory({ createdAt: freshIso, updatedAt: freshIso })] };
    expect(touchStories(st, ['خبر ورزشی دربارهٔ فوتبال']).banner).toBe('');
    expect(st.stories![0]!.seq).toBe(2); // بدون bump
  });
});
