/**
 * آزمون‌های ۲۳ دسامبر ۲۰۲۶ — «بخش هوشمندی به بخش توییت» + ترمیم متن توییت:
 *  ۱) رجیستری نقش‌ها — faNameFromRole / stripFaRoleParenthesis / roleFaFromFaName /
 *     roleFaWithFormerMark — حل مسئلهٔ کاربر: «کاتز به عنوان وزیر دفاع معرفی شده در
 *     حالی که باید بزنه وزیر دفاع سابق رژیم».
 *  ۲) داوری هوشمندی — parsePersonsIntelVerdict (JSON کامل و بریده) +
 *     applyPersonsVerdict (به‌روزرسانی faName فهرست حساب‌ها + افزودن حساب تازه).
 *  ۳) کشف انتصاب — parseAppointmentsVerdict + addNewAppointee (هندل فقط با پروبِ معتبر).
 *  ۴) بریدگی سندیکاسیون — looksTruncatedTweetText روی متن‌های واقعیِ دیده‌شده در صف
 *     (کاتز ۲۷۵ نویسه بی‌علامت پایان = بریده؛ بیانیهٔ هشتگ‌خاتمه = کامل؛ مکرون با نقطه = کامل).
 *  ۵) ویرایش فارسی — needsFaPolish (پایان آویزان «:» / «والاهضرت» ساختگی) و
 *     looksUndertranslated (واژهٔ ترجمه < ~۵۵٪ واژهٔ اصلی).
 *  ۶) پارس tweet-result/oEmbed — متن کامل از JSON/HTML سرویس عمومی.
 */
import { describe, expect, test } from 'bun:test';
import {
  faNameFromRole,
  stripFaRoleParenthesis,
  roleFaFromFaName,
  roleFaWithFormerMark,
  parsePersonsIntelVerdict,
  buildPersonsIntelPrompt,
  parseAppointmentsVerdict,
  applyPersonsVerdict,
  addNewAppointee,
  readPersonsRoles,
  looksTruncatedTweetText,
  syndicationTokenOf,
  parseTweetResultText,
  tweetTextFromOembedHtml,
  needsFaPolish,
  looksUndertranslated,
  type PersonsRolesRegistry,
  type TweetAccountEntry,
  type PersonIntelVerdict,
  type NewAppointee,
} from '../bot/persons-intel';

// ═══════════ ۱) رجیستری نقش‌ها — حلِ «وزیر دفاع» بدون «سابق» ═══════════

