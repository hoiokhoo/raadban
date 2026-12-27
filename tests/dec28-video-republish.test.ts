/**
 * آزمونهای ۲۸ دسامبر ۲۰۲۶ — بازنشر ویدیوی خودِ خبر (خواستهٔ کاربر):
 * «الان فقط عکسها و متن های خبری زیرشون داخل کانال بازنشر میشن، میخوام برای فیلم و
 *  کلیپهای خبری هم قابلیت بازنشر باشه از کانال ها یا سایتهای خبری»
 *
 * پوشش:
 *  ۱) پست ویدیویی تلگرام (t.me/s/) — mp4 مستقیم CDN برای ویدیوی کوچک؛ بندانگشتی+مدت+
 *     نشانهٔ بزرگ برای «Media is too big» (نمونهٔ واقعی presstv/220712).
 *  ۲) فید RSS — enclosure/media:content ویدیویی (هم‌الگوی عکس).
 *  ۳) صفحهٔ خبر سایت — og:video مستقیم + امبد آپارات + پوستر og:image.
 *  ۴) آپارات — parseAparatSize (کیلوبایت/مگابایت) + pickAparatProfile زیر سقف +
 *     resolveAparatVideo با fetch ساختگی (شکل واقعی پاسخ API، هش wzmk9vx).
 *  ۵) گیت جست‌وجوی صفحهٔ خبر (shouldProbeArticleForVideo) — بی‌عکس و سرشت ویدیویی.
 *  ۶) videoOf — نگاشت BotItem → شیء ارسال؛ پل «تماشا» = url خود آیتم.
 *  ۷) parseVideoDurationText — «2:04» → ۱۲۴؛ «1:02:03» → ۳۷۲۳.
 *  ۸) sendBaleVideoBytes با fetch ساختگی — فرم multipart به sendVideo + ثبت ممیزی +
 *     پل ریزشِ thumb؛ fetchVideoBytes با سقف (پیش‌بررسی content-length).
 */
import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import {
  extractItemVideo, parseTelegramVideo, parseVideoDurationText, shouldProbeArticleForVideo,
  extractArticleVideo, parseAparatSize, pickAparatProfile, resolveAparatVideo, fetchArticleVideo,
} from '../bot/video-extract';
import { parseTelegramPage, videoOf, fetchVideoBytes, sendBaleVideoBytes, recordSendAudit, drainSendAudit, type ParsedTgPost } from '../bot/bot';

const realFetch = globalThis.fetch;
const ENV = { ...process.env };

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...ENV };
  drainSendAudit();
});

// ── ۱ — پست ویدیویی تلگرام ─────────────────────────────────────────────

/** بلوک واقعی پست ویدیویی کوچک — presstv/220712 (۲۷ دسامبر، فشرده) */
const tgSmallVideoBlock = `<div class="tgme_widget_message text_not_supported_wrap" data-post="presstv/220712">
<a class="tgme_widget_message_video_player js-message_video_player" href="https://t.me/presstv/220712"><i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn4.telesco.pe/file/THUMB123')"></i>
<div class="tgme_widget_message_video_wrap" style="width:1280px;padding-top:56.25%"></div>
<div class="message_video_play js-message_video_play"></div>
<time class="message_video_duration js-message_video_duration">2:04</time>
<video src="https://cdn4.telesco.pe/file/435ce3612d.mp4?token=AbCdEf123" class="tgme_widget_message_video js-message_video" width="100%" height="100%"></video>
<div class="tgme_widget_message_text js-message_text" dir="auto">متن خبر ویدیویی — <b>تیتر</b> پست تلگرامی</div>
</div>`;

/** پست ویدیویی بزرگ — تگ ویدیو ندارد و نشان «Media is too big» دارد (نمونهٔ واقعی) */
const tgBigVideoBlock = `<div class="tgme_widget_message text_not_supported_wrap" data-post="presstv/220705">
<a class="tgme_widget_message_video_player not_supported js-message_video_player" href="https://t.me/presstv/220705"><i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn4.telesco.pe/file/BIGTHUMB')"></i>
<div class="tgme_widget_message_video_wrap" style="width:1280px;padding-top:56.25%"></div>
<div class="message_video_play js-message_video_play"></div>
<time class="message_video_duration js-message_video_duration">0:55</time>
<div class="message_media_not_supported_wrap"><div class="message_media_not_supported"><div class="message_media_not_supported_label">Media is too big</div><span class="message_media_view_in_telegram">VIEW IN TELEGRAM</span></div></div></a>
<div class="tgme_widget_message_text js-message_text" dir="auto">متن خبر ویدیوی بزرگ</div>
</div>`;

