/**
 * وریفای ۲۰ دسامبر — رفتار زندهٔ نردبان تفکیک fetchForecastGif روی IP فرسوده:
 * انتظار: سه پله (۰٫۴° → ۰٫۸° → ۱٫۲°) هرکدام ۴۲9 «سهمیه تمام» را در لاگ نشان می‌دهند
 * و در پایان null صادقانه (اینجا IP سندباکس فرسوده است — روی رانر/IP تازه پلهٔ اول
 * می‌نشیند و گیف ساخته می‌شود). چیزی ارسال نمی‌شود — فقط ساخت.
 */
import { fetchForecastGif } from '../bot/forecast-gif';
import { tripleDateOf } from '../bot/calendar';

const date = tripleDateOf(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date()), 'Asia/Tehran', 'umalqura');
console.log('calling fetchForecastGif (live, no send) ...');
const out = await fetchForecastGif(date).catch((e) => {
  console.log('unexpected throw:', String(e));
  return null;
});
if (out) {
  console.log(`GIF built: ${out.gif.length} bytes ${out.width}x${out.height} gridStep=${out.gridStep}°`);
} else {
  console.log('returned null (honest) — سطح IP سندباکس فرسوده است؛ روی رانر تازه پله‌ها یکی می‌نشیند');
}
