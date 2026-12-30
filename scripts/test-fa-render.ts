/**
 * آزمون رندر فارسی با resvg — آیا حروف فارسی پیوسته و راست‌به‌چپ درست رندر می‌شوند؟
 * اسکریپت یک‌بارمصرف — خروجی: /tmp/fa-render-test.png
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const fontDir = join(import.meta.dir, '..', 'bot', 'assets', 'fonts');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="360" viewBox="0 0 720 360">
  <rect width="720" height="360" fill="#0b1f3a" rx="18"/>
  <text x="690" y="80" font-family="Vazirmatn" font-weight="700" font-size="34" fill="#ffffff" text-anchor="end">پیش‌بینی ساعتی فردا — تهران</text>
  <text x="690" y="130" font-family="Vazirmatn" font-size="24" fill="#9fc3ef" text-anchor="end">پنجشنبه — ۲۲ آبان ۱۴۰۵ • ۱۳ نوامبر ۲۰۲۶</text>
  <text x="690" y="190" font-family="Vazirmatn" font-size="22" fill="#ffffff" text-anchor="end">کمینه ۳° / بیشینه ۱۵° · بیشترین بارش ۶۵٪ حدود ۱۵:۰۰</text>
  <text x="690" y="250" font-family="Vazirmatn" font-size="20" fill="#c9d9ee" text-anchor="end">نیمه‌ابری · بارش ۱۰٪ · باد ۹ کیلومتر بر ساعت</text>
  <text x="30" y="320" font-family="Vazirmatn" font-weight="700" font-size="18" fill="#8fb7e8">۱۴:۰۰ · ۱۶°</text>
</svg>`;

const resvg = new Resvg(svg, {
  fitTo: { mode: 'width', value: 720 },
  font: {
    fontFiles: [join(fontDir, 'Vazirmatn-Regular.ttf'), join(fontDir, 'Vazirmatn-Bold.ttf'), join(fontDir, 'Vazirmatn-Medium.ttf')],
    loadSystemFonts: false,
    defaultFontFamily: 'Vazirmatn',
  },
  background: 'rgba(0,0,0,0)',
});
const png = resvg.render().asPng();
writeFileSync('/tmp/fa-render-test.png', png);
const meta = resvg.render();
console.log(`PNG: ${png.length} bytes, ${meta.width}x${meta.height}`);
console.log('OK — /tmp/fa-render-test.png');