describe('۲۸ دسامبر — پست ویدیویی تلگرام (mp4 مستقیم / بزرگ)', () => {
  test('ویدیوی کوچک: mp4 مستقیم CDN + بندانگشتی + مدت ۲:۰۴ → ۱۲۴ ثانیه', () => {
    const v = parseTelegramVideo(tgSmallVideoBlock);
    expect(v.videoUrl).toBe('https://cdn4.telesco.pe/file/435ce3612d.mp4?token=AbCdEf123');
    expect(v.videoThumbUrl).toBe('https://cdn4.telesco.pe/file/THUMB123');
    expect(v.videoDurationSec).toBe(124);
    expect(v.videoTooBig).toBeUndefined();
  });

  test('ویدیوی بزرگ (Media is too big): بدون videoUrl + نشانهٔ بزرگ + بندانگشتی و مدت', () => {
    const v = parseTelegramVideo(tgBigVideoBlock);
    expect(v.videoUrl).toBeUndefined();
    expect(v.videoTooBig).toBe(true);
    expect(v.videoThumbUrl).toBe('https://cdn4.telesco.pe/file/BIGTHUMB');
    expect(v.videoDurationSec).toBe(55);
  });

  test('parseTelegramPage: فیلدهای ویدیو روی ParsedTgPost می‌نشینند (پست کوچک و بزرگ)', () => {
    const posts: ParsedTgPost[] = parseTelegramPage(tgSmallVideoBlock + tgBigVideoBlock);
    expect(posts.length).toBe(2);
    expect(posts[0]?.videoUrl).toBe('https://cdn4.telesco.pe/file/435ce3612d.mp4?token=AbCdEf123');
    expect(posts[0]?.videoThumbUrl).toBe('https://cdn4.telesco.pe/file/THUMB123');
    expect(posts[0]?.videoDurationSec).toBe(124);
    expect(posts[1]?.videoTooBig).toBe(true);
    expect(posts[1]?.videoUrl).toBeUndefined();
    expect(posts[1]?.videoThumbUrl).toBe('https://cdn4.telesco.pe/file/BIGTHUMB');
  });

  test('پست متنی عادی: هیچ فیلد ویدیویی نمی‌گیرد', () => {
    const posts = parseTelegramPage(`<div class="tgme_widget_message text_not_supported_wrap" data-post="presstv/1"><div class="tgme_widget_message_text">متن عادی خبر بدون هیچ مدیا</div></div>`);
    expect(posts[0]?.videoUrl).toBeUndefined();
    expect(posts[0]?.videoTooBig).toBeUndefined();
    expect(posts[0]?.videoThumbUrl).toBeUndefined();
  });
});

// ── ۲ — فید RSS ────────────────────────────────────────────────────────

describe('۲۸ دسامبر — فید RSS (enclosure ویدیویی)', () => {
  test('enclosure type=video/mp4 استخراج می‌شود', () => {
    const item = `<item><title>ویدیو خبری</title><link>https://example.com/news/1</link>
<enclosure url="https://cdn.example.com/clip.mp4" type="video/mp4" length="4200000"/></item>`;
    expect(extractItemVideo(item)).toBe('https://cdn.example.com/clip.mp4');
  });

  test('media:content با medium=video استخراج می‌شود؛ &amp; هوانسایی', () => {
    const item = `<item><title>x</title><media:content url="https://v.example.com/file.mp4?x=1&amp;y=2" medium="video" type="video/mp4"/></item>`;
    expect(extractItemVideo(item)).toBe('https://v.example.com/file.mp4?x=1&y=2');
  });

  test('enclosure عکس و نشانی mp3 → ویدیو نیست', () => {
    expect(extractItemVideo(`<item><enclosure url="https://x.com/i.jpg" type="image/jpeg"/></item>`)).toBeUndefined();
    expect(extractItemVideo(`<item><enclosure url="https://x.com/a.mp3" type="audio/mpeg"/></item>`)).toBeUndefined();
    expect(extractItemVideo(`<item><title>بدون مدیا</title></item>`)).toBeUndefined();
  });
});

// ── ۳ — صفحهٔ خبر سایت ─────────────────────────────────────────────────

