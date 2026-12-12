/**
 * 🖋 قالب‌های صفحهٔ اینفوگرافیک — بازطراحی ۱۳ دسامبر ۲۰۲۶ «به سبک این عکس»:
 * پوستر تحریریه‌ای تصویرسازی‌شده — سربرگ سرمه‌ای با قطب‌نما و نوار تاریخ طلایی،
 * نوار «در جریان»، بنر تحلیل آبی، پنل‌های کرم با نوار رنگ دسته و تصویرسازی اختصاصی،
 * نوار «چشمانداز» و پانوشت آسمان‌خط شهر.
 *
 * ساختار شش‌بخشی حفظ شده (بند ۴ پرامپت استاد): سربرگ • نکات کلیدی • تحولات •
 * تحلیل موضوعات • داده‌ها • چشم‌انداز + منابع. همهٔ توابع خالص‌اند: InfographicSpec →
 * رشتهٔ SVG. راست‌چینی با غلاف RTL و text-anchor=end؛ فونت وزیرمتن (Black تیتر،
 * Bold برچسب) — متن با موتور تایپوگرافی واقعی، نه مدل تصویرساز (بند ۶).
 *
 * تصویرسازی‌ها از bot/assets/ig-art (art.ts) — «تصویرسازی مفهومی»، نه عکس مستند.
 */
import { faDigits } from '../daily';
import { wrapFaFull, stripCardEmoji } from '../news-card';
import { CAT_LABELS, type CatKey } from '../categories';
import {
  IG_W, IG_PAGE_H, IG_PAD, IG_MAST_H, IG_MAST_SLIM_H, IG_FOOTER_H,
  IG_STRIP_H, IG_ANALYSIS_H, IG_OUTLOOK_H, IG_BRAND, catColor, catDeep,
  sceneSvg, svgFrameV, brandMarkSvg, compassRoseSvg, cardShadow, ribbonSvg,
  pillSvg, skylineSvg,
} from './design';
import { artImageSvg } from './art';
import { editionLabel, type InfographicSpec, type InfoStory, type InfoTopicPanel, type InfoRhythmRow } from './spec';

const W = IG_W;
const PAGE_H = IG_PAGE_H;
const PAD = IG_PAD;
const FONT = "Vazirmatn, 'B Nazanin', sans-serif";

function esc(s: string): string {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function rtl(s: string): string {
  return `\u202B${s}\u202C`;
}
function fa(n: number | string): string {
  return faDigits(String(n));
}
/** برش مرز واژه — نه میان‌واژه. خالص. */
function clip(text: string, max: number): string {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).trim() + '…';
}
/** خط متن — تکرارشونده‌ترین الگوی صفحه. خالص. */
function t(x: number, y: number, size: number, weight: number, fill: string, content: string, anchor = 'end'): string {
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${rtl(esc(content))}</text>`;
}

/** متر اهمیت پنج‌بندی — پرشده = پنجکِ امتیاز. خالص. */
function meterFilled(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil(Math.max(0, Math.min(100, score)) / 20)));
}

/** خطوط تیتر — تا maxLines خط × chars نویسه. خالص. */
function headlineLines(text: string, maxLines = 3, chars = 40): string[] {
  return wrapFaFull(text || '', chars).slice(0, maxLines);
}

/** تصویر دسته با پشتوانهٔ صحنهٔ برداری در نبود فایل. خالص. */
function artOrScene(x: number, y: number, w: number, h: number, cat: CatKey, rx = 12): string {
  const img = artImageSvg(x, y, w, h, cat, rx);
  if (img) return img;
  const c = catColor(cat);
  const d = catDeep(cat);
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="${d}" opacity="0.55"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" fill="none" stroke="${c}" stroke-opacity="0.4" stroke-width="1.5"/>
  ${sceneSvg(x + w / 2 - 36, y + h / 2 - 25, 72, cat, c, 0.9)}`;
}

// ---------- پانوشت مشترک ----------

/** پانوشت — آسمان‌خط شهر + برند + شناسه + صفحه. خالص. */
function footerSvg(spec: InfographicSpec, page: number, of: number): string {
  const baseY = PAGE_H - IG_FOOTER_H;
  const id = `شناسه: ${spec.masthead.reportId}`;
  const pg = of > 1 ? `صفحهٔ ${fa(page)} از ${fa(of)}` : '';
  return `
  <line x1="${PAD}" y1="${baseY}" x2="${W - PAD}" y2="${baseY}" stroke="${IG_BRAND.gold}" stroke-opacity="0.35" stroke-width="1.5"/>
  ${skylineSvg(baseY)}
  <text x="${W - PAD}" y="${PAGE_H - 16}" font-size="21" font-weight="800" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(esc(`${IG_BRAND.name} • ${spec.masthead.daypart}`))}</text>
  <text x="${PAD}" y="${PAGE_H - 16}" font-size="17" fill="${IG_BRAND.textDim}" text-anchor="start">${rtl(esc(pg ? `${id} • ${pg}` : id))}</text>`;
}

// ---------- سربرگ‌ها ----------