describe('رجیستری نقش‌ها (۲۳ دسامبر)', () => {
  test('faNameFromRole — «اسرائیل کاتز» + «وزیر دفاع سابق رژیم صهیونیستی»', () => {
    expect(faNameFromRole('اسرائیل کاتز', 'وزیر دفاع سابق رژیم صهیونیستی'))
      .toBe('اسرائیل کاتز (وزیر دفاع سابق رژیم صهیونیستی)');
    // نام کهنه با پرانتز پیشین → بازسازی تمیز
    expect(faNameFromRole('اسرائیل کاتز (وزیر دفاع)', 'وزیر دفاع سابق رژیم صهیونیستی'))
      .toBe('اسرائیل کاتز (وزیر دفاع سابق رژیم صهیونیستی)');
    // نقش خالی → نام خالص (بیانیه‌های نهادی مثل رهبری)
    expect(faNameFromRole('بیانیه‌های رهبر انقلاب اسلامی', '')).toBe('بیانیه‌های رهبر انقلاب اسلامی');
  });

  test('stripFaRoleParenthesis و roleFaFromFaName — جفتِ معکوس هم', () => {
    expect(stripFaRoleParenthesis('بنیامین نتانیاهو (نخست‌وزیر رژیم صهیونیستی)')).toBe('بنیامین نتانیاهو');
    expect(roleFaFromFaName('بنیامین نتانیاهو (نخست‌وزیر رژیم صهیونیستی)')).toBe('نخست‌وزیر رژیم صهیونیستی');
    // بدون پرانتز — نهادی
    expect(roleFaFromFaName('ستاد کل ارتش رژیم صهیونیستی — بیانیه‌ها')).toBe('');
    expect(stripFaRoleParenthesis('دونالد ترامپ (رئیس‌جمهور آمریکا)')).toBe('دونالد ترامپ');
  });

  test('roleFaWithFormerMark — حکم former بدون نشان، نشان می‌گیرد؛ با نشان دست‌نخورده', () => {
    expect(roleFaWithFormerMark('وزیر دفاع', 'former')).toBe('وزیر دفاع سابق');
    expect(roleFaWithFormerMark('رئیس مجلس نمایندگان', 'former')).toBe('رئیس مجلس نمایندگان سابق');
    expect(roleFaWithFormerMark('وزیر دفاع پیشین', 'former')).toBe('وزیر دفاع پیشین');
    expect(roleFaWithFormerMark('نخست‌وزیر رژیم صهیونیستی', 'current')).toBe('نخست‌وزیر رژیم صهیونیستی');
    expect(roleFaWithFormerMark('هرچه باشد', 'unknown')).toBe('هرچه باشد');
  });

  test('readPersonsRoles — فایل رجیستریِ رسیده با کاتزِ سابق خوانده می‌شود', () => {
    const reg = readPersonsRoles('bot/persons-roles.json');
    expect(reg.persons.length).toBeGreaterThan(0);
    const katz = reg.persons.find((p) => p.handle === 'Israel_katz');
    expect(katz).toBeDefined();
    expect(katz!.status).toBe('former');
    expect(katz!.roleFa).toBe('وزیر دفاع سابق رژیم صهیونیستی');
    // مسئولان تازه هم از همان بذر
    expect(reg.persons.find((p) => p.handle === 'gadi_eisenkot')?.roleFa).toBe('نخست‌وزیر رژیم صهیونیستی');
    expect(reg.persons.find((p) => p.handle === 'AvigdorLiberman')?.roleFa).toBe('وزیر دفاع رژیم صهیونیستی');
    // فایل نبود → رجیستری خالی صادقانه (نه استثنا)
    expect(readPersonsRoles('bot/نداریم.json').persons).toHaveLength(0);
  });
});

// ═══════════ ۲) داوری هوشمندی — پارس و اعمال ═══════════

