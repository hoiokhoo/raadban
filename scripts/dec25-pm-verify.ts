/** تحلیل پیکسلی فریم‌های ۲۵ دسامبر (بعدازظهر) —
 *  ۱) ساعت درشت (فونت ۷۲) سمت راستِ سربرگ + عنوان/تاریخ سمت چپ
 *  ۲) پیکسل‌های ریزترِ گرید ۰٫۲۵°: لبه‌ها/جزئیات بیشتر در میدان بارش، پوشش پیوسته */
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const near = (px: [number, number, number], target: [number, number, number], tol = 18) =>
  Math.abs(px[0] - target[0]) <= tol && Math.abs(px[1] - target[1]) <= tol && Math.abs(px[2] - target[2]) <= tol;

/** شمار پیکسل‌های ناحیه با شرط رنگی */
const countIn = async (buf: Buffer, region: { left: number; top: number; width: number; height: number }, cond: (r: number, g: number, b: number) => boolean) => {
  const { data } = await sharp(buf).extract(region).raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let i = 0; i < data.length; i += 3) if (cond(data[i]!, data[i + 1]!, data[i + 2]!)) n++;
  return n;
};

for (const step of ['0-25', '0-4']) {
  const f = `download/dec25pm-preview-step${step}-t0.png`;
  const buf = readFileSync(f);
  const meta = await sharp(buf).metadata();
  console.log(`\n=== ${f} — ${meta.width}×${meta.height} ===`);
  if (meta.width !== 1280 || meta.height !== 1315) { console.log('❌ ابعاد غلط'); process.exit(1); }

  // ── ۱) ساعتِ درشت سمت راست — متن سبز-نعنایی #8ef0c0 در نیمهٔ راستِ سربرگ
  const clockRight = await countIn(buf, { left: 780, top: 30, width: 476, height: 80 }, (r, g, b) => g > 180 && r > 90 && r < 200 && b > 120 && b < 220);
  const clockLeft = await countIn(buf, { left: 24, top: 30, width: 480, height: 80 }, (r, g, b) => g > 180 && r > 90 && r < 200 && b > 120 && b < 220);
  const f72 = 2000; // متن فونت ۷۲ در ناحیه → چند هزار پیکسل؛ AA متنی کوچک (کمتر از ۵۰۰) ساعت نیست
  console.log(`${clockRight > f72 ? '✅' : '❌'} ساعت درشت سمت راست (#8ef0c0): ${clockRight} پیکسل`);
  console.log(`${clockLeft < 500 ? '✅' : '❌'} سمت چپ دیگر ساعت ندارد (فقط AA متن‌های ریز): ${clockLeft} پیکسل`);

  // ── عنوان/تاریخ سمت چپ — متن سفید #ffffff در نیمهٔ چپِ سربرگ
  const titleLeft = await countIn(buf, { left: 24, top: 30, width: 500, height: 60 }, (r, g, b) => r > 225 && g > 225 && b > 225);
  console.log(`${titleLeft > 1200 ? '✅' : '❌'} عنوان سفید سمت چپ: ${titleLeft} پیکسل`);

  // ── ۲) میدان بارش سبز روی نقشه + تراکم لبه‌ها (جزئیات)
  const mapRegion = { left: 220, top: 220, width: 1000, height: 980 };
  const { data: map } = await sharp(buf).extract(mapRegion).raw().toBuffer({ resolveWithObject: true });
  const W = mapRegion.width;
  let green = 0;
  const isGreen = (r: number, g: number, b: number) => g > 120 && g > r + 30 && g > b + 40;
  const isBlue = (r: number, g: number, b: number) => b > 140 && b > r + 50 && b > g + 30;
  for (let y = 0; y < mapRegion.height; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    const [r, g, b] = [map[i]!, map[i + 1]!, map[i + 2]!];
    if (isGreen(r, g, b)) green++;
    else if (isBlue(r, g, b)) green++;
  }
  console.log(`${green > 2500 ? '✅' : '❌'} پیکسل‌های بارش/برف روی نقشه: ${green}`);
}

// ── مقایسهٔ دو گام: بافتِ سامانهٔ بارش — انرژی گرادیان فقط در جعبهٔ سامانه (x 256..768, y 300..664)
//  لکه‌های ریزتر + تاری کمتر = گذارهای بیشتر در هر پیکسل = جزئیات بیشتر ──
const edgeOf = async (step: string) => {
  const buf = readFileSync(`download/dec25pm-preview-step${step}-t0.png`);
  const region = { left: 256, top: 300, width: 512, height: 364 };
  const { data } = await sharp(buf).extract(region).raw().toBuffer({ resolveWithObject: true });
  const W = region.width;
  let grad = 0;
  for (let y = 0; y < region.height; y++) for (let x = 0; x + 1 < W; x++) {
    const i = (y * W + x) * 3;
    grad += Math.abs(data[i]! - data[i + 3]!) + Math.abs(data[i + 1]! - data[i + 4]!) + Math.abs(data[i + 2]! - data[i + 5]!);
  }
  return grad;
};
const e025 = await edgeOf('0-25');
const e04 = await edgeOf('0-4');
console.log(`\n${e025 > e04 ? '✅' : '❌'} بافتِ ۰٫۲۵° (${e025}) درشت‌تر از ۰٫۴° (${e04}) — پیکسل ریزتر = جزئیات بیشتر`);
console.log('done');
