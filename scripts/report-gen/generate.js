/**
 * گزارش ممیزی شبانهٔ ارسال‌های بله — رصدبان (Job 587993) — ۲۹ دسامبر ۲۰۲۶
 * سند فارسی RTL با پوشش دستور غله‌ای R1 (آینه‌شده برای RTL) و پالت DM-1
 * اجرا: bun generate.js
 */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, SectionType, TableOfContents, VerticalAlign,
} = require("docx");
const fs = require("fs");

// ── پالت DM-1 (فناوری) از design-system ──
const PAL = {
  bg: "162235", accent: "37DCF2",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "1B6B7A", headerText: "FFFFFF", accentLine: "1B6B7A", innerLine: "C8DDE2", surface: "EDF3F5" },
};
const INK = "1A2430"; // متن بدنه
const FA_FONT = { ascii: "Tahoma", hAnsi: "Tahoma", cs: "Tahoma" };

const noCellBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};
const allNoBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

// ── سازنده‌های RTL ──
/** متن فارسی → run راست‌به‌چپ؛ متن لاتین → run چپ‌به‌راست (درون پاراگراف bidi)
 *  ورودی می‌تواند رشته یا آرایهٔ [رشته | [رشته، گزینه‌ها]…] باشد */
function runsOf(text, o = {}) {
  const parts = Array.isArray(text) ? text : [text];
  return parts.map((p) => {
    const isTuple = Array.isArray(p);
    const t = isTuple ? String(p[0]) : String(p);
    const opts = isTuple && p[1] && typeof p[1] === 'object' ? { ...o, ...p[1] } : o;
    const latin = /^[\x00-\x7F\u00B7\u2013\u2014«» …]+$/.test(t) && /[A-Za-z0-9]/.test(t);
    return new TextRun({
      text: t,
      font: FA_FONT,
      rightToLeft: !latin,
      size: opts.size ?? 24,
      sizeComplexScript: opts.size ?? 24,
      bold: !!opts.bold,
      boldComplexScript: !!opts.bold,
      italics: !!opts.italics,
      color: opts.color ?? INK,
    });
  });
}

/** پاراگراف بدنهٔ فارسی — دو‌سطر تورفتگی + جاست */
function P(content, o = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: o.align ?? AlignmentType.JUSTIFIED,
    indent: o.noindent ? undefined : { firstLine: 480 },
    spacing: { line: 312, after: o.after ?? 120, before: o.before ?? 0 },
    keepNext: o.keepNext,
    children: runsOf(content, o),
  });
}

/** سربند فارسی — با HeadingLevel برای فهرست */
function H(text, level) {
  const size = level === 1 ? 32 : level === 2 ? 28 : 26;
  return new Paragraph({
    heading: level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
    bidirectional: true,
    alignment: AlignmentType.RIGHT,
    spacing: { before: level === 1 ? 360 : 240, after: level === 1 ? 160 : 120, line: Math.ceil((size / 2) * 23), lineRule: "atLeast" },
    keepNext: true,
    children: runsOf(text, { bold: true, size, color: level === 1 ? "0F3540" : "134B56" }),
  });
}

/** جدول RTL — ستون‌ها از راست چیده می‌شوند */
function faTable(headerCells, rows, widths) {
  const mk = (content, opts = {}) =>
    new TableCell({
      width: { size: opts.w ?? 20, type: WidthType.PERCENTAGE },
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      shading: { type: ShadingType.CLEAR, fill: opts.fill ?? "FFFFFF" },
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        spacing: { line: 312 },
        children: runsOf(content, { size: 21, bold: opts.bold, color: opts.color ?? INK }),
      })],
    });
  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: PAL.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: PAL.table.accentLine },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: headerCells.map((hc, i) => mk(hc, { fill: PAL.table.headerBg, color: PAL.table.headerText, bold: true, w: widths[i] })),
      }),
      ...rows.map((r, ri) =>
        new TableRow({
          cantSplit: true,
          children: r.map((cell, i) => mk(cell, { fill: ri % 2 === 1 ? PAL.table.surface : "FFFFFF", w: widths[i] })),
        })
      ),
    ],
  });
}

/** زیرنویس جدول/نمودار */
function caption(text) {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 200, line: 280 },
    children: runsOf(text, { size: 18, color: "5A6B78" }),
  });
}
/** عنوان جدول (keepNext) */
function tableTitle(text) {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.RIGHT,
    keepNext: true,
    spacing: { before: 200, after: 80 },
    children: runsOf(text, { size: 21, bold: true, color: "134B56" }),
  });
}

