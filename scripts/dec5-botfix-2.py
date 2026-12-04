#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Dec 5 audit — bot.ts part 2: news bundle quiet guard, per-item delivery, tweet flush, geo window."""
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

# ── B6. tweetQueue flush after dawn (first post-quiet cycle delivers stranded overnight tweets) ──
rep("""    if (!overBudget()) await runDawnSummary({ state, summary, sentIds, sentTitles, sentTitleTexts, sentMsgTexts, dryRun: CFG.dryRun, persist: persistNow });
    else console.warn('⏱️ مهلت چرخه — خلاصهٔ سحرگاهی به چرخهٔ بعدِ همین پنجره می‌ماند');""",
    """    if (!overBudget()) await runDawnSummary({ state, summary, sentIds, sentTitles, sentTitleTexts, sentMsgTexts, dryRun: CFG.dryRun, persist: persistNow });
    else console.warn('⏱️ مهلت چرخه — خلاصهٔ سحرگاهی به چرخهٔ بعدِ همین پنجره می‌ماند');

    // ── توییت‌های ماندهٔ شب (ممیزی ۵ دسامبر) — تنها مصرف‌کنندهٔ tweetQueue خلاصهٔ سحرگاهی بود؛
    //    اگر پنجرهٔ سحر (۰۵-۰۶) می‌گذشت یا ارسالش شکست می‌خورد، توییت‌های فوریِ شب تا «شبِ بعد»
    //    معلق می‌ماندند (نقد ممیزی: گیرِ ~۲۴ ساعته). حالا اولین چرخهٔ پس از ساعت سکوت، صفِ
    //    توییت را در پیام متنی تحویل می‌دهد — هیچ فوری‌ای معلق نمی‌ماند. ──
    const staleTweets = Array.isArray(state.tweetQueue) ? state.tweetQueue : [];
    if (!CFG.dryRun && staleTweets.length > 0 && !isQuietHour(tehranParts(Date.now()).minutes, CFG.quietStartHour, CFG.quietEndHour)) {
      const pFlush = tehranParts(Date.now());
      const flushLines = staleTweets
        .map((q) => `${q.source || 'حساب رصدشده'}${q.urgent ? ' (فوری)' : ''}: ${tweetDisplayBody(q.orig, q.text, q.faName)}`)
        .filter(Boolean);
      const flushChunks = buildBundleChunks(flushLines, { maxLen: 3300 });
      let flushOk = false;
      for (let ci = 0; ci < flushChunks.length; ci++) {
        const head = ci === 0 ? `🐦 <b>توییتهای شبِ مانده</b> — ${esc(pFlush.dateFa)}\\n\\n` : '';
        for (const t of CFG.targets) {
          const s = await sendBaleMessage(CFG.token, t, head + flushChunks[ci]!);
          if (s.ok) flushOk = true;
          else console.error(`❌ ارسال توییت‌های ماندهٔ شب به ${t} ناموفق: ${s.error}`);
        }
        await sleep(600);
      }
      if (flushOk) {
        for (const q of staleTweets) {
          for (const id of q.ids || []) sentIds.push(id);
          for (const tk of q.titleKeys || []) sentTitles.push(tk);
          for (const tt of q.titleTexts || []) sentTitleTexts.push(tt);
          if (q.text) sentMsgTexts.push(normalizeTitle(q.text).slice(0, 160));
        }
        summary.tweetsSent = (summary.tweetsSent || 0) + staleTweets.length;
        state.tweetQueue = [];
        persistNow();
        console.log(`🐦 توییتهای ماندهٔ شب تحویل شد — ${enToFaDigits(String(staleTweets.length))} مورد در ${enToFaDigits(String(flushChunks.length))} پیام (پنجرهٔ سحر گذشته بود)`);
      }
    }""", 'B6 tweet flush')

# ── B4a. quiet at gate time (not cycle start) ──
rep("""    const newsGate = Boolean(newsSlotKey) && !quietNow && queue.length > 0;""",
    """    // ممیزی ۵ دسامبر — ساعت سکوت در «زمانِ تصمیمِ ارسال» سنجیده می‌شود نه آغاز چرخه:
    // چرخهٔ آغازشده در ۲۳:۵۰ که ۰۰:۰x به اینجا می‌رسد (چرخه‌ها ۷-۱۷ دقیقه‌اند) نباید بستهٔ
    // عادی بفرستد؛ و برعکس، گیت قبلاً شب را در زنجیرهٔ ارسال نمی‌دید و هر ~۱۰ دقیقه با
    // پیکرهٔ «۰ مورد» به زنجیرهٔ مدل می‌رفت (سوز AI تمامِ شب) و گاهی بستهٔ خالی/ساختگی می‌فرستاد.
    const quietAtGate = isQuietHour(tehranParts(Date.now()).minutes, CFG.quietStartHour, CFG.quietEndHour);
    const newsGate = Boolean(newsSlotKey) && !quietAtGate && queue.length > 0;""", 'B4a quietAtGate')

