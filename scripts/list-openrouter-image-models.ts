import { writeFileSync } from 'node:fs';
const key = process.env.OPENROUTER_API_KEY || '';
const res = await fetch('https://openrouter.ai/api/v1/images/models', {
  headers: { Authorization: `Bearer ${key}` },
}).catch((e) => null);
if (!res) { console.error('fetch failed'); process.exit(2); }
const text = await res.text();
console.log('status', res.status, 'len', text.length);
const json = JSON.parse(text);
const models = json.data || json.models || json;
const rows = (Array.isArray(models) ? models : []).map((m: any) => ({
  id: m.id || m.slug || m.name,
  pricing: m.pricing || m.price || m.cost,
  ratios: m.aspect_ratios || m.image_config?.aspect_ratios || m.supported_parameters,
}));
console.log(JSON.stringify(rows.slice(0, 120), null, 1));
writeFileSync('test-out/openrouter-image-models.json', JSON.stringify(rows, null, 2));
