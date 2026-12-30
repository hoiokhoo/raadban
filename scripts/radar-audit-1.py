import json, datetime, collections, sys

TZ = datetime.timezone(datetime.timedelta(hours=3, minutes=30))  # Tehran

def fa2en(s):
    return s.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹', '0123456789'))

rows = []
with open('/tmp/bale-audit/send-audit.jsonl', encoding='utf-8') as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except Exception:
            pass

def fmt(t):
    return datetime.datetime.fromtimestamp(t / 1000, TZ).strftime('%m-%d %H:%M')

ts = [r['t'] for r in rows if 't' in r]
print('records:', len(rows))
print('range:', fmt(min(ts)), '->', fmt(max(ts)))
now_ms = max(ts)
cut24 = now_ms - 24 * 3600 * 1000
cut48 = now_ms - 48 * 3600 * 1000

# method counts by window
for label, cut in (('24h', cut24), ('48h', cut48)):
    sub = [r for r in rows if r.get('t', 0) >= cut]
    mc = collections.Counter(r.get('m') for r in sub)
    ok = collections.Counter((r.get('m'), bool(r.get('ok'))) for r in sub)
    print(f'\n== {label}: {len(sub)} sends')
    for (m, o), n in sorted(ok.items(), key=lambda x: -x[1]):
        print(f'  {m:22s} ok={o!s:5s} {n}')

# error summary last 24h
sub24 = [r for r in rows if r.get('t', 0) >= cut24]
errs = collections.Counter((r.get('e') or '')[:90] for r in sub24 if not r.get('ok'))
print('\n== errors 24h')
for e, n in errs.most_common(15):
    print(f'  {n:4d}  {e}')

# radar-related
print('\n== radar-related records (all time)')
radar = []
for r in rows:
    x = r.get('x') or ''
    cap = r.get('cap') or r.get('caption') or ''
    if any(k in (x + cap) for k in ('رادار', 'RainViewer', 'GIBS', 'GPM', 'بارش', 'پیش‌بینی')):
        radar.append(r)
for r in radar:
    print(fmt(r['t']), r.get('m'), 'ok=', r.get('ok'), '|', (r.get('x') or r.get('cap') or '')[:100], '| err=', (r.get('e') or '')[:60])

# animations / gifs
print('\n== sendAnimation/sendGif/sendDocument records')
for r in rows:
    if r.get('m') in ('sendAnimation', 'sendGif', 'sendDocument', 'sendVideo', 'sendVoice'):
        print(fmt(r['t']), r.get('m'), 'ok=', r.get('ok'), '|', (r.get('x') or r.get('cap') or '')[:80], '| err=', (r.get('e') or '')[:50])

# hourly send histogram 48h
print('\n== hourly histogram 48h (hour, count, failures)')
hist = collections.defaultdict(lambda: [0, 0])
for r in rows:
    if r.get('t', 0) >= cut48:
        h = datetime.datetime.fromtimestamp(r['t'] / 1000, TZ).strftime('%m-%d %H')
        hist[h][0] += 1
        if not r.get('ok'):
            hist[h][1] += 1
for h in sorted(hist):
    print(f'  {h}h  {hist[h][0]:4d} sends  {hist[h][1]:3d} fail')
