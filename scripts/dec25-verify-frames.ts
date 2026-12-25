/** تحلیل پیکسلی فریم‌های ۲۵ دسامبر — ابعاد، پنل راهنما، رنگ‌های سبز/آبی/سفید، ساعت درشت. */
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const near = (px: [number, number, number], target: [number, number, number], tol = 18) =>
  Math.abs(px[0] - target[0]) <= tol && Math.abs(px[1] - target[1]) <= tol && Math.abs(px[2] - target[2]) <= tol;

for (const f of ['download/dec25-preview-frame-t0.png', 'download/dec25-preview-frame-t12.png']) {
  const buf = readFileSync(f);
  const img = sharp(buf);
  const meta = await img.metadata();
  console.log(`\n=== ${f} — ${meta.width}×${meta.height} ===`);
  if (meta.width !== 1280 || meta.height !== 1315) { console.log('❌ ابعاد فریم غلط است'); process.exit(1); }

  // ── پنل راهنما (x<180, y>200) — چیپ‌های رنگی باید حاضر باشند
  const panel = await sharp(buf).extract({ left: 0, top: 200, width: 180, height: 1063 }).raw().toBuffer({ resolveWithObject: true });
  const cnt = (t: [number, number, number]) => {
    let n = 0;
    for (let i = 0; i < panel.data.length; i += 3) if (near([panel.data[i]!, panel.data[i + 1]!, panel.data[i + 2]!], t)) n++;
    return n;
  };
  const chips = {
    'برف سبک #7db9f5': cnt([125, 185, 245]),
    'برف #3b82f6': cnt([59, 130, 246]),
    'برف شدید #1d4ed8': cnt([29, 78, 216]),
    'بارش کم #86efac': cnt([134, 239, 172]),
    'بارش #22c55e': cnt([34, 197, 94]),
    'بارش شدید #15803d': cnt([21, 128, 61]),
    'ابر محو ~(97,116,136)': cnt([97, 116, 136], 25),
  };
  for (const [k, v] of Object.entries(chips)) console.log(`${v > 300 ? '✅' : '❌'} چیپ ${k}: ${v} پیکسل`);
  // خط‌چین آفتابی — استروک #9fc3e8
  console.log(`${cnt([159, 195, 232], 30) > 150 ? '✅' : '❌'} استروک آفتابی #9fc3e8: ${cnt([159, 195, 232], 30)}`);

  // ── میلهٔ گرادیان — انتقال عمودی سبز روشن→تیره در ستون میله (x≈128..142)
  const gradCol = await sharp(buf).extract({ left: 128, top: 760, width: 14, height: 300 }).raw().toBuffer({ resolveWithObject: true });
  let topGreen = 0, bottomGreen = 0;
  for (let y = 0; y < 300; y++) for (let x = 0; x < 14; x++) {
    const i = (y * 14 + x) * 3;
    const [r, g, b] = [gradCol.data[i]!, gradCol.data[i + 1]!, gradCol.data[i + 2]!];
    if (g > 120 && g > r + 40 && g > b + 40) (y < 100 ? topGreen++ : bottomGreen++);
  }
  console.log(`${topGreen > 100 && bottomGreen > 100 ? '✅' : '❌'} میلهٔ گرادیان شدت — سبز بالا/پایین: ${topGreen}/${bottomGreen}`);

  // ── ساعت درشت — ناحیهٔ ساعت (x=24..500, y=30..90) باید متن روشنِ سبز-نعنایی داشته باشد
  const clock = await sharp(buf).extract({ left: 24, top: 20, width: 480, height: 80 }).raw().toBuffer({ resolveWithObject: true });
  let clockPixels = 0;
  for (let i = 0; i < clock.data.length; i += 3) {
    const [r, g, b] = [clock.data[i]!, clock.data[i + 1]!, clock.data[i + 2]!];
    if (g > 180 && r > 90 && r < 200 && b > 120 && b < 220) clockPixels++;
  }
  console.log(`${clockPixels > 2000 ? '✅' : '❌'} متن ساعت درشت #8ef0c0: ${clockPixels} پیکسل (فونت ۵۸)`);

  // ── نقشه — لکه‌های بارش سبز روی نقشه (x>180)
  const map = await sharp(buf).extract({ left: 220, top: 220, width: 1000, height: 980 }).raw().toBuffer({ resolveWithObject: true });
  let greenBlobs = 0, blueBlobs = 0, whiteClouds = 0;
  for (let i = 0; i < map.data.length; i += 3) {
    const [r, g, b] = [map.data[i]!, map.data[i + 1]!, map.data[i + 2]!];
    if (g > 120 && g > r + 30 && g > b + 40) greenBlobs++; // بارش سبز (لکه/تار)
    else if (b > 140 && b > r + 50 && b > g + 30) blueBlobs++; // برف آبی
    else if (r > 55 && r < 150 && g > 65 && g < 160 && b > 75 && b < 170 && Math.abs(r - g) < 40 && Math.abs(g - b) < 40 && g > r + 8) whiteClouds++; // مه سفید ابر
  }
  console.log(`${greenBlobs > 3000 ? '✅' : '❌'} لکه‌های بارشِ سبز روی نقشه: ${greenBlobs}`);
  console.log(`${blueBlobs > 1000 ? '✅' : '❌'} لکه‌های برفِ آبی روی نقشه: ${blueBlobs}`);
  console.log(`${whiteClouds > 500 ? '✅' : '❌'} میدان ابرِ سفید محو: ${whiteClouds}`);
}
console.log('\ndone');