describe('داوری هوشمندی اشخاص', () => {
  test('parsePersonsIntelVerdict — JSON کامل با سه حکم', () => {
    const content = '{"t":[{"n":1,"status":"former","roleFa":"وزیر دفاع سابق رژیم صهیونیستی","evidence":"Katz, former aides at Knesset hearing"},{"n":2,"status":"current","roleFa":"نخست‌وزیر رژیم صهیونیستی","evidence":"Prime Minister Gadi Eisenkot"},{"n":3,"status":"unknown","roleFa":"مشاور"}]}';
    const v = parsePersonsIntelVerdict(content, 3);
    expect(v).toHaveLength(3);
    expect(v[0]).toMatchObject({ n: 1, status: 'former' });
    expect(v[0]!.roleFa).toBe('وزیر دفاع سابق رژیم صهیونیستی');
    expect(v[1]!.status).toBe('current');
    expect(v[2]!.status).toBe('unknown');
  });

  test('parsePersonsIntelVerdict — JSON بریده (ناک جمله آخر) → مدخل‌های سالم نجات می‌یابند', () => {
    const content = '{"t":[{"n":1,"status":"former","roleFa":"رئیس سابق مجلس نمایندگان آمریکا","evidence":"Outgoing speaker"},{"n":2,"status":"current","roleFa":"نخست‌وزی';
    const v = parsePersonsIntelVerdict(content, 2);
    expect(v).toHaveLength(1);
    expect(v[0]!.n).toBe(1);
  });

  test('parsePersonsIntelVerdict — شمارهٔ بیرون از بازه و نقش خالی رد می‌شوند', () => {
    const content = '{"t":[{"n":9,"status":"former","roleFa":"x"},{"n":1,"status":"current","roleFa":""},{"n":2,"status":"current","roleFa":"وزیر خارجهٔ آمریکا","evidence":"Secretary Rubio"}]}';
    const v = parsePersonsIntelVerdict(content, 2);
    expect(v).toHaveLength(1);
    expect(v[0]!.n).toBe(2);
  });

  test('buildPersonsIntelPrompt — پرامپت فهرست اشخاص + شواهد را می‌سازد و قالب JSON می‌خواهد', () => {
    const p = buildPersonsIntelPrompt(
      [{ nameFa: 'اسرائیل کاتز', roleKnown: 'وزیر دفاع رژیم صهیونیستی' }, { nameFa: 'گادی آیزنکوت', roleKnown: 'نامعلوم' }],
      [['Katz, former aides — ToI'], []]
    );
    expect(p).toContain('اسرائیل کاتز');
    expect(p).toContain('Katz, former aides — ToI');
    expect(p).toContain('(تیتری پیدا نشد)');
    expect(p).toContain('"status":"current|former|unknown"');
  });

  test('applyPersonsVerdict — کاتز former: رجیستری + faName فهرست حساب‌ها به‌روز و «سابق» می‌گیرد', () => {
    const registry: PersonsRolesRegistry = { version: 1, persons: [
      { handle: 'Israel_katz', platform: 'x', name: 'Israel Katz', nameFa: 'اسرائیل کاتز', roleFa: 'وزیر دفاع رژیم صهیونیستی', status: 'current' },
    ] };
    const tweets: TweetAccountEntry[] = [
      { handle: 'realDonaldTrump', name: 'Donald Trump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', platform: 'x' },
      { handle: 'Israel_katz', name: 'Israel Katz', faName: 'اسرائیل کاتز (وزیر دفاع رژیم صهیونیستی)', platform: 'x' },
    ];
    const verdicts = [{
      handle: 'Israel_katz',
      person: { nameFa: 'اسرائیل کاتز', name: 'Israel Katz', platform: 'x' as const },
      verdict: { n: 1, status: 'former' as const, roleFa: 'وزیر دفاع', evidence: 'Katz, former aides' } satisfies PersonIntelVerdict,
    }];
    const r = applyPersonsVerdict(registry, tweets, verdicts, '2026-12-23T10:00:00.000Z');
    expect(r.changed).toHaveLength(1);
    expect(r.tweetsChanged).toBe(true);
    expect(registry.persons[0]!.roleFa).toBe('وزیر دفاع سابق');
    expect(registry.persons[0]!.checkedAt).toBe('2026-12-23T10:00:00.000Z');
    expect(tweets.find((t) => t.handle === 'Israel_katz')!.faName).toBe('اسرائیل کاتز (وزیر دفاع سابق)');
  });

  test('applyPersonsVerdict — حکم unknown: هیچ تغییری نمی‌کند ولی checkedAt مُهر می‌خورد', () => {
    const registry: PersonsRolesRegistry = { version: 1, persons: [
      { handle: 'elonmusk', platform: 'x', nameFa: 'ایلان ماسک', roleFa: 'مدیر اجرایی تسلا و ایکس', status: 'unknown', checkedAt: undefined },
    ] };
    const tweets: TweetAccountEntry[] = [{ handle: 'elonmusk', faName: 'ایلان ماسک (مدیر اجرایی تسلا و ایکس)', platform: 'x' }];
    const r = applyPersonsVerdict(registry, tweets, [{ handle: 'elonmusk', person: { nameFa: 'ایلان ماسک', platform: 'x' }, verdict: { n: 1, status: 'unknown', roleFa: '', evidence: '' } }], '2026-12-23T11:00:00.000Z');
    expect(r.changed).toHaveLength(0);
    expect(r.tweetsChanged).toBe(false);
    expect(registry.persons[0]!.checkedAt).toBe('2026-12-23T11:00:00.000Z'); // دیده شد؛ هفتهٔ بعد دوباره
  });

  test('applyPersonsVerdict — شخصِ بی‌حسابِ رجیستری با حکم current → حساب تازه به فهرست افزوده می‌شود', () => {
    const registry: PersonsRolesRegistry = { version: 1, persons: [] };
    const tweets: TweetAccountEntry[] = [{ handle: 'realDonaldTrump', faName: 'دونالد ترامپ (رئیس‌جمهور آمریکا)', platform: 'x' }];
    const r = applyPersonsVerdict(registry, tweets, [{
      handle: 'gadi_eisenkot',
      person: { nameFa: 'گادی آیزنکوت', name: 'Gadi Eisenkot', platform: 'x' as const },
      verdict: { n: 1, status: 'current' as const, roleFa: 'نخست‌وزیر رژیم صهیونیستی', evidence: 'Prime Minister Gadi Eisenkot' } satisfies PersonIntelVerdict,
    }], '2026-12-23T10:00:00.000Z');
    expect(r.changed).toHaveLength(1);
    expect(tweets).toHaveLength(2);
    expect(tweets[1]!.handle).toBe('gadi_eisenkot');
    expect(tweets[1]!.faName).toBe('گادی آیزنکوت (نخست‌وزیر رژیم صهیونیستی)');
    expect(registry.persons[0]!.roleFa).toBe('نخست‌وزیر رژیم صهیونیستی');
  });
});

