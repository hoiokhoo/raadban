/**
 * 🖋 قالب‌های صفحهٔ اینفوگرافیک — ساختار استاندارد شش‌بخشی پرامپت استاد (بند ۴):
 *  سربرگ (لوگو/نام/عنوان/تاریخ/ساعت/شناسه/نسخه) • نکات کلیدی (جلد) • مهم‌ترین تحولات
 *  (رتبه + صحنهٔ اختصاصی + تیتر + منبع/ساعت + متر اهمیت) • تحلیل موضوعات (پنل‌های مستقل)
 *  • داده‌ها و اعداد (کاشی + نمودار میله + ریتم + منابع برتر) • چشم‌انداز + منابع.
 *
 * همهٔ توابع خالص‌اند: InfographicSpec → رشتهٔ SVG. راست‌چینی با غلاف RTL (\u202B) و
 * text-anchor=end؛ فونت از card-font (B Nazanin/Vazirmatn) — بند ۶: متن با موتور
 * تایپوگرافی واقعی، نه مدل تصوورساز. نسبت عمودی ۴:۵ (۱۰۸۰×۱۳۵۰).
 *
 * بازبینی چشمی ۱۲ دسامبر (VLM): فاصله‌گذاری‌ها پس از QA تنظیم شد — سربرگ جلد بدون
 * تداخلِ خط عنوان با خط تاریخ؛ پنل موضوعات عنوان را زیر صحنه می‌نشاند؛ صفحات نیمه‌خالی
 * با بالشتک‌ریزی و وسط‌چینی عمودی متعادل شدند.
 */
import { faDigits } from '../daily';
import { wrapFaFull } from '../news-card';
import {
  IG_W, IG_PAGE_H, IG_PAD, IG_MAST_H, IG_MAST_SLIM_H, IG_FOOTER_H,
  IG_BRAND, catColor, sceneSvg, svgFrameV, brandMarkSvg,
} from './design';
import { editionLabel, type InfographicSpec, type InfoStory, type InfoTopicPanel, type InfoRhythmRow } from './spec';

const PAGE_H = IG_PAGE_H;
const W = IG_W;
const PAD = IG_PAD;
const FONT = "'B Nazanin', Vazirmatn, sans-serif";

function esc(s: string): string {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}
function fa(n: number | string): string {
  return faDigits(String(n));
}

/** متر اهمیت پنج‌بندی — پرشده = پنجکِ امتیاز. خالص. */
function meterFilled(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil(Math.max(0, Math.min(100, score)) / 20)));
}

/** خطوط تیتر — تا ۳ خط × ۴۰ نویسه. خالص. */
function headlineLines(text: string, maxLines = 3, chars = 40): string[] {
  return wrapFaFull(text || '', chars).slice(0, maxLines);
}

// ---------- پانوشت مشترک (بند ۸: هویت ثابت — همهٔ صفحات یکی) ----------

function footerSvg(spec: InfographicSpec, page: number, of: number): string {
  const id = `شناسه: ${spec.masthead.reportId}`;
  const pg = of > 1 ? `صفحهٔ ${fa(page)} از ${fa(of)}` : '';
  return `
  <line x1="${PAD}" y1="${PAGE_H - IG_FOOTER_H + 6}" x2="${W - PAD}" y2="${PAGE_H - IG_FOOTER_H + 6}" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.5"/>
  <text x="${W - PAD}" y="${PAGE_H - 20}" font-size="20" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(esc(`${IG_BRAND.name} • ${spec.masthead.daypart}`))}</text>
  <text x="${PAD}" y="${PAGE_H - 20}" font-size="20" fill="${IG_BRAND.textFaint}" text-anchor="start">${rtl(esc(pg ? `${id} • ${pg}` : id))}</text>`;
}

// ---------- سربرگ‌ها ----------

