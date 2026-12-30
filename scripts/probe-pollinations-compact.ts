// آزمون زنده: پیام فشردهٔ شبانه به pollinations — ۲۰۰ (نه ۴۱۳)؟ فقط یک درخواست سبک، بدون کلید.
import { readFileSync } from 'node:fs';
import { DEFAULT_SYSTEM_NIGHTLY, buildNightlyMemoryBlock, todayPoolSlice, fitNightlyCompact, COMPACT_NIGHTLY_MEMORY_DAYS, COMPACT_NIGHTLY_MEMORY_CHARS, type NightlyAnalysis } from '../bot/nightly';
import { buildHourlyCorpus, mergeSimilarItems, type HourlyItem, type MergedItem } from '../bot/hourly';
import { importanceScore } from '../bot/news-intake';

const state = JSON.parse(readFileSync('/tmp/bale-audit/state.json', 'utf8'));
const todayKey = '2026-12-30';
const items: HourlyItem[] = todayPoolSlice(state.dailyPool || [], todayKey).map((it: any) => ({ id: it.id, source: it.source, text: (it.fa || '').trim() || it.text, at: it.at }));
items.sort((a, b) => Date.parse(a.at || '') - Date.parse(b.at || ''));
const merged: MergedItem[] = mergeSimilarItems(items as any);
const compactMemory = buildNightlyMemoryBlock((state.nightlyAnalyses || []) as NightlyAnalysis[], COMPACT_NIGHTLY_MEMORY_DAYS, COMPACT_NIGHTLY_MEMORY_CHARS);
const frame = ['تاریخ: چهارشنبه ۹ دی (2026-12-30) — ساعت 22:00', '', 'حافظهٔ روزهای پیشین (به ترتیب زمانی — برای پیوستگی روایت بخوانید):', compactMemory, '', 'تحلیل‌های ۸ساعتهٔ امروز — بخش رصد کانال‌های چپ و راست (منبع تکمیلی برای جامع‌تر شدن گزارش):', '(تحلیل ۸ساعتهٔ امروز موجود نیست)', ''].join('\n');
const headerLen = 'رویدادهای کلیدی امروز (N رویداد برگزیده از M رویداد روز — برش فشرده برای مدل کم‌ظرفیت — هر سطر: شماره — منبع (+n منبع دیگر) — متن):'.length;
const plan = fitNightlyCompact(merged, { systemChars: DEFAULT_SYSTEM_NIGHTLY.length, frameChars: frame.length + headerLen + 2, buildCorpus: buildHourlyCorpus, score: importanceScore });
const user = `${frame}رویدادهای کلیدی امروز (${plan.items.length} رویداد برگزیده از ${merged.length} رویداد روز — برش فشرده برای مدل کم‌ظرفیت — هر سطر: شماره — منبع (+n منبع دیگر) — متن):\n${plan.corpus}`;
console.log('picked', plan.items.length, 'of', merged.length, '| chars system+user =', DEFAULT_SYSTEM_NIGHTLY.length + user.length);

async function probe(label: string, content: string) {
  const t0 = Date.now();
  const res = await fetch('https://text.pollinations.ai/openai/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'openai', messages: [{ role: 'system', content: DEFAULT_SYSTEM_NIGHTLY }, { role: 'user', content }], max_tokens: 120, temperature: 0.2 }),
    signal: AbortSignal.timeout(120_000),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) } as unknown as Response));
  const txt = await res.text().catch(() => '');
  console.log(`${label}: HTTP ${res.status} in ${Date.now() - t0}ms — ${txt.slice(0, 220).replace(/\n/g, ' ')}`);
}
await probe('پیام فشرده', user);
