#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dec 5 audit — bot.ts core fixes part 1 (imports, dawnCorpusParts, dawn rewiring)."""
import sys

P = '/home/z/my-project/bot/bot.ts'
src = open(P, encoding='utf-8').read()
fails = []

def rep(old, new, label, count=1):
    global src
    if old not in src:
        fails.append(label)
        return
    src = src.replace(old, new, count)

# ── B1. import: add renderNewsCardPng + paginateItems ──
rep("""import {
  renderNewsCardPages,
  renderTweetCardPng,""",
    """import {
  renderNewsCardPages,
  renderNewsCardPng,
  paginateItems,
  renderTweetCardPng,""", 'B1 import')

# ── B2. dawnCorpusParts — new pure function after dawnCorpus ──
rep("""  return lines.slice(0, maxItems).join('\\n');
}

// ---------- اخبار جنگ""",
    """  return lines.slice(0, maxItems).join('\\n');
}

/** تجزیهٔ صف‌های شب برای خلاصهٔ سحرگاهی — ممیزی ۵ دسامبر: dawnCorpus فقط ۷۰ خط اول را
 *  می‌برد اما runDawnSummary «همهٔ» صف را علامت/خالی می‌کرد — شبِ شلوغ = گم‌شدن بی‌صدا
 *  مابقی خبرها و «همهٔ» توییت‌ها (توییت‌ها بعد از خبر می‌آیند — اول قربانیِ سرریز!). حالا
 *  پیکره و سرریز جدا برمی‌گردند؛ سرریز در پیام متنی دنباله تحویل می‌شود (هیچ خبری گم نمی‌شود).
 *  خالص و تست‌پذیر — هم‌منطق dawnCorpus برای خطوطِ داخل سقف. */
export function dawnCorpusParts(
  newsQ: Array<{ text: string }>,
  tweetQ: Array<{ text: string; source?: string; faName?: string; urgent?: boolean }>,
  maxItems = 70,
  maxChars = 480,
): { corpus: string; inNews: typeof newsQ; inTweets: typeof tweetQ; overNews: typeof newsQ; overTweets: typeof tweetQ } {
  const strip = (s: string) => (s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\n?🖼 عکس خود خبر: \\S+/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/\\s+/g, ' ')
    .trim();
  const inNews: typeof newsQ = [];
  const overNews: typeof newsQ = [];
  const inTweets: typeof tweetQ = [];
  const overTweets: typeof tweetQ = [];
  const lines: string[] = [];
  for (const q of newsQ) {
    const t = strip(q.text).slice(0, maxChars);
    if (!t) { inNews.push(q); continue; } // متن خالی — چیزی برای تحویل نیست
    if (lines.length < maxItems) { inNews.push(q); lines.push(`[${lines.length + 1}] ${t}`); }
    else overNews.push(q);
  }
  for (const q of tweetQ) {
    const body = strip(q.faName ? `${q.faName}: ${q.text}` : q.text).slice(0, maxChars);
    if (!body) { inTweets.push(q); continue; }
    if (lines.length < maxItems) {
      inTweets.push(q);
      lines.push(`[${lines.length + 1}] ${q.urgent ? 'فوری • ' : ''}${strip(q.source || 'توییت رصدشده')} — ${body}`);
    } else overTweets.push(q);
  }
  return { corpus: lines.join('\\n'), inNews, inTweets, overNews, overTweets };
}

// ---------- اخبار جنگ""", 'B2 dawnCorpusParts')

# ── B3a. corpus from parts ──
rep("""  const urgentCount = tweetQ.filter((q) => q.urgent).length;
  const corpus = dawnCorpus(newsQ, tweetQ);""",
    """  const urgentCount = tweetQ.filter((q) => q.urgent).length;
  const parts = dawnCorpusParts(newsQ, tweetQ);
  const corpus = parts.corpus;""", 'B3a corpus parts')