# ── B4b. send branch only under newsGate ──
rep("""    } else if (newsSlotKey && queue.length > 0 && !overBudget()) {
      // رویدادهای بازه — ضدتکرار معنایی با تاریخچهٔ ارسال‌شده‌ها (خواستهٔ ۱۲ نوامبر) +""",
    """    } else if (newsGate && !overBudget()) {
      // (ممیزی ۵ دسامبر) شاخهٔ ارسال فقط با newsGate — قبلاً فقط «اسلات + صف + بودجه» بود و
      // ساعت سکوت را دور می‌زد: شب‌ها پیکرهٔ خالی به زنجیرهٔ مدل می‌رفت و بستهٔ عادی ارسال می‌شد.
      // رویدادهای بازه — ضدتکرار معنایی با تاریخچهٔ ارسال‌شده‌ها (خواستهٔ ۱۲ نوامبر) +""", 'B4b send branch')

# ── B4c. quiet else-branch uses quietAtGate ──
rep("""    } else if (newsSlotKey && quietNow && queue.length > 0) {
      // ساعت سکوت (۱ دسامبر) — اسلات زوج شب ارسال نمی‌شود؛ صف می‌ماند و ۰۵:۳۰ خلاصهٔ سحرگاهی""",
    """    } else if (newsSlotKey && quietAtGate && queue.length > 0) {
      // ساعت سکوت (۱ دسامبر) — اسلات زوج شب ارسال نمی‌شود؛ صف می‌ماند و ۰۵:۳۰ خلاصهٔ سحرگاهی""", 'B4c quiet branch')

# ── B9. hourly validation scaled by item count ──
rep("""      const sanitizeHourlyCandidate = (content: string | undefined | null): { text: string | null; loop: boolean } => {
        const v = validateHourlyText(content);""",
    """      const sanitizeHourlyCandidate = (content: string | undefined | null): { text: string | null; loop: boolean } => {
        // ممیزی ۵ دسامبر — کفِ اعتبارسنجی با شمار رویداد مقیاس می‌شود (بستهٔ تک‌موردیِ ~۱۱۰نویسه‌ای
        // با کفِ ثابت ۲۰۰ هرگز رد نمی‌آمد → گرسنگی + فراخوانِ تکراریِ زنجیرهٔ مدل هر ~۱۰ دقیقه)
        const v = validateHourlyText(content, 9000, Math.max(1, mergedItems.length));""", 'B9 hourly itemCount')

# ── B5a. per-item delivery: photo queue tracks matchIdx; delivered set ──
rep("""      } else {
        // تفکیک عکس‌دار/بی‌عکس — عکس از خوشهٔ منبعِ همان مورد (matchIdx → mergedItems)
        const photoQueue: Array<{ text: string; tick: boolean; source: string; imageUrl: string }> = [];
        const cardRaw: Array<{ text: string; tick: boolean; source: string }> = [];
        for (const g of grounded.items) {
          const img = mergedItems[g.matchIdx]?.imageUrl;
          if (img) photoQueue.push({ text: g.text.trim(), tick: g.tick, source: g.source, imageUrl: img });
          else cardRaw.push({ text: g.text.trim(), tick: g.tick, source: g.source });
        }""",
    """      } else {
        // تفکیک عکس‌دار/بی‌عکس — عکس از خوشهٔ منبعِ همان مورد (matchIdx → mergedItems)
        const photoQueue: Array<{ text: string; tick: boolean; source: string; imageUrl: string; matchIdx: number }> = [];
        const cardRaw: Array<{ text: string; tick: boolean; source: string; matchIdx: number }> = [];
        for (const g of grounded.items) {
          const img = mergedItems[g.matchIdx]?.imageUrl;
          if (img) photoQueue.push({ text: g.text.trim(), tick: g.tick, source: g.source, imageUrl: img, matchIdx: g.matchIdx });
          else cardRaw.push({ text: g.text.trim(), tick: g.tick, source: g.source, matchIdx: g.matchIdx });
        }
        // ── تحویلِ مورد-به‌مورد (ممیزی ۵ دسامبر): قبلاً «یک عکسِ موفق» کل اسلات را ok می‌کرد و
        //    شکست رندر کارت‌ها همهٔ ردیف‌های کارتی را «ارسال‌شده» علامت و پاک می‌کرد — با
        //    لاگِ دروغینِ «اسلات می‌ماند». حالا فقط مواردِ واقعاً تحویل‌شده علامت می‌خورند؛
        //    نرسیده‌ها در صف می‌مانند و چرخهٔ بعدِ همین اسلات دوباره (هیچ خبری گم نمی‌شود). ──
        const deliveredIdx = new Set<number>(); // اندیس‌های mergedItems واقعاً تحویل‌شده""", 'B5a photo/card queue')