// ── پوشش R1 آینه‌شده برای RTL ──
function calcTitleLayoutFa(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charWidth = (pt) => pt * 11; // نویسهٔ فارسی ≈ ۰٫۵۵ عرض CJK
  const cpl = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt, lines;
  while (titlePt >= minPt) {
    const c = cpl(titlePt);
    if (c < 2) { titlePt -= 2; continue; }
    lines = splitTitleLinesFa(title, c);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitTitleLinesFa(title, cpl(minPt)); titlePt = minPt; }
  return { titlePt, titleLines: lines };
}
function splitTitleLinesFa(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const words = title.split(" ");
  const lines = []; let cur = "";
  for (const w of words) {
    const cand = cur ? cur + " " + w : w;
    if (cand.length > charsPerLine && cur) { lines.push(cur); cur = w; } else cur = cand;
  }
  if (cur) lines.push(cur);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop(); lines[lines.length - 1] += " " + last;
  }
  return lines;
}
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false, metaLineCount = 0, fixedHeight = 800, pageHeight = 16838 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

function buildCoverR1RTL(config) {
  const C = PAL.cover;
  const padR = 1200, padL = 800; // آینه: محتوا به راست می‌چسبد
  const availableWidth = 11906 - padR - padL - 300;
  const { titlePt, titleLines } = calcTitleLayoutFa(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentRight = { style: BorderStyle.SINGLE, size: 8, color: PAL.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      bidirectional: true,
      indent: { right: padR, left: padL }, alignment: AlignmentType.RIGHT, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: PAL.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "), size: 18, color: PAL.accent, font: { ascii: "Calibri", hAnsi: "Calibri" }, characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.RIGHT,
      indent: { right: padR },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true, boldComplexScript: true, rightToLeft: true, sizeComplexScript: titleSize, color: C.titleColor, font: FA_FONT })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      bidirectional: true, alignment: AlignmentType.RIGHT,
      indent: { right: padR, left: padL }, spacing: { after: 800, line: 400, lineRule: "atLeast" },
      children: runsOf(config.subtitle, { size: 24, color: C.subtitleColor }),
    }));
  }
  for (const line of config.metaLines || []) {
    children.push(new Paragraph({
      bidirectional: true, alignment: AlignmentType.RIGHT,
      indent: { right: padR + 200, left: padL }, spacing: { after: 80 },
      border: { right: accentRight },
      children: runsOf(line, { size: 22, color: C.metaColor }),
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    bidirectional: true, alignment: AlignmentType.RIGHT,
    indent: { right: padR, left: padL },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: PAL.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: C.footerColor, font: FA_FONT }),
      new TextRun({ text: "                                    ", size: 16, color: C.footerColor, font: FA_FONT }),
      new TextRun({ text: config.footerRight || "", size: 16, color: C.footerColor, rightToLeft: true, sizeComplexScript: 16, font: FA_FONT }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: PAL.bg },
        borders: noCellBorders,
        children,
      })],
    })],
  })];
}

// ── سرصفحه/پاصفحه ──
const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "5A6B78", font: FA_FONT })],
  })],
});
const bodyHeader = () => new Header({
  children: [new Paragraph({
    bidirectional: true, alignment: AlignmentType.RIGHT,
    border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine, space: 4 } },
    spacing: { after: 60 },
    children: runsOf("گزارش ممیزی شبانهٔ ارسال‌های رصدبان — ۲۹ دسامبر ۲۰۲۶", { size: 16, color: "8A97A0" }),
  })],
});

// ═══════════ محتوا ═══════════
const body = [];

