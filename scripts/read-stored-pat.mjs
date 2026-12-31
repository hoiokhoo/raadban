// Read stored github_pat from app DB (encrypted), decrypt, test against GitHub API.
// NEVER prints the token itself — only validity + masked prefix/suffix.
import { Database } from 'node:sqlite';
import crypto from 'node:crypto';

function getSecretKey(): Buffer {
  const secret = process.env.SECRET_KEY || process.env.NEXTAUTH_SECRET || 'khabar-rasi-default-dev-secret-change-me';
  return crypto.scryptSync(secret, 'khabar-rasi-salt-v1', 32);
}
function decrypt(payload: string): string | null {
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getSecretKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
  } catch { return null; }
}

const db = new Database({ connection: { fileName: '/home/z/my-project/db/custom.db' } });
try {
  const row = db.prepare("SELECT key, value FROM Setting WHERE key='github_pat'").get() as { key: string; value: string } | undefined;
  if (!row) { console.log('NO github_pat setting in DB'); process.exit(1); }
  const token = decrypt(row.value);
  if (!token) { console.log('DECRYPT FAILED'); process.exit(2); }
  console.log('token decrypted, length:', token.length, 'prefix:', token.slice(0, 4), '...');
  // test against GitHub API
  const res = await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'raadban-sync' } });
  const data: any = await res.json().catch(() => ({}));
  if (res.ok) {
    console.log('GITHUB API: VALID — login:', data.login);
    // check scopes by trying repo read of hoiokhoo/raadban
    const r2 = await fetch('https://api.github.com/repos/hoiokhoo/raadban', { headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'raadban-sync' } });
    console.log('repo access:', r2.status, r2.ok ? 'OK' : 'DENIED');
  } else {
    console.log('GITHUB API: INVALID —', res.status, data.message);
  }
  // store to a temp env file for next step (never printed)
  const { writeFileSync, chmodSync } = await import('node:fs');
  writeFileSync('/tmp/.ghpat', token + '\n', { mode: 0o600 });
} finally {
  db.close();
}