rep("""          if (phOk) {
            ok = true;
            newsPhotosSent++;
            persistNow(); // عکس ارسال‌شده = مصرف‌شده (ممیزی ۲۵ نوامبر)
          } else {
            cardRaw.push({ text: ph.text, tick: ph.tick, source: ph.source }); // عکس ناموفق — کارت می‌گیردش
          }""",
    """          if (phOk) {
            ok = true;
            newsPhotosSent++;
            deliveredIdx.add(ph.matchIdx);
            persistNow(); // عکس ارسال‌شده = مصرف‌شده (ممیزی ۲۵ نوامبر)
          } else {
            cardRaw.push({ text: ph.text, tick: ph.tick, source: ph.source, matchIdx: ph.matchIdx }); // عکس ناموفق — کارت می‌گیردش
          }""", 'B5b photo delivered')

# ── B5c. per-page card render + per-row delivery tracking ──
rep("""          // دسته‌بندی + اولویت‌بندی (خواستهٔ ۱۹ نوامبر) — بنر دسته پیش از نخستین مورد هر دسته
          const cardItems = groupByCategory(fittedItems, (it) => categorizeFa(it.text)).flatMap((sec) => sec.items.map((it) => ({ ...it, section: sec.label })));
          const pCard = tehranParts(Date.now());
          const cardDate = tripleDateOf(pCard.dateKey, 'Asia/Tehran', 'umalqura');
          const pages = await renderNewsCardPages({
            date: cardDate,
            items: cardItems,
            total: mergedItems.length,
            dropped: grounded.dropped,
          }).catch(() => [] as CardPng[]);
          if (pages.length === 0) {
            console.error(`❌ رندر کارت‌های بستهٔ خبری ناموفق — ${enToFaDigits(String(cardItems.length))} ردیف؛ اسلات می‌ماند و چرخهٔ بعد دوباره (هیچ خام‌ارسالی)`);
          } else {
            for (let pi = 0; pi < pages.length; pi++) {
              // فقط عکس — کپشن زیر عکس حذف (خواستهٔ ۱۹ نوامبر)
              let pageAnyOk = false;
              for (const t of CFG.targets) {
                const s2 = await sendBalePhotoBytes(CFG.token, t, pages[pi]!.png, `raadban-news-${pi + 1}.png`);
                if (s2.ok) { newsCardSent = true; pageAnyOk = true; ok = true; }
                else console.error(`❌ ارسال کارت خبری ${enToFaDigits(String(pi + 1))} به ${t}: ${s2.error}`);
              }
              // ممیزی ۲۷ نوامبر — ذخیرهٔ بی‌درنگ پس از هر کارتِ ارسال‌شده (کارت ارسال‌شده = مصرف‌شده)
              if (pageAnyOk) persistNow();
              await sleep(700);
            }
            newsCardsCount = pages.length;
          }
        }""",
    """          // دسته‌بندی + اولویت‌بندی (خواستهٔ ۱۹ نوامبر) — بنر دسته پیش از نخستین مورد هر دسته؛
          // crIdx = ردگیریِ هر ردیف نصرف به cardRaw (ممیزی ۵ دسامبر — علامتِ مورد-به‌مورد)
          const cardItems = groupByCategory(fittedItems, (it) => categorizeFa(it.text)).flatMap((sec) => sec.items.map((it) => ({ ...it, section: sec.label })));
          const pCard = tehranParts(Date.now());
          const cardDate = tripleDateOf(pCard.dateKey, 'Asia/Tehran', 'umalqura');
          // صفحه‌بندیِ همان paginateItems (که renderNewsCardPages هم استفاده می‌کند) اینجا هم
          // می‌آید تا «هر صفحه چه ردیف‌هایی دارد» معلوم باشد — ردیف‌های فقطِ کارتِ موفق علامت می‌خورند.
          const pageRows = paginateItems(cardItems, NEWS_CARD_ROWS_PER_PAGE, NEWS_CARD_MAX_PAGES);
          const totalAll = mergedItems.length;
          if (pageRows.length === 0) {
            console.error(`❌ رندر کارت‌های بستهٔ خبری ناموفق — ${enToFaDigits(String(cardItems.length))} ردیف؛ ردیف‌ها در صف می‌مانند و چرخهٔ بعدِ همین اسلات دوباره (هیچ خام‌ارسالی)`);
          }
          for (let pi = 0; pi < pageRows.length; pi++) {
            const isLastPage = pi === pageRows.length - 1;
            const shownThrough = Math.min(totalAll, (pi + 1) * NEWS_CARD_ROWS_PER_PAGE);
            const cardPage = await renderNewsCardPng({
              date: cardDate,
              items: pageRows[pi]!,
              total: totalAll,
              dropped: grounded.dropped,
              part: { no: pi + 1, of: pageRows.length },
              moreAfter: Math.max(0, totalAll - shownThrough),
              moreLabel: isLastPage ? 'بلندتر در کارت‌های «متن کامل»' : 'دیگر در کارت‌های بعدی',
            }).catch(() => null);
            if (!cardPage) {
              console.error(`❌ رندر کارت خبری ${enToFaDigits(String(pi + 1))} ناموفق — ردیف‌هایش در صف می‌مانند؛ چرخهٔ بعدِ همین اسلات دوباره`);
              continue;
            }
            // فقط عکس — کپشن زیر عکس حذف (خواستهٔ ۱۹ نوامبر)
            let pageAnyOk = false;
            for (const t of CFG.targets) {
              const s2 = await sendBalePhotoBytes(CFG.token, t, cardPage.png, `raadban-news-${pi + 1}.png`);
              if (s2.ok) { newsCardSent = true; pageAnyOk = true; ok = true; }
              else console.error(`❌ ارسال کارت خبری ${enToFaDigits(String(pi + 1))} به ${t}: ${s2.error}`);
            }
            if (pageAnyOk) {
              newsCardsCount++;
              for (const row of pageRows[pi]!) if (typeof (row as { crIdx?: number }).crIdx === 'number') deliveredIdx.add(cardRaw[(row as { crIdx: number }).crIdx]!.matchIdx);
              // ممیزی ۲۷ نوامبر + ۵ دسامبر — ذخیرهٔ بی‌درنگ پس از هر کارتِ ارسال‌شده (کارت ارسال‌شده = مصرف‌شده)
              persistNow();
            }
            await sleep(700);
          }
        }""", 'B5c per-page render')