/** سربرگ جلد — قطب‌نما + برند + تیتر درشت + نوار تاریخ طلایی + نسخه/بازه/فهرست. خالص. */
function coverMastheadSvg(spec: InfographicSpec): string {
  const m = spec.masthead;
  const dash = (m.headline || '').split(' — ');
  const headLines = dash.length > 1
    ? [clip(dash[0] || '', 32), clip(dash.slice(1).join(' — '), 20)]
    : wrapFaFull(m.headline, 30).slice(0, 2);
  const markR = 44;
  const textX = W - PAD - markR * 2 - 26;
  const [shRaw, milRaw] = (m.dateLine || '').split('•').map((x) => x.trim());
  const shamsi = (shRaw || '').replace(/^((?:شنبه|یکشنبه|دوشنبه|سه‌شنبه|چهارشنبه|پنجشنبه|جمعه)\s*)/, '').replace(/\s[\u06F0-\u06F9]{4}$/, '').trim();
  const ribbonDate = [shamsi, milRaw].filter(Boolean).join(' • ');
  const toc = `در این شماره: ${fa(spec.stories.length)} خبر برتر • ${fa(spec.topics.length)} موضوع • داده‌ها و چشم‌انداز`;
  return `
  <rect width="${W}" height="${IG_MAST_H}" fill="url(#mast)"/>
  <circle cx="${W - 150}" cy="${IG_MAST_H / 2}" r="120" fill="#ffffff" opacity="0.05"/>
  <circle cx="${W - 76}" cy="100" r="46" fill="#0d1740" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.5"/>
  ${compassRoseSvg(W - 76, 100, 34, '#ffffff')}
  <text x="${textX}" y="40" font-size="22" font-weight="800" fill="${IG_BRAND.gold}" text-anchor="end">${rtl(esc(`${IG_BRAND.name} • رصد لحظه‌ای خبر`))}</text>
  ${headLines.map((ln, i) => `<text x="${textX}" y="${(headLines.length > 1 ? 104 + i * 52 : 138)}" font-size="44" font-weight="900" fill="#ffffff" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}
  <rect x="${PAD}" y="28" width="216" height="60" rx="12" fill="${IG_BRAND.gold}"/>
  <text x="${PAD + 108}" y="56" font-size="25" font-weight="900" fill="${IG_BRAND.ink}" text-anchor="middle">${rtl(esc(clip(m.daypart, 14)))}</text>
  <text x="${PAD + 108}" y="78" font-size="16" font-weight="600" fill="${IG_BRAND.ink}" text-anchor="middle" opacity="0.85">${rtl(esc(clip(ribbonDate, 26)))}</text>
  <text x="${PAD}" y="116" font-size="19" font-weight="700" fill="${IG_BRAND.gold}" text-anchor="start">${rtl(esc(editionLabel(m.edition)))}</text>
  <text x="${PAD}" y="136" font-size="15" fill="${IG_BRAND.textFaint}" text-anchor="start">${rtl(esc(`شناسهٔ گزارش: ${m.reportId}`))}</text>
  <text x="${PAD}" y="210" font-size="17" fill="${IG_BRAND.textDim}" text-anchor="start">${rtl(esc(clip(`بازهٔ پوشش: ${spec.windowLabel}`, 62)))}</text>
  <text x="${W - PAD}" y="240" font-size="17" fill="${IG_BRAND.textDim}" text-anchor="end">${rtl(esc(toc))}</text>
  <line x1="${PAD}" y1="${IG_MAST_H - 1}" x2="${W - PAD}" y2="${IG_MAST_H - 1}" stroke="${IG_BRAND.gold}" stroke-opacity="0.55" stroke-width="2"/>`;
}

/** سربرگ نازک صفحات داخلی — قطب‌نما + عنوان بخش + صفحه. خالص. */
function slimMastheadSvg(spec: InfographicSpec, title: string, subtitle: string, page: number, of: number): string {
  const h = IG_MAST_SLIM_H;
  return `
  <rect width="${W}" height="${h}" fill="url(#mast)"/>
  <circle cx="${W - 108}" cy="${h / 2}" r="52" fill="#ffffff" opacity="0.06"/>
  ${compassRoseSvg(W - PAD - 38, h / 2, 26, '#ffffff')}
  <text x="${W - PAD - 84}" y="54" font-size="33" font-weight="900" fill="#ffffff" text-anchor="end">${rtl(esc(title))}</text>
  <text x="${W - PAD - 84}" y="90" font-size="17" fill="#d8dcf5" text-anchor="end">${rtl(esc(clip(subtitle, 78)))}</text>
  ${pillSvg(PAD, 22, 176, 38, IG_BRAND.gold, `صفحهٔ ${fa(page)} از ${fa(of)}`, IG_BRAND.ink, 19)}`;
}

// ---------- نوار «در جریان» + بنر تحلیل ----------

/** نوار کرم «در جریان — نکات کلیدی این شماره» با آیکون کتاب. خالص. */
function stripSvg(spec: InfographicSpec, y: number): string {
  const x = PAD;
  const w = W - PAD * 2;
  const h = IG_STRIP_H;
  const joined = (spec.keyPoints || []).map((p) => clip(p, 72)).join(' • ');
  const lines = wrapFaFull(joined || 'در این نوبت خبری برای نمایش در این نوار ثبت نشد.', 92).slice(0, 2);
  const book = `<path d="M ${W - PAD - 62} ${y + 28} Q ${W - PAD - 48} ${y + 22} ${W - PAD - 34} ${y + 28} L ${W - PAD - 34} ${y + 52} Q ${W - PAD - 48} ${y + 46} ${W - PAD - 62} ${y + 52} Z" fill="${IG_BRAND.ink}" opacity="0.9"/>
  <path d="M ${W - PAD - 62} ${y + 28} Q ${W - PAD - 76} ${y + 22} ${W - PAD - 90} ${y + 28} L ${W - PAD - 90} ${y + 52} Q ${W - PAD - 76} ${y + 46} ${W - PAD - 62} ${y + 52} Z" fill="${IG_BRAND.ink}" opacity="0.75"/>`;
  return `
  ${cardShadow(x, y, w, h, 14)}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${IG_BRAND.paper}"/>
  <rect x="${x}" y="${y}" width="6" height="${h}" rx="3" fill="${IG_BRAND.goldDeep}"/>
  ${book}
  <text x="${W - PAD - 104}" y="${y + 30}" font-size="22" font-weight="800" fill="${IG_BRAND.ink}" text-anchor="end">${rtl('در جریان — نکات کلیدی این شماره')}</text>
  ${lines.map((ln, i) => `<text x="${W - PAD - 20}" y="${y + 58 + i * 24}" font-size="20" font-weight="500" fill="${IG_BRAND.textDark}" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
}

/** بنر «موضوع تحلیل» — گرادیان آبی + تیتر طلایی + قرص تحلیل + قطب‌نما. خالص. */
function analysisBandSvg(spec: InfographicSpec, y: number): string {
  const x = PAD;
  const w = W - PAD * 2;
  const h = IG_ANALYSIS_H;
  const raw = spec.analysisTitle || spec.keyPoints[0] || 'نگاه یک‌نگاهی به مهم‌ترین تحولات این نوبت';
  const tl = wrapFaFull(raw, 40).slice(0, 3);
  const size = tl.length > 2 ? 27 : 31;
  const lh = tl.length > 2 ? 34 : 40;
  const y0 = tl.length > 2 ? y + 66 : y + 78;
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="url(#band)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="url(#stripes)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.5"/>
  <circle cx="${W - PAD - 44}" cy="${y + h / 2}" r="42" fill="#ffffff" opacity="0.08"/>
  <circle cx="${W - PAD - 44}" cy="${y + h / 2}" r="42" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="1.5"/>
  ${compassRoseSvg(W - PAD - 44, y + h / 2, 28, '#ffffff')}
  ${pillSvg(PAD + 20, y + 26, 122, 48, IG_BRAND.gold, 'تحلیل', IG_BRAND.ink, 24)}
  <text x="${W - PAD - 122}" y="${y + 36}" font-size="19" font-weight="700" fill="${IG_BRAND.textDim}" text-anchor="end">${rtl('موضوع تحلیل')}</text>
  ${tl.map((ln, i) => `<text x="${W - PAD - 122}" y="${y0 + i * lh}" font-size="${size}" font-weight="900" fill="#ffd84d" text-anchor="end">${rtl(esc(ln))}</text>`).join('\n  ')}`;
}

// ---------- پنل‌های جلد ----------

interface CoverPanel { cat: CatKey; label: string; facts: string[]; count: number }

/** چهار پنل جلد — موضوعات برتر؛ کمبود با خبرهای دسته‌های دیگر. خالص. */
function coverPanelsOf(spec: InfographicSpec): CoverPanel[] {
  const out: CoverPanel[] = spec.topics.slice(0, 4).map((p) => ({
    cat: p.cat,
    label: p.label,
    facts: p.facts.slice(0, 2).map((f) => clip(f, 92)),
    count: p.count,
  }));
  if (out.length < 4) {
    for (const s of spec.stories) {
      if (out.length >= 4) break;
      if (out.some((p) => p.cat === s.cat)) continue;
      out.push({
        cat: s.cat,
        label: stripCardEmoji(CAT_LABELS[s.cat] || 'سایر').trim(),
        facts: [clip(s.headline.join(' '), 120)],
        count: 1,
      });
    }
  }
  return out;
}

/** یک پنل جلد — نوار دسته + تصویرسازی + دو واقعیت + شمار رویداد. خالص. */
function coverPanelSvg(p: CoverPanel, x: number, y: number, w: number, h: number, wide = false): string {
  const c = catColor(p.cat);
  const d = catDeep(p.cat);
  const imgSide = wide ? 220 : Math.min(190, Math.max(140, h - 88));
  const imgX = x + 14;
  const imgY = y + 50;
  const textW = w - 16 - imgSide - 12 - 16;
  const chars = Math.max(18, Math.floor(textW / (wide ? 12.2 : 10.6)));
  const facts = p.facts.slice(0, 3);
  let fy = y + 70;
  let body = '';
  for (const f of facts) {
    const all = wrapFaFull(f, chars);
    const lines = all.slice(0, 2);
    if (all.length > 2) lines[lines.length - 1] = `${lines[lines.length - 1]}…`;
    for (const ln of lines) {
      body += t(x + w - 16, fy, wide ? 23 : 20, 600, IG_BRAND.textDark, ln);
      fy += wide ? 31 : 25;
    }
    fy += 4;
  }
  return `
  ${cardShadow(x, y, w, h)}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${IG_BRAND.paper}"/>
  ${ribbonSvg(x, y, w, 42, d, clip(p.label, wide ? 26 : 20), sceneSvg(x + 16, y + 5, 44, p.cat, '#ffffff', 0.92))}
  ${artOrScene(imgX, imgY, imgSide, imgSide, p.cat, 12)}
  <text x="${x + w - 16}" y="${y + h - 18}" font-size="17" font-weight="600" fill="${IG_BRAND.textMuted}" text-anchor="end">${rtl(esc(`${fa(p.count)} رویداد در این دوره`))}</text>
  ${body}`;
}

// ---------- جلد ----------

/** SVG جلد — سربرگ + در جریان + تحلیل + چهار پنل تصویرسازی‌شده + چشم‌انداز. خالص. */
export function makeCoverSvg(spec: InfographicSpec, page: number, of: number): string {
  let inner = coverMastheadSvg(spec);
  const stripY = IG_MAST_H + 12;
  inner += stripSvg(spec, stripY);
  const bandY = stripY + IG_STRIP_H + 14;
  inner += analysisBandSvg(spec, bandY);
  const gridY = bandY + IG_ANALYSIS_H + 16;
  const hasOutlook = (spec.outlook || []).length > 0;
  const gridBottom = hasOutlook ? PAGE_H - IG_FOOTER_H - IG_OUTLOOK_H - 14 : PAGE_H - IG_FOOTER_H - 14;
  const gridH = Math.max(120, gridBottom - gridY);
  const panels = coverPanelsOf(spec);
  const GAP = 16;
  const colW = (W - PAD * 2 - GAP) / 2;
  if (panels.length === 1) {
    const h = Math.min(320, gridH);
    const y = gridY + Math.max(0, (gridH - h) / 2);
    inner += coverPanelSvg(panels[0]!, PAD, y, W - PAD * 2, h, true);
  } else if (panels.length >= 2) {
    const rows = Math.ceil(panels.length / 2);
    const cellH = rows > 1 ? (gridH - GAP * (rows - 1)) / rows : Math.min(360, gridH);
    const used = cellH * rows + GAP * (rows - 1);
    const yOff = gridY + Math.max(0, (gridH - used) / 2);
    panels.forEach((p, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W - PAD - colW - col * (colW + GAP);
      inner += coverPanelSvg(p, x, yOff + row * (cellH + GAP), colW, cellH);
    });
  }
  if (hasOutlook) {
    inner += coverOutlookSvg(spec, PAGE_H - IG_FOOTER_H - IG_OUTLOOK_H, IG_OUTLOOK_H);
  }
  inner += footerSvg(spec, page, of);
  return svgFrameV(inner, PAGE_H, FONT);
}

/** نوار «چشم‌انداز دورهٔ بعد» جلد — سه کارت با تصویرسازی کوچک. خالص. */
function coverOutlookSvg(spec: InfographicSpec, y: number, h: number): string {
  const x = PAD;
  const w = W - PAD * 2;
  const items = spec.outlook.slice(0, 3);
  const cardW = (w - 24 - 2 * 12) / 3;
  let cards = '';
  items.forEach((it, i) => {
    const cat = catOfText(it);
    const cx = W - PAD - 12 - i * (cardW + 12) - cardW;
    const cy = y + 62;
    const lines = wrapFaFull(clip(it, 76), Math.max(16, Math.floor((cardW - 90) / 9.6))).slice(0, 3);
    cards += `
  <rect x="${cx.toFixed(1)}" y="${cy}" width="${cardW.toFixed(1)}" height="100" rx="12" fill="${IG_BRAND.paper}"/>
  ${artOrScene(cx + cardW - 74, cy + 12, 62, 62, cat, 10)}
  ${lines.map((ln, j) => t(cx + cardW - 86, cy + 26 + j * 24, 17, 600, IG_BRAND.textDark, ln)).join('')}`;
  });
  return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="url(#indigo)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="url(#stripes)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.5"/>
  <text x="${W - PAD - 18}" y="${y + 34}" font-size="26" font-weight="900" fill="${IG_BRAND.gold}" text-anchor="end">${rtl('چشم‌انداز دورهٔ بعد')}</text>
  <text x="${W - PAD - 18}" y="${y + 58}" font-size="16" fill="#d8dcf5" text-anchor="end">${rtl('سه نکتهٔ رصد برای دورهٔ آینده')}</text>
  ${cards}`;
}

/** دستهٔ تقریبی یک متن چشم‌انداز — برای تصویرسازی کارت. خالص. */
function catOfText(text: string): CatKey {
  const s = text || '';
  const table: Array<[RegExp, CatKey]> = [
    [/جنگ|حمله|موشک|پهپاد|نظامی|دفاعی|اخبار نظامی|هرمز|ناو/, 'war'],
    [/مجلس|دولت|رییس|رئیس|وزیر|دیپلماسی|مذاکره|سیاسی|انتخابات/, 'politics'],
    [/دلار|ارز|بورس|اقتصاد|بانک|قیمت|تورم|بازار|درآمد/, 'economy'],
    [/هوش مصنوعی|فناوری|اینترنت|فضا|ماهواره|نوآوری|دیجیتال/, 'tech'],
    [/سلامت|بیماری|درمان|ویروس|بیمارستان|پزشک|سلامت/, 'health'],
    [/ورزش|فوتبال|تیم ملی|المپیک|استادیوم/, 'sports'],
    [/فرهنگ|کتاب|سینما|هنر|موسیقی|ادبیات/, 'culture'],
    [/زلزله|سیل|آتش|حوادث|تصادف|قطع/, 'incidents'],
    [/شهروند|مسکن|ترافیک|آموزش|جامعه|خانواده/, 'society'],
    [/آمریکا|اروپا|چین|روسیه|اسرائیل|بین‌الملل|جهانی/, 'world'],
  ];
  for (const [re, cat] of table) if (re.test(s)) return cat;
  return 'other';
}

// ---------- صفحات «مهم‌ترین تحولات» ----------

/** ارتفاع ردیف خبر — سه ردیف در صفحه؛ ردیفِ سه‌خطی بلندتر. خالص. */
export function storyRowHeight(st: InfoStory): number {
  const lines = Math.max(1, Math.min(3, (st.headline && st.headline.length) || 1));
  return 342 + lines * 8;
}

/** SVG یک صفحهٔ «مهم‌ترین تحولات» — سه پنل تصویرسازی‌شده با نوار دسته و متر. خالص. */
export function makeStoriesSvg(spec: InfographicSpec, page: InfoStory[], part: { no: number; page: number; of: number }): string {
  const sub = `${spec.masthead.dateLine} • ${spec.windowLabel}`;
  let inner = slimMastheadSvg(spec, 'مهم‌ترین تحولات', sub, part.page, part.of);
  const top = IG_MAST_SLIM_H + 14;
  const bottom = PAGE_H - IG_FOOTER_H - 14;
  const GAP = 14;
  const rows = page.length || 1;
  const rowH = Math.min(382, (bottom - top - GAP * (rows - 1)) / rows);
  const used = rowH * rows + GAP * (rows - 1);
  let y = top + Math.max(0, (bottom - top - used) / 2);
  for (const st of page) {
    const c = catColor(st.cat);
    const d = catDeep(st.cat);
    const x = PAD;
    const w = W - PAD * 2;
    const imgSide = Math.min(240, rowH - 120);
    const textX = x + w - 20;
    const textW = w - 16 - imgSide - 20 - 20;
    const chars = Math.max(24, Math.floor(textW / 13.6));
    const lines = (st.headline && st.headline.length > 0 ? st.headline : headlineLines((st.headline || ['']).join(' '))).slice(0, 3);
    const lh = 38;
    let ly = y + 74;
    let body = '';
    for (const ln of lines) {
      body += t(textX, ly, 28, 900, IG_BRAND.textDark, clip(ln, chars));
      ly += lh;
    }
    // لایهٔ متنی — متن خود خبر (نه تیتر تکراری)؛ صفحه را به سبک مرجع پُر و تحریریه‌ای می‌کند
    const maxBody = lines.length >= 3 ? 2 : 3;
    const allBody = st.body ? wrapFaFull(st.body, Math.max(30, Math.floor(textW / 9.6))) : [];
    const bodyLines = allBody.slice(0, maxBody);
    if (allBody.length > maxBody && bodyLines.length > 0) bodyLines[bodyLines.length - 1] = `${bodyLines[bodyLines.length - 1]}…`;
    let by = ly + 6;
    for (const ln of bodyLines) {
      body += t(textX, by, 19, 400, '#3a4260', ln);
      by += 26;
    }
    const srcN = st.sourcesN > 1 ? `${fa(st.sourcesN)} منبع` : 'تک‌منبعی';
    const tick = st.verified ? ' • تیک‌دار' : '';
    const dayPart = st.dayLabel ? `${st.dayLabel} • ` : '';
    const metaY1 = y + rowH - 82;
    const metaY2 = y + rowH - 56;
    const meterX = x + 16 + imgSide + 20;
    const srcList = (st.sources || []).filter((s) => s && s.trim()).slice(0, 3);
    const srcLine = srcList.length > 1 ? clip(`به‌روایت: ${srcList.join('، ')}`, chars + 10) : '';
    inner += `
  ${cardShadow(x, y, w, rowH)}
  <rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="18" fill="${IG_BRAND.paper}"/>
  ${ribbonSvg(x, y, w, 46, d, clip(stripCardEmoji(CAT_LABELS[st.cat] || 'سایر').trim(), 18), sceneSvg(x + 18, y + 6, 44, st.cat, '#ffffff', 0.92), { labelInset: 54 })}
  <circle cx="${x + w - 34}" cy="${y + 23}" r="16" fill="#ffffff" opacity="0.94"/>
  <text x="${x + w - 34}" y="${y + 30}" font-size="21" font-weight="900" fill="${c}" text-anchor="middle">${rtl(fa(st.rank))}</text>
  <text x="${x + 62}" y="${y + 30}" font-size="17" font-weight="600" fill="#ffffff" fill-opacity="0.9" text-anchor="start">${rtl(esc(`خبر ${fa(st.rank)} از ${fa(spec.stories.length)}`))}</text>
  ${artOrScene(x + 16, y + 58, imgSide, imgSide, st.cat, 12)}
  ${body}
  ${srcLine ? t(textX, y + rowH - 108, 19, 500, IG_BRAND.textMuted, srcLine) : ''}
  ${t(textX, metaY1, 20, 600, IG_BRAND.textMuted, clip(`${st.source} • ${st.hhmm || '—'}`, chars + 10))}
  ${t(textX, metaY2, 18, 500, IG_BRAND.textMuted, clip(`${dayPart}${srcN}${tick}`, chars + 10))}
  ${meterSvg(meterX, metaY2 - 4, st.score, c)}`;
    y += rowH + GAP;
  }
  inner += footerSvg(spec, part.page, part.of);
  return svgFrameV(inner, PAGE_H, FONT);
}

/** متر اهمیت پنج‌بندی + عدد امتیاز. خالص. */
function meterSvg(x: number, y: number, score: number, color: string): string {
  const filled = meterFilled(score);
  let bars = '';
  for (let k = 0; k < 5; k++) {
    bars += `<rect x="${x + k * 30}" y="${y}" width="24" height="10" rx="5" fill="${k < filled ? color : '#ded3b8'}"/>`;
  }
  return `${bars}
  <text x="${x + 5 * 30 + 8}" y="${y + 9}" font-size="17" font-weight="700" fill="${IG_BRAND.textMuted}" text-anchor="start">${rtl(esc(`امتیاز ${fa(score)}`))}</text>`;
}

// ---------- صفحات «تحلیل موضوعات» ----------

/** SVG یک صفحهٔ «تحلیل موضوعات» — شبکهٔ ۲×۲ پنل با تصویرسازی بزرگ و سه واقعیت. خالص. */
export function makeTopicsSvg(spec: InfographicSpec, panels: InfoTopicPanel[], part: { page: number; of: number }): string {
  const sub = `${spec.masthead.dateLine} • ${spec.windowLabel}`;
  let inner = slimMastheadSvg(spec, 'تحلیل موضوعات', sub, part.page, part.of);
  const top = IG_MAST_SLIM_H + 14;
  const noteH = 26;
  const bottom = PAGE_H - IG_FOOTER_H - noteH - 8;
  const GAP = 16;
  const rows = Math.ceil(Math.max(1, panels.length) / 2);
  const cellW = (W - PAD * 2 - GAP) / 2;
  const cellH = Math.min(540, (bottom - top - GAP * (rows - 1)) / rows);
  const used = cellH * rows + GAP * (rows - 1);
  const yOff = top + Math.max(0, (bottom - top - used) / 2);
  panels.forEach((p, i) => {
    const c = catColor(p.cat);
    const d = catDeep(p.cat);
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = W - PAD - cellW - col * (cellW + GAP);
    const y = yOff + row * (cellH + GAP);
    const innerX = x + 16;
    const innerW = cellW - 32;
    const imgH = Math.min(230, cellH - 250);
    const chars = Math.floor(innerW / 10.8);
    let fy = y + 62 + imgH + 26;
    let facts = '';
    for (const f of p.facts.slice(0, 3)) {
      const all = wrapFaFull(clip(f, 96), chars);
      const lines = all.slice(0, 2);
      if (all.length > 2) lines[lines.length - 1] = `${lines[lines.length - 1]}…`;
      facts += `<circle cx="${x + cellW - 20}" cy="${fy - 7}" r="4" fill="${c}"/>`;
      for (const ln of lines) {
        facts += t(x + cellW - 34, fy, 21, 600, IG_BRAND.textDark, ln);
        fy += 27;
      }
      fy += 8;
    }
    inner += `
  ${cardShadow(x, y, cellW, cellH)}
  <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="18" fill="${IG_BRAND.paper}"/>
  ${ribbonSvg(x, y, cellW, 48, d, clip(p.label, 24), sceneSvg(x + 18, y + 6, 44, p.cat, '#ffffff', 0.92), { labelInset: 54 })}
  <circle cx="${x + cellW - 36}" cy="${y + 24}" r="17" fill="#ffffff" opacity="0.92"/>
  <text x="${x + cellW - 36}" y="${y + 32}" font-size="21" font-weight="900" fill="${c}" text-anchor="middle">${rtl(fa(p.count))}</text>
  ${artOrScene(innerX, y + 60, innerW, imgH, p.cat, 14)}
  ${t(x + cellW - 20, y + 60 + imgH + 24, 18, 600, IG_BRAND.textMuted, `${fa(p.count)} رویداد در این دوره`)}
  ${facts}`;
  });
  inner += `
  <text x="${W - PAD}" y="${PAGE_H - IG_FOOTER_H - 8}" font-size="16" fill="${IG_BRAND.textFaint}" text-anchor="end">${rtl('صحنه‌های این صفحه، تصویرسازی مفهومی اختصاصی‌اند — نه عکس مستند خبر')}</text>`;
  inner += footerSvg(spec, part.page, part.of);
  return svgFrameV(inner, PAGE_H, FONT);
}

// ---------- صفحهٔ «داده‌ها و اعداد مهم» ----------

/** SVG صفحهٔ داده‌ها — کاشی‌های درشت + توزیع دسته‌ها + ریتم + منابع برتر. خالص. */
export function makeDataSvg(spec: InfographicSpec, page: number, of: number): string {
  const sub = `${spec.masthead.dateLine} • ${spec.windowLabel}`;
  let inner = slimMastheadSvg(spec, 'داده‌ها و اعداد مهم', sub, page, of);
  const cw = W - PAD * 2;
  const top = IG_MAST_SLIM_H + 14;
  const bottom = PAGE_H - IG_FOOTER_H - 14;
  const GAP = 14;
  const tiles = spec.keyNumbers.slice(0, 4);
  const tileH = 118;
  const tilesH = Math.ceil(Math.max(1, tiles.length) / 2) * (tileH + GAP);
  const catRows = spec.catRows.slice(0, 5);
  const chartH = catRows.length > 0 ? 60 + catRows.length * 46 + 12 : 0;
  const rhythmH = spec.rhythm.length >= 3 ? 210 : 0;
  const srcH = spec.sources.length > 0 ? 66 : 0;
  const noteH = 64;
  const contentH = tilesH + chartH + rhythmH + srcH + noteH + GAP * 4;
  const extra = Math.max(0, bottom - top - contentH);
  const gap = GAP + Math.min(24, extra / 8);
  const totalH = tilesH + chartH + rhythmH + srcH + noteH + gap * 4;
  let y = top + Math.max(0, bottom - top - totalH) / 2;

  if (tiles.length > 0) {
    const tw = (cw - GAP) / 2;
    tiles.forEach((tl, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W - PAD - tw - col * (tw + GAP);
      const ty = y + row * (tileH + gap);
      inner += `
  <rect x="${x.toFixed(1)}" y="${ty.toFixed(1)}" width="${tw.toFixed(1)}" height="${tileH}" rx="16" fill="${IG_BRAND.paper}"/>
  <rect x="${x.toFixed(1)}" y="${ty.toFixed(1)}" width="6" height="${tileH}" rx="3" fill="${IG_BRAND.goldDeep}"/>
  ${t(x + tw - 20, ty + 38, 19, 600, IG_BRAND.textMuted, tl.label)}
  ${t(x + tw - 20, ty + 96, 46, 900, IG_BRAND.ink, tl.value)}`;
    });
    y += tilesH + gap;
  }

  if (catRows.length > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${chartH}" rx="16" fill="${IG_BRAND.paper}"/>
  ${t(W - PAD - 18, y + 40, 26, 900, IG_BRAND.ink, 'پررنگ‌ترین دسته‌های خبری')}
  <line x1="${PAD + 18}" y1="${y + 52}" x2="${W - PAD - 18}" y2="${y + 52}" stroke="${IG_BRAND.paperLine}" stroke-width="2"/>`;
    const labelW = 190;
    const sceneW = 42;
    const maxCount = Math.max(1, ...catRows.map((r) => r.count));
    const barRight = W - PAD - 18 - labelW - sceneW - 12;
    const barMaxW = barRight - (PAD + 16) - 128;
    catRows.forEach((r, i) => {
      const ry = y + 62 + i * 46;
      const c = catColor(r.cat);
      const bw = Math.max(12, Math.round((r.count / maxCount) * barMaxW));
      inner += `
  ${sceneSvg(W - PAD - 18 - labelW - sceneW + 2, ry + 2, sceneW, r.cat, c, 0.95)}
  ${t(W - PAD - 18, ry + 28, 21, 700, IG_BRAND.textDark, clip(r.label, 19))}
  <rect x="${barRight - barMaxW}" y="${ry}" width="${barMaxW}" height="30" rx="9" fill="${IG_BRAND.paperAlt}"/>
  <rect x="${barRight - bw}" y="${ry}" width="${bw}" height="30" rx="9" fill="${c}"/>
  ${t(barRight - bw - 12, ry + 23, 19, 800, IG_BRAND.ink, `${fa(r.count)} (${fa(r.share)}٪)`)}`;
    });
    y += chartH + gap;
  }

  if (rhythmH > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${rhythmH}" rx="16" fill="${IG_BRAND.paper}"/>
  ${t(W - PAD - 18, y + 38, 25, 900, IG_BRAND.ink, spec.rhythmTitle)}
  <line x1="${PAD + 18}" y1="${y + 50}" x2="${W - PAD - 18}" y2="${y + 50}" stroke="${IG_BRAND.paperLine}" stroke-width="2"/>`;
    const n = spec.rhythm.length;
    const areaW = cw - 36;
    const barW = Math.max(18, Math.min(66, Math.floor((areaW - (n - 1) * 10) / Math.max(1, n))));
    const totalW = barW * n + (n - 1) * 10;
    const rightEdge = W - PAD - 18 - (areaW - totalW) / 2 - barW;
    const barsTop = y + 66;
    const barsH = rhythmH - 66 - 40;
    const maxC = Math.max(1, ...spec.rhythm.map((r) => r.count));
    spec.rhythm.forEach((r, i) => {
      const bh = Math.max(8, Math.round((r.count / maxC) * (barsH - 26)));
      const bx = rightEdge - i * (barW + 10);
      const by = barsTop + (barsH - 26) - bh;
      inner += `
  <rect x="${bx.toFixed(1)}" y="${by}" width="${barW}" height="${bh}" rx="6" fill="${IG_BRAND.gold}" opacity="${r.count > 0 ? 0.95 : 0.4}"/>
  ${t(bx + barW / 2, by - 7, 18, 800, IG_BRAND.textDark, fa(r.count), 'middle')}
  ${t(bx + barW / 2, barsTop + barsH - 6, 16, 500, IG_BRAND.textMuted, clip(r.label, 10), 'middle')}`;
    });
    y += rhythmH + gap;
  }

  if (srcH > 0) {
    const srcLine = spec.sources.slice(0, 6).join('، ');
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${srcH}" rx="14" fill="${IG_BRAND.paper}"/>
  <circle cx="${W - PAD - 26}" cy="${y + 33}" r="7" fill="${IG_BRAND.goldDeep}"/>
  ${t(W - PAD - 46, y + 40, 20, 700, IG_BRAND.textDark, clip(`منابع اصلی: ${srcLine}`, 92))}`;
    y += srcH + gap;
  }

  inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${noteH}" rx="14" fill="${IG_BRAND.paper}"/>
  <rect x="${PAD}" y="${y}" width="6" height="${noteH}" rx="3" fill="${IG_BRAND.goldDeep}"/>
  ${t(PAD + 20, y + 38, 32, 900, IG_BRAND.ink, fa(spec.stats.total), 'start')}
  <text x="${PAD + 20}" y="${y + 60}" font-size="14" fill="${IG_BRAND.textMuted}" text-anchor="start">${rtl('رویداد بازه')}</text>
  ${t(W - PAD - 18, y + 40, 19, 600, IG_BRAND.textDark, clip(`آمار از ${fa(spec.stats.total)} رویداد ثبت‌شده؛ ${fa(spec.stats.kept)} خبر بالای آستانهٔ انتشار`, 70))}`;
  inner += footerSvg(spec, page, of);
  return svgFrameV(inner, PAGE_H, FONT);
}

// ---------- صفحهٔ «چشم‌انداز + منابع» ----------

/** SVG صفحهٔ پایانی — کارت‌های چشم‌انداز با تصویرسازی + منابع + وضعیت تأیید. خالص. */
export function makeOutlookSvg(spec: InfographicSpec, page: number, of: number): string {
  const sub = `${spec.masthead.dateLine} • ${spec.masthead.daypart}`;
  let inner = slimMastheadSvg(spec, 'چشم‌انداز دورهٔ بعد', sub, page, of);
  const cw = W - PAD * 2;
  const top = IG_MAST_SLIM_H + 14;
  const bottom = PAGE_H - IG_FOOTER_H - 14;
  const items = spec.outlook.slice(0, 5);
  const cardH = items.length > 4 ? 118 : 132;
  const bandH = 58 + items.length * cardH + 14;
  const sourcesN = Math.min(6, spec.sources.length);
  const srcH = spec.sources.length > 0 ? 64 + sourcesN * 36 : 0;
  const verH = 104;
  const GAP = 16;
  const totalH = bandH + srcH + verH + GAP * 2;
  const gap = GAP + Math.max(0, Math.min(20, (bottom - top - totalH) / 6));
  let y = top + Math.max(0, (bottom - top - totalH) / 2) * 0.5;

  if (items.length > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${bandH}" rx="18" fill="url(#indigo)"/>
  <rect x="${PAD}" y="${y}" width="${cw}" height="${bandH}" rx="18" fill="url(#stripes)"/>
  <rect x="${PAD}" y="${y}" width="${cw}" height="${bandH}" rx="18" fill="none" stroke="${IG_BRAND.gold}" stroke-opacity="0.28" stroke-width="1.5"/>
  ${t(W - PAD - 18, y + 38, 26, 900, IG_BRAND.gold, 'موضوعات نیازمند رصد در دورهٔ بعد')}`;
    items.forEach((it, i) => {
      const cat = catOfText(it);
      const cy = y + 56 + i * cardH;
      const lines = wrapFaFull(clip(it, 112), 46).slice(0, 3);
      const firstBase = cy + (cardH - 10 - lines.length * 28) / 2 + 22;
      inner += `
  <rect x="${PAD + 12}" y="${cy}" width="${cw - 24}" height="${cardH - 10}" rx="12" fill="${IG_BRAND.paper}"/>
  <text x="${PAD + 34}" y="${cy + cardH / 2 + 14}" font-size="54" font-weight="900" fill="${IG_BRAND.gold}" opacity="0.55" text-anchor="start">${rtl(fa(i + 1))}</text>
  <text x="${PAD + 34}" y="${cy + cardH / 2 + 40}" font-size="14" fill="${IG_BRAND.textMuted}" text-anchor="start">${rtl('اولویت رصد')}</text>
  ${artOrScene(W - PAD - 12 - 96, cy + 10, 76, cardH - 30, cat, 10)}
  ${lines.map((ln, j) => t(W - PAD - 126, firstBase + j * 28, 23, 600, IG_BRAND.textDark, ln)).join('')}`;
    });
    y += bandH + gap;
  }

  if (srcH > 0) {
    inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${srcH}" rx="16" fill="${IG_BRAND.paper}"/>
  ${t(W - PAD - 18, y + 40, 24, 900, IG_BRAND.ink, 'منابع اصلی این گزارش')}
  ${t(PAD + 28, y + 98, 48, 900, IG_BRAND.ink, fa(sourcesN), 'start')}
  <text x="${PAD + 28}" y="${y + 124}" font-size="16" fill="${IG_BRAND.textMuted}" text-anchor="start">${rtl('منبع مستقل')}</text>`;
    spec.sources.slice(0, 6).forEach((s, i) => {
      const sy = y + 62 + i * 36;
      inner += `
  <circle cx="${W - PAD - 26}" cy="${sy - 8}" r="4.5" fill="${IG_BRAND.goldDeep}"/>
  ${t(W - PAD - 44, sy, 20, 500, IG_BRAND.textDark, clip(s, 44))}`;
    });
    y += srcH + gap;
  }

  const ver = spec.verifiedTotal > 0
    ? `تأیید چندمنبعی: ${fa(spec.verifiedOf)} از ${fa(spec.verifiedTotal)} خبرِ منتخب (${fa(spec.verifiedShare)}٪)`
    : 'گزارش داده‌محور از رویدادهای تأییدشدهٔ دوره';
  inner += `
  <rect x="${PAD}" y="${y}" width="${cw}" height="${verH}" rx="16" fill="${IG_BRAND.paper}"/>
  <rect x="${PAD}" y="${y}" width="6" height="${verH}" rx="3" fill="${IG_BRAND.goldDeep}"/>
  ${t(W - PAD - 20, y + 40, 21, 800, IG_BRAND.ink, ver)}
  ${t(W - PAD - 20, y + 74, 17, 500, IG_BRAND.textMuted, `فهرست کامل منابع در فرادادهٔ پیام • ${editionLabel(spec.masthead.edition)}`)}
  ${brandMarkSvg(PAD + 46, y + verH / 2, 24)}
  ${t(PAD + 82, y + verH / 2 + 8, 22, 900, IG_BRAND.ink, IG_BRAND.name, 'start')}`;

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