/** سربرگ کامل جلد — لوگو + برند + عنوان + تاریخ/ساعت + نسخه/چرخه (بخش ۱). خالص. */
function coverMastheadSvg(spec: InfographicSpec): string {
  const m = spec.masthead;
  const headLines = wrapFaFull(m.headline, 30).slice(0, 2);
  const markR = 44;
  const textX = W - PAD - markR * 2 - 22;
  return `
  <rect width="${W}" height="${IG_MAST_H}" fill="url(#mast)"/>
  <circle cx="${W - 128}" cy="${IG_MAST_H / 2}" r="96" fill="#ffffff" opacity="0.06"/>
  ${brandMarkSvg(W - PAD - markR, 60, markR)}
  <text x="${textX}" y="46" font-size="40" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(m.brand || IG_BRAND.name))}</text>
  <text x="${textX}" y="80" font-size="21" fill="#d8dcf5" text-anchor="end">${rtl('رصد لحظه‌ای خبر — چه کسی اول گفت؟')}</text>
  ${headLines.map((ln, i) => `<text x="${textX}" y="${136 + i * 46}" font-size="37" font-weight="700" fill="${IG_BRAND.textLight}" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}
  <text x="${textX}" y="${IG_MAST_H - 26}" font-size="23" fill="#d8dcf5" text-anchor="end">${rtl(esc(`${m.dateLine} • ساعت ${m.timeLabel} تهران`))}</text>
  <rect x="${PAD}" y="30" width="172" height="40" rx="20" fill="${IG_BRAND.gold}" opacity="0.16"/>
  <text x="${PAD + 86}" y="57" font-size="22" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="middle">${rtl(esc(m.daypart.slice(0, 16)))}</text>
  <rect x="${PAD}" y="82" width="172" height="40" rx="20" fill="#ffffff" opacity="0.08"/>
  <text x="${PAD + 86}" y="109" font-size="21" fill="${IG_BRAND.textDim}" text-anchor="middle">${rtl(esc(editionLabel(m.edition)))}</text>
  <text x="${PAD}" y="${IG_MAST_H - 26}" font-size="21" fill="${IG_BRAND.textFaint}" text-anchor="start">${rtl(esc(`شناسهٔ گزارش: ${m.reportId}`))}</text>`;
}

/** سربرگ نازک صفحات داخلی. خالص. */
function slimMastheadSvg(spec: InfographicSpec, title: string, subtitle: string, page: number, of: number): string {
  return `
  <rect width="${W}" height="${IG_MAST_SLIM_H}" fill="url(#mast)"/>
  <circle cx="${W - 108}" cy="${IG_MAST_SLIM_H / 2}" r="52" fill="#ffffff" opacity="0.06"/>
  ${brandMarkSvg(W - PAD - 30, IG_MAST_SLIM_H / 2, 26)}
  <text x="${W - PAD - 76}" y="54" font-size="31" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(title))}</text>
  <text x="${W - PAD - 76}" y="92" font-size="21" fill="#d8dcf5" text-anchor="end">${rtl(esc(subtitle.slice(0, 58)))}</text>
  <rect x="${PAD}" y="${IG_MAST_SLIM_H - 54}" width="206" height="36" rx="18" fill="${IG_BRAND.gold}" opacity="0.16"/>
  <text x="${PAD + 103}" y="${IG_MAST_SLIM_H - 29}" font-size="21" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="middle">${rtl(esc(`صفحهٔ ${fa(page)} از ${fa(of)}`))}</text>`;
}

// ---------- صفحهٔ جلد ----------

/** SVG جلد — سربرگ + بازه + موضوع تحلیل + نکات کلیدی + کاشی‌ها + فهرست شماره. خالص. */
export function makeCoverSvg(spec: InfographicSpec, page: number, of: number): string {
  const GAP = 18;
  const inner0 = coverMastheadSvg(spec);
  const kp = spec.keyPoints.slice(0, 4);
  const tiles = spec.keyNumbers.slice(0, 4);
  const tl = spec.analysisTitle ? wrapFaFull(spec.analysisTitle, 44).slice(0, 2) : [];
  // ارتفاع بلوک‌ها — پیش‌محاسبه؛ فضا باقی‌مانده به‌یکسان میان فاصله‌ها پخش می‌شود (تعادل عمودی؛ بازبینی چشمی ۱۲ دسامبر)
  const chipH = 52;
  const titleH = tl.length > 0 ? 70 + (tl.length - 1) * 42 : 0;
  const kpH = kp.length > 0 ? 54 + kp.length * 62 + 12 : 0;
  const tilesH = tiles.length > 0 ? 110 : 0;
  const tocList = [
    `مهم‌ترین تحولات — ${fa(spec.stories.length)} خبر برتر`,
    spec.topics.length > 0 ? `تحلیل موضوعات — ${fa(spec.topics.length)} موضوع` : '',
    spec.catRows.length > 0 ? 'داده‌ها و اعداد مهم — نمودار و ریتم' : '',
    spec.outlook.length > 0 ? `چشم‌انداز — ${fa(spec.outlook.length)} نکتهٔ رصد` : '',
  ].filter(Boolean);
  const tocGap = 54;
  const tocH = tocList.length > 0 ? 32 + tocList.length * tocGap : 0;
  const nBlocks = (chipH > 0 ? 1 : 0) + (titleH > 0 ? 1 : 0) + (kpH > 0 ? 1 : 0) + (tilesH > 0 ? 1 : 0) + (tocH > 0 ? 1 : 0);
  const leftover = PAGE_H - IG_FOOTER_H - 16 - IG_MAST_H - chipH - titleH - kpH - tilesH - tocH - GAP * (nBlocks - 1);
  const gap = nBlocks > 1 ? Math.max(GAP, GAP + Math.max(0, leftover) / nBlocks) : GAP;

  let y = IG_MAST_H + 16;
  let inner = inner0;

  // چیپ بازهٔ پوشش
  inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${chipH}" rx="12" fill="${IG_BRAND.gold}" opacity="0.10"/>
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${chipH}" rx="12" fill="none" stroke="${IG_BRAND.gold}" stroke-opacity="0.4" stroke-width="1.5"/>
  <circle cx="${W - PAD - 26}" cy="${y + 26}" r="6" fill="${IG_BRAND.gold}"/>
  <text x="${W - PAD - 48}" y="${y + 34}" font-size="24" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(esc(`بازهٔ پوشش: ${spec.windowLabel}`.slice(0, 64)))}</text>`;
  y += chipH + gap;

  // بنر موضوع تحلیل (تیتر تحلیلی — 🧭 مدل)
  if (titleH > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${titleH}" rx="16" fill="#0d1740" stroke="${IG_BRAND.gold}" stroke-opacity="0.35" stroke-width="1.5"/>
  <rect x="${W - PAD - 12}" y="${y + 12}" width="6" height="${titleH - 24}" rx="3" fill="${IG_BRAND.gold}"/>
  <text x="${PAD + 20}" y="${y + 34}" font-size="22" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="start">${rtl('موضوع تحلیل')}</text>
  ${tl.map((ln, j) => `<text x="${W - PAD - 36}" y="${y + 72 + j * 42}" font-size="29" font-weight="700" fill="${IG_BRAND.textLight}" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
    y += titleH + gap;
  }

  // نکات کلیدی این شماره
  if (kpH > 0) {
    const lh = 62;
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${kpH}" rx="16" fill="#ffffff" opacity="0.06"/>
  <text x="${W - PAD - 20}" y="${y + 42}" font-size="27" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('نکات کلیدی این شماره')}</text>
  <rect x="${PAD + 18}" y="${y + 54}" width="${W - PAD * 2 - 36}" height="3" rx="1.5" fill="${IG_BRAND.gold}" opacity="0.5"/>`;
    kp.forEach((line, i) => {
      const ry = y + 54 + 34 + i * lh;
      inner += `
  <circle cx="${W - PAD - 40}" cy="${ry}" r="21" fill="${IG_BRAND.gold}" opacity="0.16"/>
  <circle cx="${W - PAD - 40}" cy="${ry}" r="21" fill="none" stroke="${IG_BRAND.gold}" stroke-width="1.5" stroke-opacity="0.5"/>
  <text x="${W - PAD - 40}" y="${ry + 8}" font-size="22" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="middle">${rtl(fa(i + 1))}</text>
  <text x="${W - PAD - 74}" y="${ry + 9}" font-size="25" fill="${IG_BRAND.textLight}" text-anchor="end">${rtl(esc(line))}</text>`;
    });
    y += kpH + gap;
  }

  // کاشی‌های آماری
  if (tilesH > 0) {
    const tw = (W - PAD * 2 - (tiles.length - 1) * 12) / tiles.length;
    tiles.forEach((t, i) => {
      const tx = W - PAD - i * (tw + 12) - tw;
      inner += `
  <rect x="${tx.toFixed(1)}" y="${y}" width="${tw.toFixed(1)}" height="${tilesH}" rx="14" fill="#ffffff" opacity="0.07"/>
  <rect x="${tx.toFixed(1)}" y="${y}" width="${tw.toFixed(1)}" height="${tilesH}" rx="14" fill="none" stroke="${IG_BRAND.gold}" stroke-opacity="0.35" stroke-width="1.5"/>
  <text x="${(tx + tw / 2).toFixed(1)}" y="${y + 58}" font-size="44" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(esc(t.value))}</text>
  <text x="${(tx + tw / 2).toFixed(1)}" y="${y + 92}" font-size="21" fill="${IG_BRAND.textDim}" text-anchor="middle">${rtl(esc(t.label))}</text>`;
    });
    y += tilesH + gap;
  }

  // فهرست «در این شماره»
  if (tocH > 0) {
    inner += `
  <text x="${W - PAD - 4}" y="${y + 26}" font-size="23" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl('در این شماره')}</text>`;
    tocList.forEach((line, i) => {
      inner += `
  <text x="${W - PAD - 42}" y="${y + 70 + i * tocGap}" font-size="23" fill="${IG_BRAND.textDim}" text-anchor="end">${rtl(esc(line))}</text>
  <circle cx="${W - PAD - 18}" cy="${y + 62 + i * tocGap}" r="4" fill="${IG_BRAND.gold}" opacity="0.7"/>`;
    });
  }

  inner += footerSvg(spec, page, of);
  return svgFrameV(inner, PAGE_H, FONT);
}


// ---------- صفحات «مهم‌ترین تحولات» ----------

const STORY_ROW_PAD = 16;
const STORY_SCENE_H = 77; // ۱۰۰×۷۰ نرمال با w=110
const STORY_SCENE_W = 110;
const STORY_META_H = 46;
const STORY_LINE_H = 42;

/** ارتفاع طبیعی ردیف خبر. خالص. */
export function storyRowHeight(st: InfoStory): number {
  const lines = Math.max(1, Math.min(3, (st.headline && st.headline.length) || 1));
  return STORY_ROW_PAD * 2 + Math.max(STORY_SCENE_H, lines * STORY_LINE_H + 14) + STORY_META_H;
}

/** SVG یک صفحهٔ «مهم‌ترین تحولات» — ۳ خبر: رتبه + صحنه + تیتر + منبع/ساعت + متر.
 *  بالشتک‌ریزی کشسان + وسط‌چینی عمودی — صفحه پر و متعادل می‌ماند. خالص. */
export function makeStoriesSvg(spec: InfographicSpec, page: InfoStory[], part: { no: number; page: number; of: number }): string {
  const sub = `${spec.masthead.dateLine} • ${spec.windowLabel}`;
  let inner = slimMastheadSvg(spec, 'مهم‌ترین تحولات', sub, part.page, part.of);
  const top = IG_MAST_SLIM_H + 16;
  const baseGap = 18;
  const rowsH = page.reduce((a, st) => a + storyRowHeight(st), 0);
  // فضا را میان ردیف‌ها پخش کن — هر ردیف تا +۶۴ بالشتکِ عمودی می‌گیرد (خالی بزرگ ممنوع)
  const room = PAGE_H - IG_FOOTER_H - top - rowsH - baseGap * (page.length - 1);
  const padEach = Math.max(0, Math.min(64, room / Math.max(1, page.length)));
  const usedH = rowsH + padEach * page.length + baseGap * (page.length - 1);
  let y = top + Math.max(0, (PAGE_H - IG_FOOTER_H - top - usedH) / 2) * 0.8;
  const color = (st: InfoStory) => catColor(st.cat);

  page.forEach((st, i) => {
    const c = color(st);
    const rh = storyRowHeight(st) + padEach;
    inner += `
  <rect x="${PAD}" y="${y}" width="${W - PAD * 2}" height="${rh}" rx="16" fill="${i % 2 === 0 ? '#f6f8ff' : '#eef1fb'}"/>
  <rect x="${W - PAD - 6}" y="${y + 10}" width="6" height="${rh - 20}" rx="3" fill="${c}"/>`;
    // رتبه + صحنه (راست — بدون هم‌پوشانی: دایرهٔ رتبه سپس صحنه)
    inner += `
  <circle cx="${W - PAD - 42}" cy="${y + STORY_ROW_PAD + STORY_SCENE_H / 2}" r="28" fill="${c}"/>
  <text x="${W - PAD - 42}" y="${y + STORY_ROW_PAD + STORY_SCENE_H / 2 + 10}" font-size="31" font-weight="700" fill="#ffffff" text-anchor="middle">${rtl(fa(st.rank))}</text>
  ${sceneSvg(W - PAD - 190, y + STORY_ROW_PAD + 3, STORY_SCENE_W, st.cat, c, 0.9)}`;
    // تیتر — چیده‌شده
    const lines = (st.headline && st.headline.length > 0 ? st.headline : headlineLines((st.headline || ['']).join(' '))).slice(0, 3);
    lines.forEach((ln, j) => {
      inner += `
  <text x="${W - PAD - 206}" y="${y + STORY_ROW_PAD + 42 + j * STORY_LINE_H}" font-size="27" font-weight="700" fill="${IG_BRAND.textDark}" text-anchor="end">${rtl(esc(ln))}</text>`;
    });
    // نوار متا — منبع/ساعت/چندمنبعی + متر اهمیت (پایین ردیف)
    const metaY = y + rh - STORY_META_H + 30;
    const srcN = st.sourcesN > 1 ? ` • به‌روایت ${fa(st.sourcesN)} منبع` : ' • تک‌منبعی';
    const tick = st.verified ? ' • تیک‌دار' : '';
    const dayPart = st.dayLabel ? `${st.dayLabel} • ` : '';
    inner += `
  <text x="${W - PAD - 16}" y="${metaY}" font-size="21" fill="${IG_BRAND.metaDark}" text-anchor="end">${rtl(esc(`${dayPart}${st.source} • ${st.hhmm || '—'}${srcN}${tick}`.slice(0, 74)))}</text>`;
    const filled = meterFilled(st.score);
    for (let k = 0; k < 5; k++) {
      const mx = PAD + 16 + k * 30;
      inner += `
  <rect x="${mx}" y="${metaY - 16}" width="24" height="10" rx="5" fill="${k < filled ? c : '#d9deee'}" opacity="${k < filled ? 0.95 : 1}"/>`;
    }
    inner += `
  <text x="${PAD + 16 + 5 * 30 + 8}" y="${metaY - 6}" font-size="20" font-weight="700" fill="${IG_BRAND.metaDark}" text-anchor="start">${rtl(esc(`امتیاز ${fa(st.score)}`))}</text>`;
    y += rh + baseGap;
  });

  inner += footerSvg(spec, part.page, part.of);
  return svgFrameV(inner, PAGE_H, FONT);
}

// ---------- صفحات «تحلیل موضوعات» ----------

/** SVG یک صفحهٔ «تحلیل موضوعات» — شبکهٔ ۲×۲ پنل مستقل (بخش ۳ ساختار). خالص.
 *  عنوانِ دسته زیر صحنه می‌نشیند — هرگز روی صحنه (بازبینی چشمی ۱۲ دسامبر). */
export function makeTopicsSvg(spec: InfographicSpec, panels: InfoTopicPanel[], part: { page: number; of: number }): string {
  const sub = `${spec.masthead.dateLine} • ${spec.windowLabel}`;
  let inner = slimMastheadSvg(spec, 'تحلیل موضوعات', sub, part.page, part.of);
  const top = IG_MAST_SLIM_H + 16;
  const noteH = 36;
  const gridH = PAGE_H - IG_FOOTER_H - top - noteH - 20;
  const cellW = (W - PAD * 2 - 16) / 2;
  const rows = Math.ceil(Math.max(1, panels.length) / 2);
  const cellH = Math.min(560, (gridH - 16 * (rows - 1)) / rows);
  const gridInnerH = cellH * rows + 16 * (rows - 1);
  const yOff = top + Math.max(0, (gridH - gridInnerH) / 2);

  panels.forEach((p, i) => {
    const c = catColor(p.cat);
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = W - PAD - cellW - col * (cellW + 16); // راست‌به‌چپ: نخستین پنل راست
    const yTop = yOff + row * (cellH + 16);
    const padIn = 18;
    const cx = x + padIn;
    const cw = cellW - padIn * 2;
    inner += `
  <rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="18" fill="${IG_BRAND.panelDark}" stroke="#ffffff" stroke-opacity="0.10" stroke-width="1.5"/>
  <rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${cellW.toFixed(1)}" height="10" rx="5" fill="${c}"/>
  ${sceneSvg(x + cellW - padIn - 104, yTop + 22, 104, p.cat, c, 0.95)}
  <circle cx="${cx + 30}" cy="${yTop + 62}" r="28" fill="${c}" opacity="0.16"/>
  <text x="${cx + 30}" y="${yTop + 71}" font-size="26" font-weight="700" fill="${c}" text-anchor="middle">${rtl(fa(p.count))}</text>
  <text x="${x + cellW - padIn}" y="${yTop + 132}" font-size="30" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(p.label.slice(0, 20)))}</text>
  <text x="${x + cellW - padIn}" y="${yTop + 164}" font-size="20" fill="${IG_BRAND.textDim}" text-anchor="end">${rtl(esc(`${fa(p.count)} رویداد در این دوره`))}</text>
  <rect x="${cx}" y="${yTop + 182}" width="${cw.toFixed(1)}" height="3" rx="1.5" fill="${c}" opacity="0.45"/>`;
    let fy = yTop + 220;
    p.facts.slice(0, 3).forEach((f) => {
      const fl = wrapFaFull(f, 42).slice(0, 2);
      inner += `
  <circle cx="${cx + cw - 6}" cy="${fy - 8}" r="4" fill="${c}" opacity="0.85"/>`;
      fl.forEach((ln, j) => {
        inner += `
  <text x="${cx + cw - 22}" y="${fy + j * 36}" font-size="24" fill="${IG_BRAND.textLight}" text-anchor="end">${rtl(esc(ln))}</text>`;
      });
      fy += fl.length * 36 + 18;
    });
  });

  // یادداشت صداقت تصویر (بند ۵: تصویرسازی مفهومی ≠ عکس مستند)
  inner += `
  <text x="${W - PAD}" y="${PAGE_H - IG_FOOTER_H - 10}" font-size="19" fill="${IG_BRAND.textFaint}" text-anchor="end">${rtl('صحنه‌های گرافیکی، تصویرسازی مفهومی اختصاصی‌اند — نه عکس مستند خبر')}</text>`;

  inner += footerSvg(spec, part.page, part.of);
  return svgFrameV(inner, PAGE_H, FONT);
}

// ---------- صفحهٔ «داده‌ها و اعداد مهم» ----------

/** SVG صفحهٔ داده‌ها — کاشی‌های درشت + توزیع دسته‌ها + ریتم + منابع برتر (بخش ۴). خالص. */
export function makeDataSvg(spec: InfographicSpec, page: number, of: number): string {
  const sub = `${spec.masthead.dateLine} • ${spec.windowLabel}`;
  let inner = slimMastheadSvg(spec, 'داده‌ها و اعداد مهم', sub, page, of);
  const cw = W - PAD * 2;
  const GAP = 16;
  const blocks: Array<number> = []; // ارتفاع گام‌ها برای وسط‌چینی

  // کاشی‌های درشت (۲×۲)
  const tiles = spec.keyNumbers.slice(0, 4);
  const th = 124;
  const tilesH = Math.ceil(Math.max(1, tiles.length) / 2) * (th + GAP);
  blocks.push(tilesH);
  // نمودار دسته‌ها
  const catRows = spec.catRows.slice(0, 5);
  const chartH = catRows.length > 0 ? 56 + catRows.length * 48 + 18 : 0;
  blocks.push(chartH);
  // ریتم
  const rhythmH = spec.rhythm.length >= 3 ? 214 : 0;
  blocks.push(rhythmH);
  // منابع
  const srcH = spec.sources.length > 0 ? 58 : 0;
  blocks.push(srcH);
  const room = PAGE_H - IG_FOOTER_H - (IG_MAST_SLIM_H + 16) - blocks.reduce((a, b) => a + b, 0) - GAP * (blocks.filter((b) => b > 0).length - 1);
  const gap = Math.max(GAP, Math.min(30, GAP + Math.max(0, room) / Math.max(1, blocks.filter((b) => b > 0).length)));
  let y = IG_MAST_SLIM_H + 16 + Math.max(0, room) * 0.25;

  if (tiles.length > 0) {
    const tw = (cw - 14) / 2;
    tiles.forEach((t, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W - PAD - tw - col * (tw + 14);
      const ty = y + row * (th + gap);
      inner += `
  <rect x="${x.toFixed(1)}" y="${ty}" width="${tw.toFixed(1)}" height="${th}" rx="14" fill="#ffffff" opacity="0.07"/>
  <rect x="${x.toFixed(1)}" y="${ty}" width="${tw.toFixed(1)}" height="${th}" rx="14" fill="none" stroke="${IG_BRAND.gold}" stroke-opacity="0.3" stroke-width="1.5"/>
  <text x="${(x + tw - 24).toFixed(1)}" y="${ty + 54}" font-size="22" fill="${IG_BRAND.textDim}" text-anchor="end">${rtl(esc(t.label))}</text>
  <text x="${(x + tw - 24).toFixed(1)}" y="${ty + 104}" font-size="50" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(t.value))}</text>`;
    });
    y += tilesH + gap;
  }

  // توزیع دسته‌های خبری — میلهٔ افقی (صحنه پای چپِ برچسب، بدون هم‌پوشانی)
  if (catRows.length > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${chartH}" rx="16" fill="#ffffff" opacity="0.06"/>
  <text x="${W - PAD - 18}" y="${y + 40}" font-size="26" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('پررنگ‌ترین دسته‌های خبری')}</text>
  <rect x="${PAD + 18}" y="${y + 52}" width="${cw - 36}" height="3" rx="1.5" fill="#ffffff" opacity="0.2"/>`;
    const labelW = 196;
    const sceneW = 48;
    const barMaxW = cw - 36 - labelW - sceneW - 132;
    const maxCount = Math.max(1, ...catRows.map((r) => r.count));
    catRows.forEach((r, i) => {
      const ry = y + 58 + i * 48;
      const c = catColor(r.cat);
      const bw = Math.max(12, Math.round((r.count / maxCount) * barMaxW));
      const barRight = W - PAD - 18 - labelW - sceneW - 14;
      inner += `
  ${sceneSvg(barRight + 8, ry - 5, sceneW, r.cat, c, 0.95)}
  <text x="${W - PAD - 18}" y="${ry + 26}" font-size="22" font-weight="700" fill="#e8ecff" text-anchor="end">${rtl(esc(r.label.slice(0, 18)))}</text>
  <rect x="${barRight - bw}" y="${ry}" width="${bw}" height="30" rx="9" fill="${c}" opacity="0.92"/>
  <text x="${barRight - bw - 14}" y="${ry + 23}" font-size="22" font-weight="700" fill="${c}" text-anchor="end">${rtl(esc(`${fa(r.count)} (${fa(r.share)}٪)`))}</text>`;
    });
    y += chartH + gap;
  }

  // ریتم بازه — ستونی
  if (rhythmH > 0) {
    inner += rhythmPanelSvg(spec.rhythm, spec.rhythmTitle, y, rhythmH);
    y += rhythmH + gap;
  }

  // منابع برتر
  if (srcH > 0) {
    const srcLine = spec.sources.slice(0, 6).join('، ');
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="58" rx="12" fill="${IG_BRAND.gold}" opacity="0.10"/>
  <rect x="${PAD}" y="${y}" width="${cw}" height="58" rx="12" fill="none" stroke="${IG_BRAND.gold}" stroke-opacity="0.4" stroke-width="1.5"/>
  <text x="${W - PAD - 48}" y="${y + 37}" font-size="23" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(esc(`منابع اصلی: ${srcLine}`.slice(0, 66)))}</text>
  <circle cx="${W - PAD - 24}" cy="${y + 29}" r="7" fill="${IG_BRAND.gold}"/>`;
  }

  inner += footerSvg(spec, page, of);
  return svgFrameV(inner, PAGE_H, FONT);
}