// ۱. خلاصهٔ مدیریتی
body.push(H("۱. خلاصهٔ مدیریتی", 1));
body.push(P(["ممیزی شبانهٔ ارسال‌های ربات رصدبان به پیام‌رسان بله در پنجرهٔ ۲۴ ساعت منتهی به ۲۱:۰۱ تهران (۲۸ دسامبر ۲۲:۲۶ تا ۲۹ دسامبر ۲۰۲۶) روی ۱۵۵ رکوردِ لاگ ", ["bot/send-audit.jsonl", {}], " انجام شد. نتیجهٔ کلی: کیفیت محتوای ارسالی سالم است — هیچ تکرارِ عمدی، هیچ متن ناخوانا و هیچ بریدگیِ جدی دیده نشد — اما ۳۶ شکست تحویل (۲۳٫۲٪ رکوردها) ثبت شد که ۳۲ موردِ آن با خطای گمراه‌کنندهٔ «message is too long» در متد sendPhoto بود."]));
body.push(P("ریشه‌یابی نشان داد این خطا به طول کپشن ربطی ندارد (کپشن‌های شکست‌خورده ۹۴ تا ۴۷۵ نویسه بودند؛ یعنی بسیار زیر سقف ۱۰۲۴) و شکست‌ها قطعی به‌ازای‌آیتم و نه تصادفی‌اند؛ لاگ چرخه‌های اجرا اثبات کرد که همان آیتم‌ها بلافاصله از مسیر جایگزینِ «دانلود و آپلود مستقیم» با موفقیت تحویل شده‌اند. بنابراین این شکست‌ها گم‌شدن خبر نبودند، اما ممیزی را با ۵۶ خطای کاذب در پنجرهٔ کامل ۲۹ ساعته آلوده می‌کردند و برای هر آیتم یک رفت‌وبرگشت اضافه می‌سوختند."));
body.push(P("اصلاح ریشه‌ای همین شب روی شاخهٔ main دیپلوی شد (کامیت cf9f38b): نردبان ارسال عکس از «اول URL» به «اول دانلود و آپلود» برگردان شد، URL فقط پشتیبانِ دانلودِ ناموفق ماند، و ارسال‌های چندبخشی از این پس در لاگ ممیزی ثبت می‌شوند. پس از دیپلوی این فیکس، انتظار می‌رود ممیزی فردا شمار شکست‌های too-long را نزدیک صفر نشان دهد. علاوه بر این، دو موضوع عملیاتی جانبی در گزارش ثبت شده است: سهمیهٔ مدل هوش مصنوعی فعلاً تمام شده (زنجیرهٔ شکست چرخه‌ها = ۲) و صف خبری با ۸۹۷ مورد در آستانهٔ سرریز است."));

body.push(tableTitle("جدول ۱ — آمار کلی ممیزی (پنجرهٔ ۲۴ ساعته)"));
body.push(faTable(
  ["شاخص", "مقدار", "توضیح"],
  [
    ["رکوردهای ممیزی‌شده", "۱۵۵", "هر فراخوانی ارسال در پنجرهٔ ۲۴ ساعت"],
    ["موفق / ناموفق", "۱۱۹ / ۳۶", "نرخ شکست ۲۳٫۲٪ — همهٔ شکست‌ها در sendPhoto"],
    ["متدها", "sendPhoto ۱۵۰ — sendMessage ۵", "پیام‌های متنی همگی مربوط هشدار مدیر"],
    ["مقاصد", "۲ مقصد", "چت شخصی مدیر + کانال عمومی"],
    ["خطای too long", "۳۲ رکورد (۱۶ متن یکتا)", "هر متن در هر دو مقصد یکسان شکست خورده"],
    ["خطای URL content", "۴ رکورد (۲ متن)", "پیام‌های صبحگاهی/شبانگاهی — بازیابی شد"],
    ["پنجرهٔ کامل فایل (۲۹ ساعت)", "۳۶۳ رکورد — ۶۴ شکست", "شکست too-long در کل: ۵۶"],
  ],
  [30, 26, 44]
));
body.push(caption("منبع: bot/send-audit.jsonl روی شاخهٔ bot-state — بازهٔ ۲۸ دسامبر ۱۶:۱۴ تا ۲۹ دسامبر ۲۱:۰۱ تهران"));