describe('۲۸ دسامبر — صفحهٔ خبر سایت (og:video / امبد آپارات / پوستر)', () => {
  test('og:video مستقیم + og:image پوستر', () => {
    const html = `<html><head>
<meta property="og:video:secure_url" content="https://cdn.site.com/media/report.mp4">
<meta property="og:image" content="https://cdn.site.com/img/cover.jpg">
</head><body>متن خبر</body></html>`;
    const r = extractArticleVideo(html);
    expect(r.directUrl).toBe('https://cdn.site.com/media/report.mp4');
    expect(r.posterUrl).toBe('https://cdn.site.com/img/cover.jpg');
    expect(r.aparatHash).toBeUndefined();
  });

  test('امبد آپارات (iframe embed) + پوستر؛ بدون og:video', () => {
    const html = `<html><body><h1>تماشا | کلیپ خبری</h1>
<iframe src="https://www.aparat.com/embed/wzmk9vx" allowfullscreen></iframe>
<img src="https://cdn.site.com/pic.jpg"></body></html>`;
    const r = extractArticleVideo(html);
    expect(r.aparatHash).toBe('wzmk9vx');
    expect(r.directUrl).toBeUndefined();
  });

  test('لینک aparat.com/v/{hash} هم هش می‌دهد', () => {
    const r = extractArticleVideo(`<a href="https://www.aparat.com/v/o2S98">تماشا</a>`);
    expect(r.aparatHash).toBe('o2S98');
  });

  test('گیت جست‌وجو: بی‌عکس با کلیدواژهٔ ویدیویی → بله؛ عکس‌دار → نه؛ بی‌سرشت ویدیویی → نه', () => {
    expect(shouldProbeArticleForVideo('تماشا | ویدیو', 'کلیپ تصویری', false)).toBe(true);
    expect(shouldProbeArticleForVideo('ویدیو کامل', 'گزارش', true)).toBe(false);
    expect(shouldProbeArticleForVideo('نشست شورای وزیران', 'گزارش متن', false)).toBe(false);
  });
});

// ── ۴ — آپارات ────────────────────────────────────────────────────────

