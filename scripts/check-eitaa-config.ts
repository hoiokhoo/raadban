import { eitaaChatIds, isEitaaMirrorArmed, stripHtmlToPlain } from '../bot/eitaa';

delete process.env.EITAA_CHAT_IDS;
delete process.env.EITAA_CHAT_ID;
const ids = eitaaChatIds();
console.log('chat ids from bot-config.json fallback:', JSON.stringify(ids));
if (ids.length !== 1 || ids[0] !== 'rasaddban') {
  console.error('FAIL: expected ["rasaddban"], got', JSON.stringify(ids));
  process.exit(1);
}
process.env.EITAA_TOKEN = 'bot536416:test';
console.log('armed with token:', isEitaaMirrorArmed());
if (!isEitaaMirrorArmed()) { console.error('FAIL: not armed'); process.exit(1); }
// سکرت محیطی اولویت دارد
process.env.EITAA_CHAT_ID = '@other';
console.log('env overrides file:', JSON.stringify(eitaaChatIds()));
console.log('ALL OK');