// ۲. زمینه و روش
body.push(H("۲. زمینه، دامنه و روش ممیزی", 1));
body.push(P(["این ممیزی چهارمین اجرای چرخهٔ شبانه است که از ۲۶ دسامبر ۲۰۲۶ بر اساس خواستهٔ کاربر («تمامی خروجی‌های ارسالی ربات را بگیر و ایراداتِ تکراری، ترجمهٔ نامفهوم، خبر اشتباه و مانند آن را بررسی کن») برقرار شده است. دادهٔ ممیزی از فایل ", ["bot/send-audit.jsonl", {}], " روی شاخهٔ bot-state مخزن hoiokhoo/raadban خوانده می‌شود؛ این فایل هر فراخوانی ارسال (زمان، متد، مقصد، نتیجه و متن تا ۴۸۰ نویسه) را با پنجرهٔ نگهداری ۳۰ ساعته ثبت می‌کند و بنابراین منبع کامل و بی‌طرفِ تحویل است."]));
body.push(P("چهار بُعد ممیزی مطابق رویهٔ مستقر عبارت‌اند از: (۱) تکراری‌ها — عینِ متن در همان مقصد با فاصلهٔ بیش از پنج دقیقه، و شبه‌تکرار با شاخص ژاکارد روی سه‌واژه‌ای‌ها؛ (۲) کیفیت متن — نویسه‌های خراب، موجودیت‌های HTML باقی‌مانده، توکن‌های undefined، سهم نامتناسب لاتین و نویسه‌های خاوری؛ (۳) خطاهای ارسال به تفکیک پیام خطا؛ و (۴) بریدگی — فقدان نقطه‌گذاری پایانی در متن‌های بلند. برای ریشه‌یابی خطای غالب، لاگ‌های چرخه‌های اجرای workflow و محتوای صف انتشار (bundleQueue) نیز استخراج و با رکوردهای ممیزی تطبیق داده شد."));

// ۳. یافته‌ها
body.push(H("۳. یافته‌های ممیزی در چهار بُعد", 1));

body.push(H("۳-۱. خطای ارسال — «message is too long» با کپشن‌های کوتاه", 2));
body.push(P(["غالب شکست‌ها ۳۲ رکورد با خطای ", ["HTTP 400: Bad Request: message is too long", {}], " در متد sendPhoto است (۵۶ مورد در پنجرهٔ کامل ۲۹ ساعتهٔ فایل). بررسی تجربی طول کپشن‌ها این فرضیه را رد کرد که سقف کپشن بله کمتر از مقدار مستند ۱۰۲۴ نویسه باشد: کپشن‌های شکست‌خورده بین ۹۴ تا ۴۷۵ نویسه بودند، در حالی که کپشن‌های موفق تا ۲۱۵ نویسه داشته‌اند و پیام‌های متنی تا ۲۳۰ نویسه بدون مشکل رفته‌اند — یعنی بازه‌های طول کاملاً روی هم می‌افتند و طول متن علت نیست."]));
body.push(P("الگوی شکست‌ها مشخص است: به‌ازای‌آیتم قطعی (هر متنِ شکست‌خورده در هر دو مقصد و در همهٔ تلاش‌ها یکسان شکست خورده) و مستقل از ساعت، دامنهٔ منبع و طول متن. سپس با هم‌خوانی لاگ چرخهٔ ۰۶:۱۱ تهران (که ۱۳ عکس با URL موفق و ۳ شکست too-long داشت) این نتیجه قطعی شد: هیچ خطای نردبانی ثبت نشده، آیتم‌های شکست‌خورده از صف مصرف شده‌اند و آینهٔ ایتا ۱۶ ارسال موفق دارد؛ یعنی همان آیتم‌ها بلافاصله از مسیر «دانلود تصویر در رانر و آپلود مستقیم چندبخشی» تحویل شده‌اند. پس خطای too long فقط خطای مرحلهٔ «ارسال با URL» است که در آن سرور بله تصویر را از منبع دریافت می‌کند و پاسخ ۴۰۰ می‌دهد — خطایی گمراه‌کننده که به متن ربطی ندارد."));

body.push(tableTitle("جدول ۲ — تفکیک خطاهای تحویل و سرنوشت آیتم‌ها"));
body.push(faTable(
  ["خطا", "تعداد (۲۴س)", "سرنوشت آیتم", "وضعیت کاربر"],
  [
    ["message is too long (sendPhoto با URL)", "۳۲", "تحویل از مسیر دانلود+آپلود چندبخشی", "خبر رسیده؛ ممیزی آلوده به خطای کاذب"],
    ["failed to get HTTP URL content", "۴", "تحویل از همان مسیر جایگزین", "پیام صبحگاهی/شبانگاهی رسیده"],
    ["شکست کامل (دانلود و URL هر دو)", "۰", "بازگشت به کارت/متن", "در پنجرهٔ ممیزی مشاهده نشد"],
  ],
  [34, 14, 30, 22]
));
body.push(caption("تأیید بازیابی از رجوع آیتم‌های شکست‌خورده در صف انتشار و نبودِ خطای نردبان در لاگ چرخه‌ها"));