// ═══════════ ۳) کشف انتصاب‌های تازه ═══════════

describe('کشف مسئولان تازه', () => {
  test('parseAppointmentsVerdict — شخص + نقش + هندلِ در-تیتر', () => {
    const content = `{"a":[{"nameFa":"آویگدور لیبرمن","name":"Avigdor Liberman","roleFa":"وزیر دفاع رژیم صهیونیستی","handle":"@AvigdorLiberman","evidence":"Israel new defense minister Avigdor Liberman"}]}`;
    const a = parseAppointmentsVerdict(content);
    expect(a).toHaveLength(1);
    expect(a[0]!.nameFa).toBe('آویگدور لیبرمن');
    expect(a[0]!.handle).toBe('AvigdorLiberman');
  });

  test('parseAppointmentsVerdict — هندل حدسی رد می‌شود (فقط @ در-تیتر)؛ خالی = خالی', () => {
    const content = '{"a":[{"nameFa":"کسی","roleFa":"وزیر","handle":"این که نیست"}]}';
    expect(parseAppointmentsVerdict(content)[0]!.handle).toBeUndefined();
    expect(parseAppointmentsVerdict('{"a":[]}')).toHaveLength(0);
    expect(parseAppointmentsVerdict('بی‌ JSON')).toHaveLength(0);
  });

  test('addNewAppointee — با هندل معتبر: رجیستری + فهرست هر دو؛ بدون هندل: فقط رجیستری', () => {
    const registry: PersonsRolesRegistry = { version: 1, persons: [] };
    const tweets: TweetAccountEntry[] = [];
    const withHandle: NewAppointee = { nameFa: 'گادی آیزنکوت', name: 'Gadi Eisenkot', roleFa: 'نخست‌وزیر رژیم صهیونیستی', handle: 'gadi_eisenkot', evidence: 'PM' };
    const r1 = addNewAppointee(registry, tweets, withHandle, '2026-12-23T10:00:00.000Z');
    expect(r1).toMatchObject({ added: true, tweetAdded: true });
    expect(tweets).toHaveLength(1);
    const noHandle: NewAppointee = { nameFa: 'شخص بی‌هندل', roleFa: 'سخنگوی تازه', evidence: 'تیتر' };
    const r2 = addNewAppointee(registry, tweets, noHandle, '2026-12-23T10:00:00.000Z');
    expect(r2.tweetAdded).toBe(false);
    expect(r2.added).toBe(true);
    expect(tweets).toHaveLength(1); // فهرست حساب‌ها دست‌نخورده
    // تکراری — دیگر افزوده نمی‌شود
    const r3 = addNewAppointee(registry, tweets, withHandle, '2026-12-23T10:00:00.000Z');
    expect(r3.added).toBe(false);
    expect(r3.tweetAdded).toBe(false);
    expect(tweets).toHaveLength(1);
  });
});

