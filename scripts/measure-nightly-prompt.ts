// اندازه‌گیری پیام شبانه (۳۱ دسامبر) — چهقدر از سقف ۱۶هزار نویسهٔ pollinations فراتر است؟
import { readFileSync } from 'node:fs';
import { DEFAULT_SYSTEM_NIGHTLY, buildNightlyMemoryBlock, todayPoolSlice, type NightlyAnalysis } from '../bot/nightly';
import { buildHourlyCorpus, mergeSimilarItems, type HourlyItem, type MergedItem } from '../bot/hourly';
import { buildNightlyGeoBlock, todayGeoSlice, type GeoAnalysis } from '../bot/geo';

const state = JSON.parse(readFileSync('/tmp/bale-audit/state.json', 'utf8'));
const todayKey = '2026-12-30';
const archive: any[] = state.dailyPool || [];
const todayItems = todayPoolSlice(archive, todayKey);
const hourlyItems: HourlyItem[] = todayItems.map((it: any) => ({ id: it.id, source: it.source, text: (it.fa || '').trim() || it.text, at: it.at }));
hourlyItems.sort((a, b) => Date.parse(a.at || '') - Date.parse(b.at || ''));
const merged: MergedItem[] = mergeSimilarItems(hourlyItems as any);
const history: NightlyAnalysis[] = state.nightlyAnalyses || [];
const memory = buildNightlyMemoryBlock(history as any);
const geoToday = todayGeoSlice((state.geoAnalyses || []) as GeoAnalysis[], todayKey as any);
const geoBlock = buildNightlyGeoBlock(geoToday as any);
const corpusFull = buildHourlyCorpus(merged as any, 120, 380);
console.log('system prompt:', DEFAULT_SYSTEM_NIGHTLY.length);
console.log('todayItems:', todayItems.length, 'merged:', merged.length);
console.log('memory:', memory.length, 'geoBlock:', geoBlock.length, 'corpus(120×380):', corpusFull.length);
console.log('≈ total user msg:', memory.length + geoBlock.length + corpusFull.length + 200, '≈ system+user:', DEFAULT_SYSTEM_NIGHTLY.length + memory.length + geoBlock.length + corpusFull.length + 200);
for (const [n, cap] of [[120, 380], [60, 300], [40, 260], [30, 220], [25, 200], [20, 180]] as const) {
  console.log(`corpus(${n}×${cap}):`, buildHourlyCorpus(merged as any, n, cap).length);
}