body.push(P("حجم ارسال ساعته در نمودار زیر نشان می‌دهد اوج ارسال در ساعت‌های ۶، ۱۱ تا ۱۳ و ۱۵ تهران بوده و شکست‌ها در همان اسلات‌های پرحجم پراکنده‌اند — توزیعی که با ماهیت «به‌ازای‌آیتم» (و نه زمانی) مسئله هم‌خوان است.", { keepNext: true }));
body.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { before: 120, after: 60 },
  keepNext: true,
  children: [new ImageRun({ data: fs.readFileSync("hourly.png"), transformation: { width: 575, height: 227 }, type: "png" })],
}));
body.push(caption("نمودار ۱ — رکوردهای ارسال به تفکیک ساعت تهران؛ بخش سبز موفق، بخش قرمز ناموفق"));

body.push(H("۳-۲. تکراری‌ها — تکرار عمدی صفر؛ یافتهٔ جانبی: اسپم هشدار مدیر", 2));
body.push(P("در پنجرهٔ ممیزی هیچ عین‌متنی (همان متن، همان مقصد، فاصلهٔ بیش از پنج دقیقه) یافت نشد؛ لایه‌های ضدتکرار ربات کار می‌کنند. شش جفت شبه‌تکرار (ژاکارد ≥ ۰٫۶۲) شناسایی شد که پس از بازبینی، همهٔ آن‌ها پیام‌های هشدار مدیر با شمارش‌های متفاوتِ زنجیرهٔ شکست‌اند — یعنی یک رویداد واقعی است که هر بیست دقیقه یک‌بار با متنِ تقریباً یکسان به چت مدیر ارسال شده است (۵، ۷، ۹ و ۱۱ چرخهٔ پیاپی در شب گذشته). این «تکرارِ اعلان» ناشی از آن است که مهر ضداسپم ۲۴ ساعتهٔ اعلان‌ها به‌درستی کار نمی‌کند (به‌احتمال زیاد به‌دلیل شکست گاه‌به‌گاه push فایل state و خواندن state کهنه در چرخهٔ بعد) و در شمارش «تکراری» ممیزی به‌عنوان یافتهٔ جانبی ثبت شد."));
body.push(P("خبرِ خوب این است که شبه‌تکرار محتوایی در خودِ خبرها دیده نشد — برخلاف ممیزی پایلوت ۲۶ دسامبر که هفت جفت شبه‌تکرار واقعی داشت؛ گارد CJK و لایه‌های ضدتکرارِ مستقرشده به‌ظاهر اثر کرده‌اند."));

body.push(H("۳-۳. کیفیت متن", 2));
body.push(P("شش متن با پرچم «فاقد نقطه‌گذاری پایانی» ثبت شد که چهار مورد آن متن‌های حدیثِ پیام‌های روزانه است (که با گیومهٔ پایانی تمام می‌شوند و پرچم‌شان کاذب است) و دو مورد جمله‌های کوتاه خبری بدون نقطهٔ پایانی — ایراد جزئی نگارشی، نه بریدگی. هیچ مورد mojibake (نویسه‌های خراب Ù/Ø)، هیچ موجودیت HTML باقی‌مانده، هیچ توکن undefined/NaN، هیچ نویسهٔ خاوری (CJK) و هیچ متنِ با سهم لاتین نامتناسب یافت نشد. جمع‌بندی: کیفیت متن ارسالی در این پنجره سالم است."));

body.push(tableTitle("جدول ۳ — نمونه‌های پرچم‌دار کیفیت متن"));
body.push(faTable(
  ["زمان (تهران)", "پرچم", "نمونه متن (کوتاه‌شده)"],
  [
    ["۰۵:۵۱", "فاقد نقطهٔ پایانی", "«بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ امام محمد باقر (ع): …» — پایان با گیومه"],
    ["۱۲:۱۶", "فاقد نقطهٔ پایانی", "«گمرک جمهوری اسلامی ایران اختیارات تفویض‌شده به گمرکات اجرایی را…» (۶۳ نویسه)"],
    ["۲۲:۴۵ تا ۲۳:۴۵", "شبه‌تکرار×۶", "هشدارهای «N چرخهٔ پیاپی ناموفق» با N متفاوت — اسپم اعلان"],
  ],
  [16, 22, 62]
));
body.push(caption("چهار موردِ باقی پرچم‌ها از همین الگو هستند؛ هیچ پرچم کیفی جدی‌تری در پنجره ثبت نشد"));

