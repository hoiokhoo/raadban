// آزمایش لایه‌های ضدتکرار روی جفت‌های گریختهٔ واقعی (۲۶ دسامبر — ممیزی پایلوت)
import { tokensOf, jaccard } from '../../bot/bot';
import { isDuplicateText, bigramSimilarity, bigramsOf } from '../../bot/hourly';

const pairs: [string, string, string][] = [
  ['ترامپ', 'کسانی که می گویند حمله به ایران اشتباه بود احمق هستند ما در حال دستیابی به یک پیروزی بزرگ هستیم', 'ترامپ: کسانی که می گویند حمله به ایران اشتباه بود احمق هستند ما در حال دستیابی به یک پیروزی'],
  ['انفلوانزا', 'فروکش کردن موج انفلوانزا در کودکان تهران کاهش مراجعه به مراکز درمانی با تعطیلی مدارس تهران', 'جدیدترین وضعیت موج انفلوانزا در کودکان تهران کاهش مراجعه به مراکز درمانی با تعطیلی مدارس'],
  ['کرانه', 'یورش نظامیان اشغالگر و بازداشت ۱۰ فلسطینی در کرانه باختری تهران ایرنا منابع خبری گزارش دادند', 'یورش نظامیان اشغالگر و بازداشت ۱۰ فلسطینی در کرانه باختری منابع خبری گزارش دادند که نظامیا'],
  ['معتادان', 'ثبت اطلاعات معتادان متجاهر در سامانه تشخیص هویت دبیر مرکز رصد پایش و مدیریت اسیب های اجتما', 'ثبت اطلاعات معتادان متجاهر در سامانه تشخیص هویت دبیر مرکز رصد پایش و مدیریت اسیب های اجتما'],
];

for (const [name, a, b] of pairs) {
  const A = tokensOf(a), B = tokensOf(b);
  const strong = isDuplicateText(A, B, { strong: 0.55 });
  const strongTight = isDuplicateText(A, B, { strong: 0.5 });
  const j = jaccard(a, b);
  const bg = bigramSimilarity(a, b);
  const bgA = bigramsOf(a), bgB = bigramsOf(b);
  let inter = 0; for (const g of bgA) if (bgB.has(g)) inter++;
  const bgContain = inter / Math.min(bgA.size, bgB.size);
  console.log(`${name}: token-J=${j.toFixed(2)} strongDup(0.55)=${strong} strongDup(0.5)=${strongTight} bigramJ=${bg.toFixed(2)} bigramContain=${bgContain.toFixed(2)} tokA=${A.size} tokB=${B.size}`);
}