# fittedItems must carry crIdx — rewire the fitting loop
rep("""          const fittedItems: Array<{ text: string; tick: boolean; source: string }> = [];
          let hardTrimmed = 0;
          for (const it of cardRaw) {
            const fitted = finalizeNewsCardText(it.text);
            if (fitted !== null) { fittedItems.push({ ...it, text: fitted }); continue; }
            hardTrimmed++;
            const lines = wrapFaFull(stripCardEmoji(it.text), MAX_CHARS_PER_LINE).slice(0, NEWS_MAX_LINES).join(' ').trim();
            fittedItems.push({ ...it, text: lines.length < it.text.trim().length ? `${lines}…` : lines });
          }""",
    """          const fittedItems: Array<{ text: string; tick: boolean; source: string; crIdx: number }> = [];
          let hardTrimmed = 0;
          for (let cri = 0; cri < cardRaw.length; cri++) {
            const it = cardRaw[cri]!;
            const fitted = finalizeNewsCardText(it.text);
            if (fitted !== null) { fittedItems.push({ ...it, text: fitted, crIdx: cri }); continue; }
            hardTrimmed++;
            const lines = wrapFaFull(stripCardEmoji(it.text), MAX_CHARS_PER_LINE).slice(0, NEWS_MAX_LINES).join(' ').trim();
            fittedItems.push({ ...it, text: lines.length < it.text.trim().length ? `${lines}…` : lines, crIdx: cri });
          }""", 'B5d crIdx')