body.push(H("۳-۴. بریدگی", 2));
body.push(P("هیچ متنی در سقفِ ۴۸۰ نویسهٔ لاگ ممیزی «بریده‌شده در میانهٔ جمله» نبود (پرچم at-cap: صفر مورد) و متون بلند پیام‌های روزانه توسط سازوکار تفکیک کپشن/ادامه (splitPhotoCaption با سقف ۱۰۲۴) درست مدیریت می‌شوند — رکورد ادامهٔ متنِ جداگانه نیز در لاگ موجود است. دو مورد پرچم «فاقد نقطهٔ پایانی» در بند قبل توضیح داده شد و بریدگی واقعی محتوایی — یعنی جملهٔ ناتمام ناشی از برش کپشن — مشاهده نشد."));

// ۴. تشخیص و اصلاح
body.push(H("۴. تشخیص ریشه و اصلاح دیپلوی‌شده", 1));
body.push(P(["اصلاح در کامیت ", ["cf9f38b", { bold: true }], " روی شاخهٔ main (۲۹ دسامبر، ساعت ۲۲:۵۰ تهران) دیپلوی شد و از چرخهٔ بعدی بات فعال است. تغییر محوری در تابع ", ["sendBalePhotoLadder", {}], " (تنها قیف عکسِ خودِ خبر، پیام روزانه و ارسال دسته‌ای) اعمال شد: به‌جای تلاش اول با URL، تصویر ابتدا در رانر دانلود و اعتبارسنجی می‌شود (سقف ۱۰ مگابایت با قطع جریان، ردیابی امضای بایتی PNG/JPEG/GIF/WEBP، رد پاسخ‌های غیرتصویری) و سپس مستقیم به‌صورت چندبخشی با سه تلاش آپلود می‌شود؛ مسیر URL تنها به‌عنوان پشتیبانِ دانلودِ ناموفق باقی مانده است — یعنی رفتار هرگز بدتر از وضع فعلی نمی‌شود."]));
body.push(P("دو مکمل هم همراه آن اعمال شد: نخست، تصاویر با قالب‌هایی که بله در آپلود نمی‌پذیرد (webp/avif/heif — خطای unsupported file) پیش از ارسال به JPEG ترنسکد می‌شوند؛ این اصلاح در کارِ ممیزی ۲۷ دسامبر طراحی شده بود اما هرگز دیپلوی نشده بود (کامیت محلی 9412dc0 که به‌علت نبود دسترسی نوشتن به main نرسید — همین مشکل با توکن مالک مخزن در این اجرا رفع شد). دوم، ارسال‌های چندبخشی که تاکنون برای ممیزی نامرئی بودند، از این پس با همان ساختار رکورد در send-audit ثبت می‌شوند؛ بنابراین ممیزی فردا به‌جای «شکست کاذب»، رکوردهای موفق آپلود را با کپشنِ ساده خواهد دید و پوشش ممیزی به کل مسیر واقعی تحویل گسترش می‌یابد."));

body.push(tableTitle("جدول ۴ — اقدامات کامیت cf9f38b"));
body.push(faTable(
  ["#", "اقدام", "اثر مورد انتظار"],
  [
    ["۱", "نردبان دانلود-اول در sendBalePhotoLadder", "حذف تلاش‌های URL که منبع خطای too-long بودند"],
    ["۲", "ترنسکد webp/avif/heif به JPEG پیش از آپلود", "پذیرش تصاویر قالب‌های ناپذیرفتِ بله"],
    ["۳", "ثبت ممیزی برای ارسال‌های چندبخشی", "پوشش کامل ممیزی — کارت‌ها و آپلودها دیده می‌شوند"],
    ["۴", "مستثنی‌کردن پوشهٔ work در tsconfig", "رفع خطای تایپ‌چکِ از-قبل-موجود (کامیت ناخواستهٔ ۱۷ دسامبر)"],
    ["۵", "۷ تست جدید + سند تغییر", "۱۸۹۲ تست سبز، tsc پاک، مستندات هم‌راستا"],
  ],
  [6, 48, 46]
));
body.push(caption("کامیت روی main دیپلوی شد؛ اجرای بات از همین شاخه انجام می‌شود"));