describe('۲۸ دسامبر — آپارات (اندازه/کیفیت/حل API)', () => {
  test('parseAparatSize: کیلوبایت/مگابایت/گیگابایت/MB + شکل نامعتبر', () => {
    expect(parseAparatSize('595 کیلوبایت')).toBe(595 * 1024);
    expect(parseAparatSize('1.2 مگابایت')).toBe(Math.round(1.2 * 1024 * 1024));
    expect(parseAparatSize('2 گیگابایت')).toBe(2 * 1024 * 1024 * 1024);
    expect(parseAparatSize('15 MB')).toBe(15 * 1024 * 1024);
    expect(parseAparatSize('')).toBeUndefined();
    expect(parseAparatSize('نامشخص')).toBeUndefined();
  });

  const links = [
    { text: 'با کیفیت 144p', size: '595 کیلوبایت', profile: '144p', urls: ['https://cdn.aparat.com/v-144p.mp4?sig=1'] },
    { text: 'با کیفیت 240p', size: '1.2 مگابایت', profile: '240p', urls: ['https://cdn.aparat.com/v-240p.mp4?sig=1'] },
    { text: 'با کیفیت 480p', size: '3.1 مگابایت', profile: '480p', urls: ['https://cdn.aparat.com/v-480p.mp4?sig=1'] },
    { text: 'با کیفیت 720p', size: '9 مگابایت', profile: '720p', urls: ['https://cdn.aparat.com/v-720p.mp4?sig=1'] },
  ];

  test('pickAparatProfile: زیر سقف بزرگ → 720p؛ سقف تنگ‌تر → 480p', () => {
    expect(pickAparatProfile(links, 30 * 1024 * 1024)?.url).toContain('v-720p.mp4');
    expect(pickAparatProfile(links, 4 * 1024 * 1024)?.url).toContain('v-480p.mp4');
    expect(pickAparatProfile(links, 900 * 1024)?.url).toContain('v-144p.mp4'); // 240p حجمش ۱٫۲MB است — زیر سقف ۹۰۰KB نمی‌گنجد
  });

  test('pickAparatProfile: هیچ کیفیت زیر سقف نبود → undefined؛ url غیر mp4 نادیده', () => {
    expect(pickAparatProfile(links, 100 * 1024)).toBeUndefined();
    const hls = [{ profile: '360p', size: '1 مگابایت', urls: ['https://cdn.aparat.com/master.m3u8?sig=1'] }];
    expect(pickAparatProfile(hls, 30 * 1024 * 1024)).toBeUndefined();
  });

  test('resolveAparatVideo: شکل واقعی پاسخ API → بهترین کیفیت + پوستر + مدت', async () => {
    const fake = (async (u: string) => new Response(JSON.stringify({ video: {
      file_link_all: [
        { profile: '240p', size: '643 کیلوبایت', urls: ['https://cdn.aparat.com/a-240p.mp4?wms=1'] },
        { profile: '480p', size: '2.1 مگابایت', urls: ['https://cdn.aparat.com/a-480p.mp4?wms=1'] },
      ],
      big_poster: 'https://static.cdn.asset.aparat.com/avt/74411000-l.jpg',
      duration: 62,
    } }), { status: 200 })) as unknown as typeof fetch;
    const r = await resolveAparatVideo('wzmk9vx', 30 * 1024 * 1024, fake);
    expect(r?.url).toBe('https://cdn.aparat.com/a-480p.mp4?wms=1');
    expect(r?.profile).toBe('480p');
    expect(r?.posterUrl).toContain('74411000-l.jpg');
    expect(r?.durationSec).toBe(62);
  });

  test('resolveAparatVideo: پاسخ 503/شکست → null (پلهٔ پوستر+لینک بی‌صدا)', async () => {
    const fake = (async () => new Response('503', { status: 503 })) as unknown as typeof fetch;
    expect(await resolveAparatVideo('x', 30 * 1024 * 1024, fake)).toBeNull();
    const throwing = (async () => { throw new Error('net'); }) as unknown as typeof fetch;
    expect(await resolveAparatVideo('x', 30 * 1024 * 1024, throwing)).toBeNull();
  });

  test('fetchArticleVideo: صفحه با امبد آپارات → ویدیوی حل‌شده (زنجیرهٔ دو fetch)', async () => {
    const fake = (async (u: RequestInfo | URL) => {
      const s = String(u);
      if (s.includes('aparat.com/etc/api')) {
        return new Response(JSON.stringify({ video: {
          file_link_all: [{ profile: '360p', size: '2 مگابایت', urls: ['https://cdn.aparat.com/b-360p.mp4?wms=1'] }],
          big_poster: 'https://static.cdn.asset.aparat.com/p.jpg',
        } }), { status: 200 });
      }
      return new Response('<html><iframe src="https://www.aparat.com/embed/vhm139e"></iframe><meta property="og:image" content="https://s.it/cover.jpg"></html>', { status: 200 });
    }) as unknown as typeof fetch;
    const r = await fetchArticleVideo('https://news.example/video/12', 30 * 1024 * 1024, fake);
    expect(r?.videoUrl).toBe('https://cdn.aparat.com/b-360p.mp4?wms=1');
    expect(r?.posterUrl).toBe('https://static.cdn.asset.aparat.com/p.jpg');
  });
});

// ── ۵ — نگاشت ارسال و مدت ──────────────────────────────────────────────

describe('۲۸ دسامبر — videoOf و مدت', () => {
  test('parseVideoDurationText: 2:04→۱۲۴؛ 1:02:03→۳۷۲۳؛ نامعتبر → undefined', () => {
    expect(parseVideoDurationText('2:04')).toBe(124);
    expect(parseVideoDurationText('1:02:03')).toBe(3723);
    expect(parseVideoDurationText('0:04')).toBe(4);
    expect(parseVideoDurationText('xx')).toBeUndefined();
    expect(parseVideoDurationText('')).toBeUndefined();
  });

  test('videoOf: فیلدها + پل «تماشا» = url خود آیتم؛ آیتم بی‌ویدیو → undefined', () => {
    const v = videoOf({ videoUrl: 'https://cdn/1.mp4', videoPosterUrl: 'https://cdn/t.jpg', videoDurationSec: 55, url: 'https://t.me/ch/5' });
    expect(v).toEqual({ url: 'https://cdn/1.mp4', posterUrl: 'https://cdn/t.jpg', durationSec: 55, watchUrl: 'https://t.me/ch/5' });
    expect(videoOf({ videoUrl: undefined, url: 'x' })).toBeUndefined();
    expect(videoOf(null)).toBeUndefined();
    const big = videoOf({ videoTooBig: true, videoPosterUrl: 'https://cdn/t2.jpg', url: 'https://t.me/ch/7' });
    expect(big?.url).toBeUndefined();
    expect(big?.watchUrl).toBe('https://t.me/ch/7');
    expect(big?.posterUrl).toBe('https://cdn/t2.jpg');
  });
});

