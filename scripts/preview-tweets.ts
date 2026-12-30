/**
 * پیش‌نمایش دیداری قالب تازهٔ بستهٔ توییت — خواستهٔ کاربر (۱۳ نوامبر ۲۰۲۶):
 * «متن توییت / نام شخص (مسئولیت) : متن فارسی روان توییت»
 * همان تابع واقعی buildTweetBundleChunks + نگاشت واقعی bot/tweets.json؛
 * فقط متنِ توییت‌ها نمونه است (چندلته در محیط آزمایشی خطای ۴۲۹ می‌دهد).
 * خروجی: download/preview/html/tweets.html → PNG با اسکرین‌شات.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readTweetAccounts, tweetAuthorDisplay } from '../bot/bot';
import { buildTweetBundleChunks, type TweetAuthorInfo, type BundleItem } from '../bot/bundle';

// نگاشت نویسندگان — همان کد bot.ts
const accounts = readTweetAccounts('bot/tweets.json');
const authors: Record<string, TweetAuthorInfo> = {};
for (const a of accounts) {
  if (!a.fa) continue;
  const info = { fa: a.fa, role: a.role };
  authors[a.fa.toLowerCase()] = info;
  if (a.name) authors[a.name.toLowerCase()] = info;
  authors[a.handle.toLowerCase()] = info;
}
console.log(`حساب‌ها: ${accounts.length} — همه نام فارسی/مسئولیت دارند: ${accounts.every((a) => a.fa && a.role)}`);
console.log(`نمونه برچسب: ${tweetAuthorDisplay(accounts[0])}`);

// آیتم‌های نمونه — قرارداد واقعی صف: text = ترجمهٔ فارسی، orig = متن اصلی، source = برچسب نویسنده
const items: BundleItem[] = [
  {
    kind: 'tweet',
    text: 'دولت آمریکا تازه مجوزهای اعزام نیروهای بیشتر به منطقه را صادر کرد. صلح از راه قدرت است.',
    orig: 'We have just authorized the deployment of additional forces to the region. Peace through strength.',
    source: tweetAuthorDisplay(accounts[0]),
    ids: ['tw-sample-1'],
    titleKeys: [],
    titleTexts: [],
    queuedAt: '2026-11-13T09:10:00Z',
  },
  {
    kind: 'tweet',
    text: 'اگر غنی‌سازی ادامه یابد، ایران پیامدهای سنگینی خواهد دید. همهٔ گزینه‌ها روی میز است.',
    orig: 'If enrichment continues, Iran will face severe consequences. All options remain on the table.',
    source: 'مارکو روبیو (وزیر خارجه آمریکا)',
    ids: ['tw-sample-2'],
    titleKeys: [],
    titleTexts: [],
    queuedAt: '2026-11-13T09:14:00Z',
  },
  {
    kind: 'tweet',
    text: 'اگر غنی‌سازی ادامه یابد، ایران پیامدهای سنگینی خواهد دید. همهٔ گزینه‌ها روی میز است.',
    orig: 'Iran will face severe consequences if enrichment continues. Every option is on the table.',
    source: 'لیندسی گراهام (سناتور آمریکایی)',
    ids: ['tw-sample-3'],
    titleKeys: [],
    titleTexts: [],
    queuedAt: '2026-11-13T09:16:00Z',
  },
  {
    kind: 'tweet',
    text: 'گروک ۵ تقریباً آماده است. همه را شگفت‌زده خواهد کرد.',
    orig: 'Grok 5 is almost ready. It will surprise everyone.',
    source: 'ایلان ماسک (مدیرعامل تسلا و اسپیس‌ایکس)',
    ids: ['tw-sample-4'],
    titleKeys: [],
    titleTexts: [],
    queuedAt: '2026-11-13T09:20:00Z',
  },
].map((q) => q as BundleItem);

const bundle = buildTweetBundleChunks(
  items.map((q) => ({ id: q.ids[0], source: q.source || '', text: q.text, orig: q.orig, at: q.queuedAt })),
  { maxLen: 3300, authors },
);
console.log(`بسته: ${bundle.merged.length} رویداد پس از تجمیع، ${bundle.chunks.length} پیام`);
const chunk = bundle.chunks[0];
console.log('--- متن پیام ---');
console.log(chunk);

// HTML پیش‌نمایش — همان سبک پیش‌نمایش‌های پیشین (فونت وزیرمتن از پوشهٔ html)
const body = chunk.replace(/\n/g, '<br>');
const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<style>
  @font-face { font-family: 'Vazirmatn'; src: url('vazirmatn-arabic-400-normal.woff2') format('woff2'); font-weight: 400; }
  @font-face { font-family: 'Vazirmatn'; src: url('vazirmatn-arabic-500-normal.woff2') format('woff2'); font-weight: 500; }
  @font-face { font-family: 'Vazirmatn'; src: url('vazirmatn-arabic-700-normal.woff2') format('woff2'); font-weight: 700; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Vazirmatn', 'Tahoma', sans-serif;
    background: linear-gradient(160deg, #e8e3d9 0%, #dfe6e0 55%, #e6e9e4 100%);
    padding: 0 0 28px 0; width: 720px;
  }
  .pagehead { background: #173d33; color: #fff; padding: 14px 24px 12px; }
  .pagehead h1 { font-size: 17px; font-weight: 700; }
  .pagehead .sub { font-size: 12px; opacity: .75; margin-top: 3px; }
  .chat { padding: 18px 20px 6px; }
  .chan { display: flex; align-items: center; gap: 12px; background: #134d40; padding: 10px 18px; color: #fff; }
  .chan .avatar { width: 44px; height: 44px; border-radius: 50%; background: linear-gradient(135deg,#0e7a5f,#0a5c48); display: flex; align-items: center; justify-content: center; font-size: 21px; font-weight: 700; color: #ffd75e; }
  .chan .t { font-size: 15.5px; font-weight: 700; }
  .chan .s { font-size: 11.5px; opacity: .8; margin-top: 2px; }
  .bubble {
    background: #fff; border-radius: 14px 14px 4px 14px; padding: 14px 18px 10px;
    margin: 14px 6px 0 auto; max-width: 660px; width: calc(100% - 40px);
    box-shadow: 0 1px 2px rgba(0,0,0,.18); font-size: 14.5px; line-height: 2.05; color: #1c1c1c;
    overflow-wrap: break-word;
  }
  .meta { text-align: left; color: #8a97a0; font-size: 11px; margin-top: 6px; }
  .note {
    margin: 16px 20px 0; background: #fff8e6; border: 1px solid #eedc9a; border-radius: 10px;
    padding: 10px 14px; font-size: 12.5px; line-height: 1.9; color: #6b5518;
  }
</style>
</head>
<body>
  <div class="pagehead">
    <h1>بستهٔ توییت‌ها — قالب جدید</h1>
    <div class="sub">قالب خواسته‌شده: «متن توییت» در خط نخست، سپس «نام شخص (مسئولیت): متن فارسی روان»</div>
  </div>
  <div class="chat">
    <div class="chan">
      <div class="avatar">ر</div>
      <div>
        <div class="t">رصدبان 📡</div>
        <div class="s">کانال خبری‌ـ‌تحلیلی • پیام‌رسان بله</div>
      </div>
    </div>
    <div class="bubble">${body}
      <div class="meta">۱۲:۰۱</div>
    </div>
  </div>
  <div class="note">⚠️ متنِ توییت‌ها نمونه است (چندلته در محیط آزمایشی در دسترس نیست) — اما چیدمان، نام‌ها و مسئولیت‌ها دقیقاً همان خروجی واقعی کد ربات با bot/tweets.json است.</div>
</body>
</html>`;
writeFileSync('/home/z/my-project/download/preview/html/tweets.html', html, 'utf8');
console.log('HTML → download/preview/html/tweets.html');