body.push(H("۵. وضعیت سلامت ربات و هشدارها (adminHealth)", 1));
body.push(P(["در زمان ممیزی، فیلد adminHealth در state مقدار ", ["failStreak = 2", {}], " (از ۲۲:۰۵ تهران) دارد: دو چرخهٔ پیاپی به‌علت اتمام سهمیهٔ همهٔ کلیدهای مدل gemini (خطای HTTP 429) شکست خورده‌اند. آستانهٔ اعلان سه است؛ اگر سهمیهٔ مدل برنگردد، چرخهٔ سوم خودکار به مدیر هشدار می‌دهد — رفتار صحیح است و دست‌کاری دستی state انجام نشد (state توسط خود بات از طریق push تک‌کامیتی نگه داشته می‌شود و دست‌کاری آن هم زنجیرهٔ هشدار را خراب می‌کند هم با چرخه‌های در حال اجرا تعارض دارد)."]));
body.push(P("دو نشانهٔ عملیاتی مکمل در لاگ دیده شد: صف انتشار به ۸۹۷ مورد رسیده و «سرریز صف بستهٔ خبری» چندین مورد قدیمی‌تر را به‌طور قطعی حذف کرده است (تنها نقطهٔ حذف قطعی محتوا)؛ و هشدارهای مدیر شب گذشته هر بیست دقیقه تکرار شده‌اند (بند ۳-۲) که با مهر ضداسپم ۲۴ ساعتهٔ طراحی‌شده ناسازگار است. هر دو برای پیگیری روز آینده ثبت شده‌اند و در توصیه‌ها آمده‌اند."));

body.push(H("۶. نتیجه‌گیری و توصیه‌ها", 1));
body.push(P("سه سنجه برای ممیزی فردا (۳۰ دسامبر) تعریف می‌شود تا اثر دیپلوی قابل سنجش باشد: نخست، شمار خطای too-long باید از ۵۶ به حداکثر چند مورد (فقط در حالت نادر شکست هم‌زمان دانلود و آپلود و URL) برسد؛ دوم، رکوردهای sendPhoto از مسیر آپلود باید با ok=true و کپشن ساده ثبت شوند و نرخ شکست کلی از ۲۳٪ به زیر چند درصد بیاید؛ سوم، هیچ متنِ جدیدی نباید در صفِ انتشار به‌علت این خطا گم شود. در صورت تأیید، مسئلهٔ اصلی ممیزی بسته می‌شود."));
body.push(P("توصیه‌های اولویت‌دار برای روز آینده: (۱) بازگرداندن زنجیرهٔ مدل — بررسی سهمیه/کلیدهای gemini یا افزودن تأمین‌کنندهٔ پایدارتر به نردبان مدل، چون دو مشکل ثبت‌شدهٔ دیگر (شکست چرخه‌ها و رشد صف) هر دو از همین‌جا می‌آیند؛ (۲) رسیدگی به اسپم اعلان مدیر — ریشه‌یابی شکست push فایل state و اعتبارسنجی مهر streakAlertedAt؛ و (۳) مرور آستانهٔ صف انتشار برای جلوگیری از حذف قطعی موارد قدیمی‌تر. موارد (۲) و (۳) نیازمند دادهٔ روز آینده‌اند و عمداً در این اجرا دست نخوردند تا دیپلویِ اصلی بدون ریسک اضافه انجام شود."));