// ── ۶ — لایهٔ ارسال بله/ایتا ─────────────────────────────────────────

describe('۲۸ دسامبر — ارسال ویدیو (sendVideo / سقف / ممیزی)', () => {
  const bytes = new Uint8Array(40_000).fill(7); // ویدیوی کوچک ساختگی

  test('fetchVideoBytes: content-length بزرگ‌تر از سقف → رد پیش‌بررسی', async () => {
    const fake = (async () => new Response(null, { status: 200, headers: { 'content-length': String(40 * 1024 * 1024) } })) as unknown as typeof fetch;
    globalThis.fetch = fake;
    const r = await fetchVideoBytes('https://cdn/x.mp4', 30 * 1024 * 1024, 5_000);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('سقف');
  });

  test('fetchVideoBytes: جریان عبور از سقف همان لحظه قطع می‌شود', async () => {
    const big = new Uint8Array(2 * 1024 * 1024); // 2MB — سقف 1MB زیر آن
    const fake = (async () => new Response(big.buffer as ArrayBuffer, { status: 200 })) as unknown as typeof fetch;
    globalThis.fetch = fake;
    const r = await fetchVideoBytes('https://cdn/x.mp4', 1024 * 1024, 5_000);
    expect(r.ok).toBe(false);
    expect(r.error).toContain('قطع جریان');
  });

  test('sendBaleVideoBytes: فرم multipart به sendVideo + ممیزی ثبت می‌شود', async () => {
    let seenUrl = '';
    let seenForm: FormData | null = null;
    const fake = (async (u: RequestInfo | URL, init?: RequestInit) => {
      seenUrl = String(u);
      seenForm = (init?.body as FormData);
      return new Response('{"ok":true,"result":{}}', { status: 200 });
    }) as unknown as typeof fetch;
    globalThis.fetch = fake;
    const r = await sendBaleVideoBytes('TOK', '@ch', bytes, 'raadban-news.mp4', '<b>کپشن</b> ویدیو', 124);
    expect(r.ok).toBe(true);
    expect(seenUrl).toBe('https://tapi.bale.ai/botTOK/sendVideo');
    expect(seenForm?.get('chat_id')).toBe('@ch');
    expect(seenForm?.get('caption')).toBe('کپشن ویدیو'); // تگ‌ها حذف
    expect(seenForm?.get('duration')).toBe('124');
    expect(seenForm?.get('supports_streaming')).toBe('true');
    expect((seenForm?.get('video') as File)?.type).toBe('video/mp4');
    const audit = drainSendAudit();
    expect(audit.length).toBe(1);
    expect(audit[0]?.m).toBe('sendVideo');
    expect(audit[0]?.ok).toBe(true);
    expect(audit[0]?.c).toBe('@ch');
  });

  test('sendBaleVideoBytes: ویدیو کوچکتر از ۲۰KB رد؛ بزرگ‌تر از سقف رد', async () => {
    const r1 = await sendBaleVideoBytes('TOK', '@ch', new Uint8Array(100), 'v.mp4');
    expect(r1.ok).toBe(false);
    const r2 = await sendBaleVideoBytes('TOK', '@ch', new Uint8Array(31 * 1024 * 1024), 'v.mp4');
    expect(r2.ok).toBe(false);
    expect(r2.error).toContain('مگابایت');
  });

  test('sendBaleVideoBytes: خطای thumb → تلاش مجدد بدون پوستر (بازگشت نرم)', async () => {
    const poster = new Uint8Array(500).fill(9);
    const calls: Array<FormData | null> = [];
    let n = 0;
    const fake = (async (_u: unknown, init?: RequestInit) => {
      n++;
      calls.push((init?.body as FormData) ?? null);
      if (n === 1) return new Response('{"ok":false,"description":"Bad Request: thumb is invalid"}', { status: 400 });
      return new Response('{"ok":true}', { status: 200 });
    }) as unknown as typeof fetch;
    globalThis.fetch = fake;
    const r = await sendBaleVideoBytes('TOK', '@ch', bytes, 'v.mp4', 'کپ', 0, poster);
    expect(r.ok).toBe(true);
    expect(n).toBe(2);
    expect(calls[0]?.get('thumb')).toBeTruthy();
    expect(calls[1]?.get('thumb')).toBeNull();
  });
});
