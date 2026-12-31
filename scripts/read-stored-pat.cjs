// Read stored github_pat from app DB (encrypted), decrypt, test against GitHub API.
// NEVER prints the token itself — only validity.
const crypto = require('node:crypto');
const { writeFileSync } = require('node:fs');
let Database;
try { Database = require('node:sqlite').DatabaseSync; } catch (e) { console.log('node:sqlite unavailable'); process.exit(3); }

function getSecretKey() {
  const secret = process.env.SECRET_KEY || process.env.NEXTAUTH_SECRET || 'khabar-rasi-default-dev-secret-change-me';
  return crypto.scryptSync(secret, 'khabar-rasi-salt-v1', 32);
}
function decrypt(payload) {
  try {
    const parts = payload.split(':');
    if (parts.length !== 3) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getSecretKey(), Buffer.from(parts[0], 'hex'));
    decipher.setAuthTag(Buffer.from(parts[1], 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(parts[2], 'hex')), decipher.final()]).toString('utf8');
  } catch (e) { return null; }
}

(async () => {
  const db = new Database('/home/z/my-project/db/custom.db');
  try {
    const row = db.prepare("SELECT key, value FROM Setting WHERE key='github_pat'").get();
    if (!row) { console.log('NO github_pat setting in DB'); process.exit(1); }
    const token = decrypt(row.value);
    if (!token) { console.log('DECRYPT FAILED'); process.exit(2); }
    console.log('token decrypted, length:', token.length, 'prefix:', token.slice(0, 3));
    const res = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token, 'User-Agent': 'raadban-sync' } });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      console.log('GITHUB API: VALID — login:', data.login);
      const r2 = await fetch('https://api.github.com/repos/hoiokhoo/raadban', { headers: { Authorization: 'Bearer ' + token, 'User-Agent': 'raadban-sync' } });
      console.log('repo access status:', r2.status);
    } else {
      console.log('GITHUB API: INVALID —', res.status, data.message);
    }
    writeFileSync('/tmp/.ghpat', token + '\n', { mode: 0o600 });
    console.log('token cached to /tmp/.ghpat (mode 600) for push step');
  } finally { db.close(); }
})();
