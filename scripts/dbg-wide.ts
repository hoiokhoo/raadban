// ابزار آزمون مسیر جست‌وجوی گسترده — نردبان تخریب پرس‌وجو + تطبیق نهایی
import { buildSearchQuery, googleNewsSearchUrl, parseGoogleNewsXml, hitMatchesStory, storyTitleOf } from '../bot/research';
import { importanceScore } from '../bot/news-intake';
import { fetchAllSources, type BotSource } from '../bot/bot';

const srcs = (JSON.parse(await Bun.file('/home/z/my-project/bot/sources.json').text()) as BotSource[]).slice(0, 30);
const { items } = await fetchAllSources(srcs);
const now = Date.now();
const stampd = items.filter((it) => it.publishedAt && it.publishedAt.getTime() >= now - 48 * 3600_000 && (it.content || '').length >= 40);
const scored = stampd.map((it) => ({ s: it, imp: importanceScore(it.content) })).sort((a, b) => b.imp - a.imp).slice(0, 4);
for (const { s, imp } of scored) {
  const title = storyTitleOf(s.content);
  let q = buildSearchQuery(title);
  const terms = q.split(' ');
  const attempts = [q];
  if (terms.length > 2) attempts.push(terms.slice(0, 2).join(' '));
  if (terms.length > 1) attempts.push(terms[0]);
  console.log('---');
  console.log('IMP', imp, '| SRC', s.sourceName);
  console.log('TITLE:', title.slice(0, 110));
  let hits: ReturnType<typeof parseGoogleNewsXml> = [];
  for (const attempt of attempts) {
    const lang = /^[a-z]/.test(attempt.split(' ')[0]) ? 'en' : 'fa';
    const res = await fetch(googleNewsSearchUrl(attempt, lang), { redirect: 'follow' });
    const xml = await res.text();
    hits = parseGoogleNewsXml(xml, 30);
    console.log(`  try [${attempt}] -> ${hits.length} items`);
    if (hits.length > 0) break;
  }
  const story = { key: 'x', title, firstSource: '', firstAt: s.publishedAt!.toISOString(), viaAttribution: null, seenIn: [], international: true, multi: false, importance: imp, firstSeenAt: '', lastSeenAt: new Date().toISOString() };
  let matched = 0;
  for (const h of hits.slice(0, 12)) {
    const m = hitMatchesStory(h, story);
    if (m) matched++;
    console.log('   ', m ? '✅' : '❌', h.domain, '|', h.title.slice(0, 60));
  }
  console.log('MATCHED:', matched);
}
