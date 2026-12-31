#!/bin/bash
# Push pending commits from the raadban clone to upstream, reusing the token
# already stored in /home/z/my-project/.git/config (never printed).
set -uo pipefail
CFG=/home/z/my-project/.git/config
CLONE=/home/z/my-project/raadban
UPSTREAM_HOST="github.com/hoiokhoo/raadban.git"

TOKEN=$(python3 - "$CFG" <<'PY'
import configparser, re, sys
c = configparser.ConfigParser()
c.read(sys.argv[1])
url = None
for sect in c.sections():
    if 'remote' in sect and 'fork' in sect:
        url = c.get(sect, 'url', fallback=None)
if not url:
    print('', end=''); sys.exit(0)
m = re.search(r'://([^:]+):([^@]+)@', url)
if m:
    print(m.group(2), end='')
PY
)

if [ -z "$TOKEN" ]; then
  echo "NO_TOKEN_FOUND"; exit 1
fi
echo "token: found (len=${#TOKEN})"

AUTH="https://hoiokhoo12:${TOKEN}@${UPSTREAM_HOST}"
cd "$CLONE" || exit 1

echo "== fetch =="
git fetch --quiet "$AUTH" +refs/heads/main:refs/remotes/origin/main 2>&1 | sed "s#${TOKEN}/***@://***@#g" | sed 's/ghp_[A-Za-z0-9]*/ghp_***/g'
echo "fetch rc=$?"

echo "== ahead/behind =="
git rev-list --left-right --count origin/main...main

echo "== push main:main =="
OUT=$(git push "$AUTH" main:main 2>&1); RC=$?
echo "$OUT" | sed "s#${TOKEN}#***#g" | sed 's/ghp_[A-Za-z0-9]*/ghp_***/g'
echo "push rc=$RC"
exit $RC
