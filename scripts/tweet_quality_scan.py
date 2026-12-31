import json, re, sys
from datetime import datetime, timezone, timedelta

TEH = timezone(timedelta(hours=3, minutes=30))
now_ms = int(datetime.now(timezone.utc).timestamp() * 1000)

recs = []
with open('/tmp/tweet-audit/send-audit.jsonl') as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        try:
            recs.append(json.loads(line))
        except Exception:
            pass

print(f"total records: {len(recs)}")
print(f"range: {datetime.fromtimestamp(recs[0]['t']/1000, TEH)} .. {datetime.fromtimestamp(recs[-1]['t']/1000, TEH)} (Tehran)")

# last 24h
cutoff = now_ms - 24*3600*1000
recent = [r for r in recs if r.get('t', 0) >= cutoff]
print(f"last 24h: {len(recent)}")

cy = re.compile(r'[\u0400-\u04FF]')  # Cyrillic
cjk = re.compile(r'[\u4E00-\u9FFF\u3040-\u30FF]')

def latin_ratio(s):
    letters = [c for c in s if c.isalpha()]
    if not letters:
        return 0.0
    lat = [c for c in letters if '\u0000' <= c <= '\u024F']
    return len(lat) / len(letters)

issues = {'cyrillic': [], 'latin_heavy': [], 'cjk': [], 'failed': [], 'errors': {}}
for r in recs:
    t = datetime.fromtimestamp(r['t']/1000, TEH).strftime('%m-%d %H:%M')
    x = r.get('x') or ''
    ok = r.get('ok')
    if not ok:
        issues['failed'].append((t, r.get('m'), (r.get('x') or r.get('e') or '')[:120]))
    e = r.get('e') or ''
    if e:
        key = e[:60]
        issues['errors'][key] = issues['errors'].get(key, 0) + 1
    if cy.search(x):
        issues['cyrillic'].append((t, r.get('m'), x))
    if cjk.search(x):
        issues['cjk'].append((t, r.get('m'), x))
    # split sentences by Persian sentence enders
    sents = re.split(r'[.!؟?\n]', x)
    for s in sents:
        if s.strip() and latin_ratio(s) > 0.7 and len(s.strip()) > 25:
            issues['latin_heavy'].append((t, r.get('m'), s.strip()[:200]))
            break

print("\n=== CYRILLIC (Russian) in captions ===", len(issues['cyrillic']))
for t, m, x in issues['cyrillic'][:10]:
    print(f"[{t}] {m}: {x[:220]}")

print("\n=== LATIN-HEAVY sentences ===", len(issues['latin_heavy']))
for t, m, s in issues['latin_heavy'][:15]:
    print(f"[{t}] {m}: {s}")

print("\n=== CJK ===", len(issues['cjk']))
for t, m, x in issues['cjk'][:5]:
    print(f"[{t}] {m}: {x[:200]}")

print("\n=== ERROR kinds ===")
for k, v in sorted(issues['errors'].items(), key=lambda kv: -kv[1]):
    print(f"{v:4d}  {k}")

print("\n=== FAILED sends (last 24h sample) ===")
f24 = [f for f in issues['failed'] if True]
print("total failed:", len(failed := issues['failed']))
for f in failed[-15:]:
    print(f"[{f[0]}] {f[1]}: {f[2]}")

# distribution of methods
from collections import Counter
print("\n=== method counts (24h) ===", Counter(r.get('m') for r in recent))
