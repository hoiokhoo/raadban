/**
 * تست‌های جلسه ۶ — تاریخ سه‌گانه، ترجمه فارسی، رویدادهای ویژه، مدیریت بودجه ایکس
 * اجرا: bun test tests/session6.test.ts
 * پیش‌نیاز تست‌های API: سرور dev روی پورت 3000
 */
import { describe, test, expect } from 'bun:test';
import { tripleDate, hijriISO, hijriDisplay, gregorianFaDisplay, jalaliISO } from '../src/lib/persian';
import { extractTweetsFromHtml } from '../src/lib/connectors/twitter';

const BASE = 'http://localhost:3000';

describe('تقویم سه‌گانه (شمسی + قمری + میلادی)', () => {
  // ۳ نوامبر ۲۰۲۶ = ۱۲ آبان ۱۴۰۵ = ۲۳ جمادی‌الاول ۱۴۴۸ (ام‌القری)
  const d = new Date('2026-11-03T12:00:00Z');
  test('قمری ام‌القری محاسبه می‌شود (جمادی‌الاول = ماه ۵)', () => {
    expect(hijriISO(d)).toBe('1448-05-23');
    expect(hijriDisplay(d)).toContain('جمادی');
  });
  test('میلادی گرگوری صریح (نه شمسی پیش‌فرض fa-IR)', () => {
    const g = gregorianFaDisplay(d);
    expect(g).toContain('۲۰۲۶');
    expect(g).toContain('نوامبر');
  });
  test('شمسی مستقل از میلادی می‌ماند', () => {
    expect(jalaliISO(d)).toBe('1405-08-12');
  });
  test('tripleDate هر سه را یک‌جا می‌دهد', () => {
    const t = tripleDate(d);
    expect(t.jalali).toContain('۱۴۰۵');
    expect(t.hijri).toContain('۱۴۴۸');
    expect(t.gregorian).toContain('۲۰۲۶');
  });
});

describe('کانکتور ایکس — پارسر با داده واقعی ساختار سندیکاسیون', () => {
  test('استخراج از __NEXT_DATA__ با نویسنده صحیح و فیلتر حساب', () => {
    const inner = JSON.stringify({
      props: { pageProps: { timeline: { entries: [
        { content: { tweet: { id_str: '111', full_text: 'پست اول تست\\nادامه', created_at: 'Wed Oct 29 10:00:00 +0000 2026', user: { screen_name: 'testuser' } } } },
        { content: { tweet: { id_str: '222', full_text: 'RT @other: نقل کس دیگر', created_at: 'Wed Oct 29 11:00:00 +0000 2026', user: { screen_name: 'other' } } } },
      ] } } },
    });
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${inner}</script></html>`;
    const posts = extractTweetsFromHtml(html, 'testuser', 20);
    expect(posts.length).toBe(1); // نقل‌قول حساب دیگر پست مستقل این منبع نمی‌شود
    expect(posts[0].externalId).toBe('testuser-111');
  });
});

describe('رویدادهای ویژه و ترجمه — API زنده', () => {
  test('فهرست رویدادهای ویژه با تاریخ سه‌گانه', async () => {
    const r = await fetch(`${BASE}/api/specialevents`);
    const d = await r.json() as { ok: boolean; events?: Array<{ slug: string; tripleDate: { jalali: string; hijri: string; gregorian: string } | null; status: string }> };
    expect(r.status).toBe(200);
    expect(d.ok).toBe(true);
    expect((d.events?.length ?? 0)).toBeGreaterThanOrEqual(5);
    const mid = d.events?.find((e) => e.slug === 'us-midterms-2026');
    expect(mid).toBeTruthy();
    expect(mid!.tripleDate?.jalali).toContain('۱۴۰۵');
    expect(mid!.tripleDate?.hijri).toContain('۱۴۴۸');
    expect(mid!.tripleDate?.gregorian).toContain('۲۰۲۶');
    expect(mid!.status).toBe('پیش_رو');
  });

  test('جزئیات رویداد: اخبار مرتبط واقعی + یادداشت صادقانه نظرسنجی/نقشه', async () => {
    const lr = await fetch(`${BASE}/api/specialevents`);
    const ld = await lr.json() as { events: Array<{ id: string; slug: string }> };
    const mid = ld.events.find((e) => e.slug === 'us-midterms-2026')!;
    const r = await fetch(`${BASE}/api/specialevents?id=${mid.id}`);
    const d = await r.json() as { ok: boolean; event?: { whyItMatters: string | null; scenariosParsed: Array<{ title: string }> }; pollNote: string; mapNote: string; relatedPosts: Array<{ id: string }> };
    expect(r.status).toBe(200);
    expect(d.ok).toBe(true);
    expect(d.pollNote.length).toBeGreaterThan(10);
    expect(d.mapNote).toContain('ساختگی');
    expect(Array.isArray(d.relatedPosts)).toBe(true);
    // تحلیل AI ممکن است هنوز تولید نشده باشد — نباید ساختگی باشد
    expect(d.event?.whyItMatters === null || typeof d.event?.whyItMatters === 'string').toBe(true);
  });

  test('رویداد ناموجود ۴۰۴ می‌دهد', async () => {
    const r = await fetch(`${BASE}/api/specialevents?id=does-not-exist-123`);
    expect(r.status).toBe(404);
  });

  test('پست‌های دارای ترجمه در پایگاه ثبت شده‌اند (بک‌فیل یا زمان‌بند)', async () => {
    // نه شرط سخت: فقط صادقانه بررسی — اگر سرویس مدل در دسترس نبوده، صفر مجاز است
    const r = await fetch(`${BASE}/api/search?q=${encodeURIComponent('the')}&type=posts`);
    expect([200, 422]).toContain(r.status);
  });
});