# ── B5e. honest final marking: only delivered items; partial keeps slot unmarked ──
rep("""      if (ok) {
        summary.bundleSent = true;
        summary.bundleItems = queue.length;""",
    """      if (ok) {
        // ── علامتِ فقطِ تحویل‌شده‌ها (ممیزی ۵ دسامبر): مواردِ بی‌خاستگاه (grounding) و کارت‌های
        //    ناموفق دیگر «ارسال‌شده» علامت نمی‌خورند — در صف می‌مانند و چرخهٔ بعدِ همین اسلات
        //    دوباره (ضدتکرارِ معنایی مبنای «ارسال‌شده‌های واقعی» را می‌سنجد، پس بی‌دوباره‌ارسالی). ──
        const deliveredMerged = mergedItems.filter((_, mi) => deliveredIdx.has(mi));
        if (deliveredIdx.size > 0 && deliveredIdx.size < grounded.items.length) {
          console.log(`📦 تحویل جزئی — ${enToFaDigits(String(deliveredIdx.size))} از ${enToFaDigits(String(grounded.items.length))} مورد این اسلات رفت؛ بقیه در صف می‌مانند و چرخهٔ بعدِ همین اسلات دوباره`);
        }
        const deliveredFirstIds = new Set(deliveredMerged.map((m) => m.id));
        summary.bundleSent = true;
        summary.bundleItems = Math.max(0, queue.length - deliveredFirstIds.size);""", 'B5e honest mark start')

rep("""        if (aiText) markMsg(aiText);
        for (const m of mergedItems) markMsg(m.text);
        queue.length = 0;
        // غیرفارسی‌های بی‌ترجمه به صف برمی‌گردند — اسلات بعد دوباره ترجمه/ارسال (نقد ۲۱ نوامبر)
        for (const r of newsRetryQueue) queue.push(r);
        // به‌تعویق‌افتاده‌های سقف حجم — ابتدای صف اسلات بعد (خبری حذف نمی‌شود؛ فقط ≤ یک دوره دیرتر)
        for (const d of newsBudget.deferred) queue.push(d);
        // شمارندهٔ سقف روزانهٔ انتشار (ممیزی ۲۷ نوامبر) — فقط مواردِ واقعاً منتشرشدهٔ همین
        // اسلات (mergedItems) می‌شمارد؛ به‌تعویق‌افتاده‌ها و ترجمه‌نشده‌ها در صف می‌مانند
        state.newsDay = { day: newsDayKey, sent: Math.min(CFG.newsDailyMaxItems, newsDaySent + mergedItems.length) };
        state.lastNewsSlotKey = newsSlotKey;
        persistNow(); // بستهٔ خبری ارسال شد — علامت‌ها/اسلات بی‌درنگ ذخیره (ممیزی ۲۵ نوامبر)""",
    """        if (aiText && deliveredIdx.size > 0) markMsg(aiText);
        for (const m of deliveredMerged) markMsg(m.text);
        // صفِ صادقانه: فقط ردیف‌های تحویل‌شده حذف؛ نرسیده‌ها (کارت ناموفق/بی‌خاستگاه/عکس‌ناموفق)
        // می‌مانند و اسلات بعد دوباره — ضدتکرار معناییِ زمان جمع‌بندی تکراری‌ها را می‌گیرد
        const keptQueue = queue.filter((q) => {
          const id = q.ids?.[0];
          return !(id && deliveredFirstIds.has(id));
        });
        queue.length = 0;
        for (const k of keptQueue) queue.push(k);
        // غیرفارسی‌های بی‌ترجمه به صف برمی‌گردند — اسلات بعد دوباره ترجمه/ارسال (نقد ۲۱ نوامبر)
        for (const r of newsRetryQueue) queue.push(r);
        // به‌تعویق‌افتاده‌های سقف حجم — ابتدای صف اسلات بعد (خبری حذف نمی‌شود؛ فقط ≤ یک دوره دیرتر)
        for (const d of newsBudget.deferred) queue.push(d);
        // شمارندهٔ سقف روزانهٔ انتشار (ممیزی ۲۷ نوامبر + ۵ دسامبر) — فقط مواردِ «واقعاً منتشرشده»
        state.newsDay = { day: newsDayKey, sent: Math.min(CFG.newsDailyMaxItems, newsDaySent + deliveredIdx.size) };
        // اسلات فقط وقتی «تمام» می‌شود که همهٔ خطوط مدلِ قابلِ تحویل، تحویل شده باشند —
        // تحویل جزئی یعنی چرخهٔ بعدِ همین اسلات ادامه می‌دهد (همان پنجرهٔ ۳۰دقیقه‌ای)
        if (deliveredIdx.size >= grounded.items.length) state.lastNewsSlotKey = newsSlotKey;
        persistNow(); // بستهٔ خبری ارسال شد — علامت‌ها/اسلات بی‌درنگ ذخیره (ممیزی ۲۵ نوامبر)""", 'B5f honest mark end')

open(P, 'w', encoding='utf-8').write(src)
if fails:
    print('FAILED:', fails); sys.exit(1)
print('OK: part 2 applied')