/** پنل ریتم — ستون‌های طلایی؛ راست = نخستین سطل. خالص. */
function rhythmPanelSvg(rhythm: InfoRhythmRow[], title: string, y: number, h: number): string {
  const cw = W - PAD * 2;
  let out = `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${h}" rx="16" fill="#ffffff" opacity="0.06"/>
  <text x="${W - PAD - 18}" y="${y + 40}" font-size="26" font-weight="700" fill="#ffffff" text-anchor="end">${rtl(esc(title))}</text>
  <rect x="${PAD + 18}" y="${y + 52}" width="${cw - 36}" height="3" rx="1.5" fill="#ffffff" opacity="0.2"/>`;
  const n = rhythm.length;
  const areaW = cw - 36;
  const barW = Math.max(18, Math.min(72, Math.floor((areaW - (n - 1) * 12) / Math.max(1, n))));
  const totalW = barW * n + (n - 1) * 12;
  const rightEdge = W - PAD - 18 - (areaW - totalW) / 2 - barW;
  const barsTop = y + 68;
  const barsH = h - 68 - 46;
  const maxC = Math.max(1, ...rhythm.map((r) => r.count));
  rhythm.forEach((r, i) => {
    const bh = Math.max(8, Math.round((r.count / maxC) * (barsH - 28)));
    const bx = rightEdge - i * (barW + 12);
    const by = barsTop + (barsH - 28) - bh;
    out += `
  <rect x="${bx.toFixed(1)}" y="${by}" width="${barW}" height="${bh}" rx="6" fill="${IG_BRAND.gold}" opacity="${r.count > 0 ? 0.92 : 0.35}"/>
  <text x="${(bx + barW / 2).toFixed(1)}" y="${by - 8}" font-size="20" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="middle">${rtl(fa(r.count))}</text>
  <text x="${(bx + barW / 2).toFixed(1)}" y="${barsTop + barsH - 4}" font-size="18" fill="${IG_BRAND.textDim}" text-anchor="middle">${rtl(esc(r.label.slice(0, 10)))}</text>`;
  });
  return out;
}

