#!/bin/bash
# Push a local branch of the raadban clone to the fork (hoiokhoo12/raadban).
# Usage: dec28-push-branch.sh <local-branch> <remote-branch>
# Token is read from /home/z/my-project/.git/config and never printed.
set -uo pipefail
CFG=/home/z/my-project/.git/config
CLONE=/home/z/my-project/raadban
FORK_HOST="github.com/hoiokhoo12/raadban.git"
LOCAL_BRANCH="${1:?local branch required}"
REMOTE_BRANCH="${2:-$1}"

TOKEN=$(python3 - "$CFG" <<'PY'
import configparser, re, sys
c = configparser.ConfigParser()
c.read(sys.argv[1])
url = None
for sect in c.sections():
    if 'remote' in sect and 'fork' in sect:
        url = c.get(sect, 'url', fallback=None)
if not url:
    sys.exit(0)
m = re.search(r'://([^:]+):([^@]+)@', url)
if m:
    print(m.group(2), end='')
PY
)
if [ -z "$TOKEN" ]; then echo "NO_TOKEN_FOUND"; exit 1; fi

AUTH="https://hoiokhoo12:${TOKEN}@${FORK_HOST}"
cd "$CLONE" || exit 1
OUT=$(git push -u "$AUTH" "+refs/heads/${LOCAL_BRANCH}:refs/heads/${REMOTE_BRANCH}" 2>&1); RC=$?
echo "$OUT" | sed "s#${TOKEN}#***#g" | sed 's/ghp_[A-Za-z0-9]*/ghp_***/g'
echo "push rc=$RC"
exit $RC