body.push(H("پیوست — نمونه کپشن‌های شکست‌خورده با خطای too-long", 1));
body.push(P("ده نمونه از شانزده متن یکتای شکست‌خورده (هر یک در هر دو مقصد ارسال و رد شده، سپس از مسیر آپلود تحویل شده) به‌تصویب جمله‌های کامل و بدون هیچ نشانِ برش:"));
const samples = [
  "سخنگویان سپاه پاسداران و وزارت امور خارجه ایران تأکید کردند هرگونه تجاوز به ایران یا حامیانش با هزینه‌ای سنگین مواجه خواهد شد.",
  "حسین مرعشی ادعای برخی رسانه‌ها درباره دیدار با مسئول آمریکایی در ترکیه و رایزنی برای معامله نفتی را تکذیب کرد.",
  "وابستگی صنعت لوازم خانگی به قطعات وارداتی و افزایش نرخ ارز، زمینه را برای احتمال رشد قیمت این محصولات در سال آینده فراهم کرده است.",
  "تفاهم‌نامه همکاری میان بانک رفاه کارگران و کانون عالی انجمن‌های صنفی کارفرمایی ایران منعقد شد.",
  "معاون اول رئیس‌جمهور از تشکیل شورای امنیت اقتصادی برای رفع موانع تولید خبر داد.",
  "وزارت بهداشت غزه از افزایش شمار شهدای نسل‌کشی رژیم صهیونیستی به ۷۰ هزار نفر خبر داد.",
  "روزنامه نیویورک‌تایمز فاش کرد آمریکا در حمله به مدرسه میناب، به عنوان مقر فرماندهی استفاده کرده است.",
  "سخنگوی کمیسیون بهداشت مجلس خواستار برخورد قاطع قوه قضاییه با مافیای دارو و مواد مخدر شد.",
  "پلیس راهور پایتخت از جان باختن ۱۶۵ عابر پیاده طی هشت ماه گذشته در تهران خبر داد.",
  "مشاور مقام معظم رهبری بر جدانشدنی بودن روابط ایران و عراق تأکید کرد.",
];
samples.forEach((s, i) => {
  body.push(new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.JUSTIFIED,
    indent: { right: 480, left: 240 },
    spacing: { line: 312, after: 60 },
    children: [
      new TextRun({ text: `${i + 1}. `, size: 21, sizeComplexScript: 21, rightToLeft: true, bold: true, boldComplexScript: true, color: "134B56", font: FA_FONT }),
      ...runsOf(s, { size: 21 }),
    ],
  }));
});
body.push(P(["طول این نمونه‌ها ۹۴ تا ۲۴۱ نویسه است — همه به‌مراتب زیر سقف کپشن — و همین است که فرضیهٔ «سقف کپشن کمتر از ۱۰۲۴» را در ممیزی ۲۷ دسامبر رد می‌کند و تشخیص نهایی (خطای سمتِ دریافتِ تصویر از URL) را اثبات می‌کند."], { noindent: true, before: 120 }));

// ═══════════ سند ═══════════
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

const doc = new Document({
  creator: "Raadban Nightly Audit Agent",
  title: "گزارش ممیزی شبانهٔ ارسال‌های رصدبان — ۲۹ دسامبر ۲۰۲۶",
  styles: {
    default: {
      document: {
        run: { font: FA_FONT, size: 24, color: INK },
        paragraph: { spacing: { line: 312 } },
      },
    },
  },
  sections: [
    { // ۱ — پوشش
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1RTL({
        englishLabel: "RAADBAN NIGHTLY SEND AUDIT",
        title: "گزارش ممیزی شبانهٔ ارسال‌های رصدبان",
        subtitle: "تحلیل ۲۴ ساعتِ لاگ ارسال به بله و ترمیم ریشهٔ خطاهای «message is too long»",
        metaLines: [
          "پنجرهٔ ممیزی: ۲۸ دسامبر ۲۲:۲۶ تا ۲۹ دسامبر ۲۱:۰۱ (تهران)",
          "داده: bot/send-audit.jsonl — شاخهٔ bot-state مخزن hoiokhoo/raadban",
          "اصلاح دیپلوی‌شده: کامیت cf9f38b روی main — ۲۹ دسامبر ۲۰۲۶",
          "تهیه: عامل ممیزی شبانه (Job 587993)",
        ],
        footerLeft: "Raadban / aviness",
        footerRight: "۲۹ دسامبر ۲۰۲۶",
      }),
    },
    { // ۲ — فهرست (رومی)
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      footers: { default: pageFooter() },
      children: [
        new Paragraph({
          bidirectional: true, alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "فهرست", bold: true, boldComplexScript: true, size: 32, sizeComplexScript: 32, rightToLeft: true, color: "0F3540", font: FA_FONT })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          bidirectional: true, alignment: AlignmentType.RIGHT,
          spacing: { before: 200 },
          children: runsOf("یادداشت: این فهرست با کد فیلد ساخته شده است؛ برای به‌روزرسانی شماره صفحه‌ها، روی فهرست راست‌کلیک کرده و «Update Field» را انتخاب کنید.", { size: 18, italics: true, color: "888888" }),
        }),
      ],
    },
    { // ۳ — بدنه (اعداد عربی)
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: bodyHeader() },
      footers: { default: pageFooter() },
      children: body,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync("raadban-nightly-audit-dec29.docx", buf);
  console.log("سند ساخته شد: raadban-nightly-audit-dec29.docx");
});
