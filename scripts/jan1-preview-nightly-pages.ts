// پیش‌نمایش بصری جمع‌بندی چندصفحه‌ای — تحلیل واقع‌نمای کامل → PNG صفحات در /tmp/nightly-preview/
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseNightlySections, renderNightlyImagePagesPng, type NightlyImageInput } from '../bot/nightly-image';
import { tripleDateOf } from '../bot/calendar';

const FA_EVENT_TMPL = (n: number) =>
  `رویداد شمارهٔ ${n}: دور ${n}م مذاکرات غیرمستقیم دربارهٔ پروندهٔ هسته‌ای با میانجیگری عمان در مسقط برگزار شد و هر دو طرف ارزیابی مثبت داشتند و ادامهٔ دور بعدی هفتهٔ آینده اعلام شد.`;

function fullAnalysis(): string {
  const events: string[] = [];
  for (let i = 1; i <= 30; i++) events.push(`${i}. ${i % 3 === 1 ? '✅ ' : ''}${FA_EVENT_TMPL(i)} (+۲ منبع دیگر)`);
  return [
    '🧭 روز مذاکرات غیرمستقیم و فشار انرژی',
    '',
    '📊 پانورامای امروز',
    'روز با خبر مذاکرات مسقط گذشت؛ بازار سرمایه رشد کرد و دلار در کانال ثابت ماند؛ نفت با ابهام تحریم نوسان کرد.',
    '',
    '🗂 رویدادهای امروز',
    ...events,
    '',
    '🔗 پیوند رویدادهای امروز',
    '• بیانیه‌های تل‌آویو و مذاکرات مسقط دو سر یک ماجرای واحدند.',
    '• رشد بورس تهران هم‌زمان با آرامش ارز نشانهٔ بازگشت اعتماد است.',
    '',
    '🧠 تحلیل عمیق',
    '• میانجیگری عمان نشان می‌دهد هر دو طرف به کانال غیرمستقیم وفادارند؛ تمدید دور بعد تأیید همین است.',
    '• رشد نماد فولاد پیش‌ران تقاضای منطقه‌ای است و با نفت گران‌تر شدت می‌گیرد.',
    '',
    '📈 روندها و ادامهٔ ماجراها',
    '• ادامهٔ ماجرای مذاکرات از روز ۲۱ دسامبر — دور چهارم هفتهٔ آینده در مسقط.',
    '',
    '🔮 نتیجه‌گیری',
    '• پیام اصلی امروز ریزش نکردن مذاکرات در برابر فشار لفظی است؛ فردا واکنش رسمی تهران را رصد کنید.',
    '',
    '🗞 منابع: ایرنا، تسنیم، 𝕏 نتانیاهو',
    '',
    '🧷 خلاصهٔ حافظه: مذاکرات مثبت؛ دلار ثابت؛ بورس رشد.',
  ].join('\n');
}

const outDir = '/tmp/nightly-preview';
mkdirSync(outDir, { recursive: true });
const parsed = parseNightlySections(fullAnalysis());
const input: NightlyImageInput = {
  date: tripleDateOf('2027-01-01', 'Asia/Tehran', 'umalqura'),
  title: parsed.title,
  sections: parsed.sections,
  eventsCount: 30,
  timeLabel: '۲۲:۰۰',
};
const cards = await renderNightlyImagePagesPng(input);
if (!cards) { console.error('render null'); process.exit(1); }
console.log(`pages=${cards.length}`);
for (let i = 0; i < cards.length; i++) {
  writeFileSync(join(outDir, `page-${i + 1}.png`), cards[i]!.png);
  console.log(`page-${i + 1}.png ${cards[i]!.width}x${cards[i]!.height} ${(cards[i]!.png.length / 1024).toFixed(0)}KB`);
}
