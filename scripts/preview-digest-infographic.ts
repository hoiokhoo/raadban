/** پیش‌نمایش محلی اینفوگرافیک جامع — نمونهٔ واقع‌گرایانه برای بازبینی چشمی (۱۲ دسامبر) */
import { renderDigestInfographicPages } from '../bot/digest-infographic';
import { writeFileSync, mkdirSync } from 'node:fs';

const SINCE = Date.parse('2026-12-11T05:30:00Z'); // ۰۹:۰۰ تهران
const UNTIL = Date.parse('2026-12-11T14:00:00Z'); // ۱۷:۳۰ تهران
const atAfter = (m: number) => new Date(SINCE + m * 60_000).toISOString();

const items = [
  { text: 'حملهٔ اسرائیل به مناطق مرکزی تهران در جنگ غزه انجام شد؛ نیروهای دفاعی ایران بخش عمده‌ای از موشک‌های مقاصد را رهگیری کردند و مقامات از خسارت محدود در چند منطقه خبر دادند.', source: 'ایسنا', sources: ['ایسنا', 'مهر', 'خبرآنلاین'], at: atAfter(10), verified: true },
  { text: 'دلار در بازار آزاد تهران به ۹۲ هزار تومان رسید و بانک مرکزی اعلام کرد برای مدیریت بازار مداخله خواهد کرد؛ اقتصاد ایران تحت فشار تحریم است.', source: 'تجارت‌نیوز', sources: ['تجارت‌نیوز'], at: atAfter(40) },
  { text: 'تیم ملی فوتبال ایران در بازی رفت جام جهانی با درخشش مهاجم خود به پیروزی رسید و هواداران در خیابان‌ها جشن گرفتند.', source: 'ورزش‌سه', sources: ['ورزش‌سه'], at: atAfter(95) },
  { text: 'آغاز ثبت‌نام اعتکاف استانی در شهرستان رودسر با حضور نماینده ولی فقیه برگزار می‌شود.', source: 'مهر رودسر', at: atAfter(150) },
  { text: 'زلزلهٔ ۵٫۱ ریشتری در استان کرمان احساس شد؛ تیم‌های امداد و نجات به منطقه اعزام شدند و تاکنون تلفات گزارش نشده است.', source: 'ایرنا', sources: ['ایرنا', 'ایلنا'], at: atAfter(200), verified: true },
  { text: 'سند چشم‌انداز اقتصادی ایران در جلسهٔ علنی مجلس شورای اسلامی تصویب شد و رئیس‌جمهور امضا کرد.', source: 'خانهٔ ملت', at: atAfter(260) },
  { text: 'قیمت نفت برنت در بازارهای جهانی پس از نشست اوپک پلاس حدود سه درصد رشد کرد و به ۷۸ دلار رسید.', source: 'رویترز', sources: ['رویترز'], at: atAfter(300) },
  { text: 'فولاد خوزستان در دیدار لیگ برتر شکست سنگین را تجربه کرد و سرمربی پس از بازی استعفا داد.', source: 'ورزش‌سه', at: atAfter(340) },
  { text: 'شرکت بزرگ فناوری مدل جدید هوش مصنوعی خود را با قابلیت استدلال چندزبانه معرفی کرد.', source: 'زومیت', at: atAfter(380) },
  { text: 'وزیر خارجهٔ ایران دربارهٔ مذاکرات هسته‌ای با نمایندگان اروپا در ژنو گفت به توافق نزدیک هستیم و تحریم‌ها باید برداشته شود.', source: 'ایرنا', sources: ['ایرنا', 'تسنیم', 'فارس', 'ایلنا'], at: atAfter(420), verified: true },
  { text: 'بانک مرکزی اروپا نرخ بهره را در نشست دسامبر ثابت نگه داشت و دربارهٔ تورم ابر کوهی هشدار داد.', source: 'بلومبرگ', sources: ['بلومبرگ', 'رویترز'], at: atAfter(460), verified: true },
  { text: 'بارش سنگین برف در استان‌های شمالی کشور باعث قطع جادهٔ هراز شد و راهداری از سفر غیرضروری جلوگیری می‌کند.', source: 'مهر', sources: ['مهر'], at: atAfter(500) },
];

const cards = await renderDigestInfographicPages({
  headline: 'اینفوگرافیک جامع اخبار',
  daypart: 'عصرگاهی',
  analysisTitle: 'جنگ و دیپلماسی در یک روز — رهگیری تهران، توافق نزدیک در ژنو و بازارهای متلاطم',
  items,
  window: { sinceMs: SINCE, untilMs: UNTIL },
});

console.log('صفحات:', cards.length, '— ابعاد:', cards.map((c) => `${c.width}×${c.height}`).join(' | '));
mkdirSync('/home/z/my-project/scripts/preview', { recursive: true });
cards.forEach((c, i) => {
  const p = `/home/z/my-project/scripts/preview/digest-info-${i + 1}.png`;
  writeFileSync(p, c.png);
  console.log('نوشته شد:', p, `${(c.png.length / 1024).toFixed(0)}KB`);
});