// ═══════════ ۴) بریدگی سندیکاسیون — ریشهٔ «ناقصه» ═══════════

describe('آشکارساز بریدگی سندیکاسیون (۲۳ دسامبر)', () => {
  // متن واقعی کاتز از صف توییت‌های مانده — ۲۷۵ نویسه، بی‌علامت پایان جمله
  const KATZ_BUDGET_TWEET = 'אני מברך על החלטת הוועדה המשותפת לתקציב הביטחון לאשר תוספת לתקציב הביטחון לשנת 2026 בהיקף של כ-17.3 מיליארד ש"ח, במסגרת המהלך שהובלתי לחיזוק עוצמת צה"ל ובניין הכוח לשנים הבאות.\n\nהאישור יאפשר לקדם תוכניות לעצמאות כחול לבן להצטיידות ארוכות טווח בחלל, במסוקי קרב, בהגנה האווירית';
  test('پست بلندِ بی‌علامتِ پایانِ نزدیک سقف ۲۸۰ → بریده', () => {
    expect(looksTruncatedTweetText(KATZ_BUDGET_TWEET)).toBe(true);
  });
  test('بیانیهٔ هشتگ‌خاتمه (دربار اردن) → کامل؛ بی‌علامتِ پایانِ بلند → بریده', () => {
    expect(looksTruncatedTweetText('His Royal Highness Crown Prince Al Hussein meets with Ireland’s Speaker of the Lower House in Dublin. مطالب مفصلی دربارهٔ همکاری‌های دوجانبه میان دانشگاه‌ها و سنت شفاهی جاافتاده که ادامه دارد و کوتاه نیست واقعاً #Jordan #Ireland')).toBe(false);
    const longNoEnd = 'این جملهٔ آزمایشی برای کشیدن متن تا مرز سقف سندیکاسیون تکرار می‌شود و ادامه دارد. '.repeat(4) + 'اما هیچ علامتِ پایان جمله‌ای در انتها ندارد';
    expect(longNoEnd.length).toBeGreaterThanOrEqual(240);
    expect(looksTruncatedTweetText(longNoEnd)).toBe(true); // بدون نقطه پایانی = بریده
    expect(looksTruncatedTweetText('متن بلند با پایان بست پایان.')).toBe(false);
  });
  test('متن کوتاه (زیر ۱۲۰) و «…» صریح', () => {
    expect(looksTruncatedTweetText('کوتاه')).toBe(false);
    expect(looksTruncatedTweetText('متن بلند نسبتاً که با بریدگی صریح تمام می‌شود…')).toBe(true);
  });
});

// ═══════════ ۵) ویرایش فارسی — «ایراد ادبی و متن غیر فارسیه» ═══════════

describe('نشانه‌های خرابی ترجمه', () => {
  test('needsFaPolish — پایان آویزان «:» (توییت ناقصِ کاربر) و لفظ ساختگی «والاهضرت»', () => {
    expect(needsFaPolish('حال پس از جلسه دیروز همه چیز روشن است و این با در نظر گرفتن چالش‌های بقای سیاسی و وابستگی:')).toBe(true);
    expect(needsFaPolish('والاهضرت شاهزاده حسین در دوبلین با سناتور مارک دالی دیدار کرد.')).toBe(true);
    expect(needsFaPolish('والامقام شاهزاده ولیعهد به ایران سفر نمی‌کند و این متن برای آزمون است.')).toBe(true);
    expect(needsFaPolish('ترامپ امروز گفت که تحریم‌های تازه اعمال می‌شود و این جمله کامل است.')).toBe(false);
    expect(needsFaPolish('کوتاه')).toBe(false);
  });
  test('looksUndertranslated — ترجمهٔ لقیزِ نصفی', () => {
    const orig = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six';
    expect(looksUndertranslated(orig, 'یک دو سه چهار پنج شش هفت هشت نه ده')).toBe(true); // ~۱۰ واژه از ۲۶
    expect(looksUndertranslated(orig, orig.split(' ').map((w, i) => `واژه${i}`).join(' '))).toBe(false); // هم‌طول
    expect(looksUndertranslated(undefined, 'هرچه')).toBe(false);
    expect(looksUndertranslated('کوتاه', 'بلندتر از قدیمی‌ها نیست')).toBe(false); // ورودی کوتاه → داوری معلق
  });
});