# ── B3b. overflow delivery + honest drain ──
rep("""  if (ok) {
    state.lastDawnKey = key;
    summary.dawnSent = true;
    summary.dawnItems = total;
    for (const q of [...newsQ, ...tweetQ]) {
      for (const id of q.ids || []) ctx.sentIds.push(id);
      for (const tk of q.titleKeys || []) ctx.sentTitles.push(tk);
      for (const tt of q.titleTexts || []) ctx.sentTitleTexts.push(tt);
      if (q.text) ctx.sentMsgTexts.push(normalizeTitle(q.text).slice(0, 160));
    }
    state.bundleQueue = [];
    state.tweetQueue = [];
    ctx.persist(); // علامت‌های شب بی‌درنگ ذخیره (ممیزی ۲۵ نوامبر)
    console.log(`🌅 خلاصهٔ سحرگاهی ارسال شد — ${enToFaDigits(String(total))} مورد شب (${enToFaDigits(String(newsQ.length))} خبر + ${enToFaDigits(String(tweetQ.length))} توییت${urgentCount ? `؛ ${enToFaDigits(String(urgentCount))} فوری` : ''}) در یک پیام — صف‌های شب خالی شدند`);
  } else {""",
    """  // ── سرریز شب (ممیزی ۵ دسامبر) — مازاد بر سقف ۷۰ خط تحلیل: پیام متنی دنباله، پیش از
  //    هر علامت/تخلیه. مسیر پشتیبانِ متن کامل همه را می‌فرستد؛ اینجا فقط مسیر تحلیل‌موفق
  //    قبلاً سرریز را بی‌صدا می‌بلعید. شکست ارسال سرریز → سرریز در صف می‌ماند و پس از
  //    ساعت ۶ اسلات‌های عادی/فلاش توییت تحویلش می‌دهند (هیچ خبری گم نمی‌شود). ──
  let overOk = true;
  const overTotal = parts.overNews.length + parts.overTweets.length;
  if (ok && overTotal > 0) {
    const overLines = [
      ...parts.overNews.map((q) => q.text),
      ...parts.overTweets.map((q) => `${q.source || 'حساب رصدشده'}: ${tweetDisplayBody(q.orig, q.text, q.faName)}`),
    ].filter(Boolean);
    const overChunks = buildBundleChunks(overLines, { maxLen: 3300 });
    console.log(`📦 سرریز شب: ${enToFaDigits(String(overTotal))} مورد مازاد بر سقف تحلیل — ${enToFaDigits(String(overChunks.length))} پیام متنی دنباله`);
    for (let ci = 0; ci < overChunks.length; ci++) {
      const head = ci === 0 ? `🌄 <b>ادامهٔ رویدادهای شب</b> — ${esc(p.dateFa)} (مازاد بر سقف تحلیل)\\n\\n` : '';
      let chunkOk = false;
      for (const t of CFG.targets) {
        const s = await sendBaleMessage(CFG.token, t, head + overChunks[ci]!);
        if (s.ok) chunkOk = true;
        else console.error(`❌ ارسال سرریز سحرگاهی به ${t} ناموفق: ${s.error}`);
      }
      if (!chunkOk) overOk = false;
      await sleep(600);
    }
  }
  if (ok) {
    state.lastDawnKey = key;
    summary.dawnSent = true;
    // تخلیهٔ صادقانه — فقط تحویل‌شده‌ها (ممیزی ۵ دسامبر): سرریزِ ناموفق در صف می‌ماند
    const drainNews = overOk ? newsQ : parts.inNews;
    const drainTweets = overOk ? tweetQ : parts.inTweets;
    summary.dawnItems = drainNews.length + drainTweets.length;
    for (const q of [...drainNews, ...drainTweets]) {
      for (const id of q.ids || []) ctx.sentIds.push(id);
      for (const tk of q.titleKeys || []) ctx.sentTitles.push(tk);
      for (const tt of q.titleTexts || []) ctx.sentTitleTexts.push(tt);
      if (q.text) ctx.sentMsgTexts.push(normalizeTitle(q.text).slice(0, 160));
    }
    state.bundleQueue = overOk ? [] : parts.overNews.slice();
    state.tweetQueue = overOk ? [] : parts.overTweets.slice();
    ctx.persist(); // علامت‌های شب بی‌درنگ ذخیره (ممیزی ۲۵ نوامبر)
    console.log(`🌅 خلاصهٔ سحرگاهی ارسال شد — ${enToFaDigits(String(summary.dawnItems))} مورد شب (${enToFaDigits(String(newsQ.length))} خبر + ${enToFaDigits(String(tweetQ.length))} توییت${urgentCount ? `؛ ${enToFaDigits(String(urgentCount))} فوری` : ''})${overTotal > 0 ? ` + سرریز ${enToFaDigits(String(overTotal))} مورد` : ''}${overOk ? '' : ' — سرریز ناموفق در صف ماند (پس از ۰۶:۰۰ تحویل می‌گیرد)'} — صف‌های شب خالی شدند`);
  } else {""", 'B3b overflow delivery')

open(P, 'w', encoding='utf-8').write(src)
if fails:
    print('FAILED:', fails); sys.exit(1)
print('OK: part 1 applied')
