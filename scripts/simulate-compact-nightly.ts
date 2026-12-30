// شبیهسازی برش فشردهٔ شبانه با دادهٔ واقعی ۳۰ دسامبر (state.json از bot-state)
import { readFileSync } from 'node:fs';
import { DEFAULT_SYSTEM_NIGHTLY, buildNightlyMemoryBlock, todayPoolSlice, fitNightlyCompact, COMPACT_NIGHTLY_MEMORY_DAYS, COMPACT_NIGHTLY_MEMORY_CHARS, type NightlyAnalysis } from '../bot/nightly';
import { buildHourlyCorpus, mergeSimilarItems, type HourlyItem, type MergedItem } from '../bot/hourly';
import { importanceScore } from '../bot/news-intake';

const state = JSON.parse(readFileSync('/tmp/bale-audit/state.json', 'utf8'));
const todayKey = '2026-12-30';
const archive: any[] = state.dailyPool || [];
const todayItems = todayPoolSlice(archive, todayKey);
const items: HourlyItem[] = todayItems.map((it: any) => ({ id: it.id, source: it.source, text: (it.fa || '').trim() || it.text, at: it.at }));
items.sort((a, b) => Date.parse(a.at || '') - Date.parse(b.at || ''));
const merged: MergedItem[] = mergeSimilarItems(items as any);
const history: NightlyAnalysis[] = state.nightlyAnalyses || [];
const compactMemory = buildNightlyMemoryBlock(history, COMPACT_NIGHTLY_MEMORY_DAYS, COMPACT_NIGHTLY_MEMORY_CHARS);
const geoBlock = '(بدون تحلیل ۸ساعتهٔ امروز)';
const frame = ['تاریخ: چهارشنبه ۹ دی (2026-12-30) — ساعت 22:00', '', 'حافظهٔ روزهای پیشین:', compactMemory, '', 'تحلیلهای ۸ساعتهٔ امروز:', geoBlock, '', 'رویدادهای کلیدی امروز (N رویداد برگزیده از M رویداد روز):', ''].join('\n');
const plan = fitNightlyCompact(merged, { systemChars: DEFAULT_SYSTEM_NIGHTLY.length, frameChars: frame.length, buildCorpus: buildHourlyCorpus, score: importanceScore });
console.log({ merged: merged.length, budget: plan.budget, picked: plan.items.length, dropped: plan.dropped, usable: plan.usable, corpusChars: plan.corpus.length, totalMsg: DEFAULT_SYSTEM_NIGHTLY.length + frame.length + plan.corpus.length });
console.log('compact memory chars:', compactMemory.length);
console.log('top scores:', plan.items.slice(0, 3).map((x) => importanceScore(x.text)));
console.log('corpus head:\n' + plan.corpus.slice(0, 600));