// ═══════════ ۶) پارس سرویس‌های متن کامل ═══════════

describe('پارس tweet-result و oEmbed', () => {
  test('syndicationTokenOf — فرمول عمومی ویجت؛ آرگومان بی‌اعتبار → خالی', () => {
    const t = syndicationTokenOf('212524007460644');
    expect(t).toMatch(/^[0-9a-z]+$/);
    expect(t.length).toBeGreaterThan(4);
    expect(syndicationTokenOf('nan')).toBe('');
    expect(syndicationTokenOf('')).toBe('');
  });
  test('parseTweetResultText — فیلد text؛ tombstone → null', () => {
    expect(parseTweetResultText({ __typename: 'TweetResultWithVisibility', text: 'متن کامل توییت بلند' })).toBe('متن کامل توییت بلند');
    expect(parseTweetResultText({ __typename: 'TweetTombstone' })).toBeNull();
    expect(parseTweetResultText({ })).toBeNull();
  });
  test('tweetTextFromOembedHtml — تگ/موجودیت/t.co پاک می‌شود؛ خط‌شکنی می‌ماند', () => {
    const html = '<p dir="ltr" lang="he">האישור יאפשר &amp; לקדם תוכניות<br>בחלל <a href="https://t.co/xyz">https://t.co/xyz</a></p>';
    const t = tweetTextFromOembedHtml(html);
    expect(t).toContain('האישור');
    expect(t).toContain('לקדם');
    expect(t).not.toContain('t.co');
    expect(t).not.toContain('<');
    expect(t).toContain('\n');
    expect(tweetTextFromOembedHtml('')).toBeNull();
  });
});

// ═══════════ ۷) هم‌نشینی با رجیستریِ رسیده — درون‌پرداخت خالص ═══════════

describe('همگامی رجیستری رسیده با فهرست توییت‌ها (۲۳ دسامبر)', () => {
  test('faName فهرست توییت ربات دیگر عنوان کهنهٔ کاتز/نتانیاهو ندارد', () => {
    const accounts: TweetAccountEntry[] = JSON.parse(require('node:fs').readFileSync('bot/tweets.json', 'utf8'));
    const katz = accounts.find((a) => a.handle === 'Israel_katz');
    expect(katz?.faName).toBe('اسرائیل کاتز (وزیر دفاع سابق رژیم صهیونیستی)');
    const bibi = accounts.find((a) => a.handle === 'netanyahu');
    expect(bibi?.faName).toBe('بنیامین نتانیاهو (نخست‌وزیر سابق رژیم صهیونیستی)');
    // مسئولان تازه — نخست‌وزیر و وزیر دفاع جدید رژیم صهیونیستی در فهرست (سرِ اولویت)
    expect(accounts.find((a) => a.handle === 'gadi_eisenkot')?.faName).toBe('گادی آیزنکوت (نخست‌وزیر رژیم صهیونیستی)');
    expect(accounts.find((a) => a.handle === 'AvigdorLiberman')?.faName).toBe('آویگدور لیبرمن (وزیر دفاع رژیم صهیونیستی)');
    // جانسون هم «سابق» — خداحافظی ۱۵ دسامبر
    expect(accounts.find((a) => a.handle === 'SpeakerJohnson')?.faName).toBe('مایک جانسون (رئیس سابق مجلس نمایندگان آمریکا)');
    // روبیو همچنان درسمت (شواهد ۲۲ دسامبر) — دست‌نخورده
    expect(accounts.find((a) => a.handle === 'SecRubio')?.faName).toContain('وزیر خارجهٔ آمریکا');
  });
});