// ---------- صفحهٔ «چشم‌انداز + منابع» ----------

/** SVG صفحهٔ پایانی — چشم‌انداز نوبت/دورهٔ بعد + منابع + برند (بخش‌های ۵ و ۶). خالص. */
export function makeOutlookSvg(spec: InfographicSpec, page: number, of: number): string {
  const sub = `${spec.masthead.dateLine} • ${spec.masthead.daypart}`;
  let inner = slimMastheadSvg(spec, 'چشم‌انداز دورهٔ بعد', sub, page, of);
  const cw = W - PAD * 2;
  const items = spec.outlook.slice(0, 5);
  const sourcesN = Math.min(6, spec.sources.length);
  const verH = 108;
  const GAP = 20;
  const room0 = PAGE_H - IG_FOOTER_H - (IG_MAST_SLIM_H + 16) - (62 + items.length * 96) - (70 + sourcesN * 48) - verH - GAP * 2;
  // فضا میان بلوک‌ها پخش می‌شود (نه هل‌دادن کل محتوا به پایین) — تعادل عمودی؛ بازبینی چشمی ۱۲ دسامبر
  const itemLH = Math.round(96 + Math.min(24, Math.max(0, room0) / 6));
  const srcLH = Math.round(48 + Math.min(10, Math.max(0, room0) / 8));
  const outlookH = items.length > 0 ? 62 + items.length * itemLH : 0;
  const sourcesH = spec.sources.length > 0 ? 70 + sourcesN * srcLH : 0;
  const room = PAGE_H - IG_FOOTER_H - (IG_MAST_SLIM_H + 16) - outlookH - sourcesH - verH - GAP * 2;
  const gap = Math.max(GAP, GAP + Math.min(44, Math.max(0, room) * 0.2));
  let y = IG_MAST_SLIM_H + 16 + Math.min(40, Math.max(0, room) * 0.25);

  if (items.length > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${outlookH}" rx="18" fill="${IG_BRAND.panelDark}" stroke="${IG_BRAND.gold}" stroke-opacity="0.3" stroke-width="1.5"/>
  <text x="${W - PAD - 20}" y="${y + 46}" font-size="28" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl('موضوعات نیازمند رصد در دورهٔ بعد')}</text>
  <rect x="${PAD + 18}" y="${y + 60}" width="${cw - 36}" height="3" rx="1.5" fill="${IG_BRAND.gold}" opacity="0.5"/>`;
    items.forEach((it, i) => {
      const iy = y + 62 + 46 + i * itemLH;
      const lines = wrapFaFull(it, 52).slice(0, 2);
      inner += `
  <path d="M ${W - PAD - 40} ${iy - 24} L ${W - PAD - 18} ${iy - 13} L ${W - PAD - 40} ${iy - 2} Z" fill="${IG_BRAND.gold}" opacity="0.9"/>
  <text x="${W - PAD - 50}" y="${iy - 7}" font-size="23" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(fa(i + 1))}</text>`;
      lines.forEach((ln, j) => {
        inner += `
  <text x="${W - PAD - 70}" y="${iy + j * 38}" font-size="27" fill="${IG_BRAND.textLight}" text-anchor="end">${rtl(esc(ln))}</text>`;
      });
    });
    y += outlookH + gap;
  }

  // منابع (بخش ۶)
  if (sourcesH > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${sourcesH}" rx="18" fill="#ffffff" opacity="0.07"/>
  <text x="${W - PAD - 20}" y="${y + 46}" font-size="26" font-weight="700" fill="#ffffff" text-anchor="end">${rtl('منابع اصلی این گزارش')}</text>
  <rect x="${PAD + 18}" y="${y + 58}" width="${cw - 36}" height="3" rx="1.5" fill="#ffffff" opacity="0.2"/>`;
    spec.sources.slice(0, 6).forEach((s, i) => {
      const sy = y + 58 + 34 + i * srcLH;
      inner += `
  <circle cx="${W - PAD - 26}" cy="${sy - 8}" r="4.5" fill="${IG_BRAND.gold}" opacity="0.85"/>
  <text x="${W - PAD - 44}" y="${sy}" font-size="25" fill="${IG_BRAND.textLight}" text-anchor="end">${rtl(esc(s.slice(0, 40)))}</text>`;
    });
    y += sourcesH + gap;
  }

  // وضعیت تأیید + بلوک برند — خط دوم کوتاه تا روی نشان برند (چپ) نیفتد (بازبینی چشمی ۱۲ دسامبر)
  const ver = spec.verifiedTotal > 0
    ? `تأیید چندمنبعی: ${fa(spec.verifiedOf)} از ${fa(spec.verifiedTotal)} خبرِ منتخب (${fa(spec.verifiedShare)}٪)`
    : 'گزارش داده‌محور از رویدادهای تأییدشدهٔ دوره';
  inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${verH}" rx="16" fill="none" stroke="${IG_BRAND.gold}" stroke-opacity="0.35" stroke-width="1.5"/>
  <text x="${W - PAD - 20}" y="${y + 44}" font-size="24" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(esc(ver))}</text>
  <text x="${W - PAD - 20}" y="${y + 82}" font-size="20" fill="${IG_BRAND.textDim}" text-anchor="end">${rtl(esc(`فهرست کامل منابع در فرادادهٔ پیام • ${editionLabel(spec.masthead.edition)}`))}</text>
  ${brandMarkSvg(PAD + 50, y + 54, 30)}
  <text x="${PAD + 92}" y="${y + 64}" font-size="26" font-weight="700" fill="#ffffff" text-anchor="start">${rtl(esc(IG_BRAND.name))}</text>`;

  inner += footerSvg(spec, page, of);
  return svgFrameV(inner, PAGE_H, FONT);
}

// ---------- صفحه‌بندی ----------

/** همهٔ صفحات یک گزارش — جلد + تحولات + موضوعات + داده + چشم‌انداز؛ شماره‌گذاری پیوسته. خالص. */
export function paginateSpecSvg(spec: InfographicSpec): string[] {
  const storiesPerPage = 3;
  const storyPages: InfoStory[][] = [];
  for (let i = 0; i < spec.stories.length; i += storiesPerPage) storyPages.push(spec.stories.slice(i, i + storiesPerPage));
  const topicPages: InfoTopicPanel[][] = [];
  for (let i = 0; i < spec.topics.length; i += 4) topicPages.push(spec.topics.slice(i, i + 4));
  const total = 1 + storyPages.length + topicPages.length + 1 + 1;
  const out: string[] = [makeCoverSvg(spec, 1, total)];
  let pageNo = 2;
  for (const pg of storyPages) {
    out.push(makeStoriesSvg(spec, pg, { no: pageNo - 1, page: pageNo, of: total }));
    pageNo++;
  }
  for (const tp of topicPages) {
    out.push(makeTopicsSvg(spec, tp, { page: pageNo, of: total }));
    pageNo++;
  }
  out.push(makeDataSvg(spec, pageNo, total));
  pageNo++;
  out.push(makeOutlookSvg(spec, pageNo, total));
  return out;
}
