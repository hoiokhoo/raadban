/**
 * بازسازی پایهٔ تحلیل پس از ریست سندباکس — ۲۹ نوامبر ۲۰۲۶.
 *
 * در ریست سندباکس همه چیز خارج از /home/z/my-project پاک می‌شود؛ دیتابیس SQLite
 * بازسازی خالی می‌شود و بوت‌استرپ قدیمی فقط بخشی از کاتالوگ را برمی‌گرداند
 * (و باگ مسیر فایل، همین را هم بی‌صدا رها می‌کرد). این ماژول وضعیت نهایی
 * تأییدشدهٔ سامانه را از «منابع حقیقت فایل‌محور» idempotent بازسازی می‌کند:
 *
 *  دسته‌ها: ۱۱ دستهٔ کمیتهٔ کارشناسی (scripts/global-cats.ts) + دستهٔ خودرو با
 *           پرامپت تخصصی سند کاربر (scripts/seed-prompts.ts) + ثبت هر دو نسل
 *           پرامپت در PromptVersion برای حسابرسی؛
 *  منابع: کاتالوگ نهایی rss/تلگرام (bot/sources.json — صادرشده ۲۰ نوامبر، جدیدترین
 *           وضعیت تأییدشده) + ۷ منبع واقعی ایرانی با یادداشت اعتماد (seed-real)
 *           + منابع توییتر/وب/تروث‌سوشال (seed-foreign + global-sources/global-people)
 *           + بایگانی تروث سوشال؛
 *  پیوندها: SourceCategory برای دسته‌گزارش‌ها (فقط افزودن — هیچ پیوندی حذف نمی‌شود).
 *
 * قاعدهٔ ضدتکرار: منبع rss/تلگرامِ خارج از کاتالوگ (نسخه‌های بازنشستهٔ seedهای
 * قدیمی) به‌هیچ‌وجه ساخته نمی‌شود — شناسهٔ کاتالوگ مرجع است.
 * هیچ دادهٔ ساختگی تولید نمی‌شود؛ منابع حقیقت: بوت/کاتالوگ و seedهای مستند.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PrismaClient } from '@prisma/client';

import { CATEGORIES } from '../../scripts/global-cats';
import { MEDIA_SOURCES } from '../../scripts/global-sources';
import { PEOPLE_SOURCES } from '../../scripts/global-people';
import { CAR_PROMPT, ECONOMY_PROMPT, FOREIGN_POLICY_PROMPT, TECH_PROMPT, ENERGY_PROMPT } from '../../scripts/seed-prompts';
import { REAL_SOURCES } from '../../scripts/seed-real';
import { SOURCES as FOREIGN_SOURCES } from '../../scripts/seed-foreign';
import { ensureTruthsocialArchive } from '../../scripts/add-truthsocial-archive';

export interface CatalogEntry {
  name: string;
  platform: string;
  identifier: string;
  url?: string;
  language: string;
  region: string;
  priority: string;
  category?: string;
}

/**
 * خواندن کاتالوگ منابع ربات — حل نسبت به پوشهٔ جاریِ پروژه.
 * نکتهٔ تاریخی: نسخهٔ قبلی از `new URL(path, process.cwd() + '/')` استفاده می‌کرد که
 * TypeError می‌داد (پایهٔ URL نامعتبر) و بی‌صدا null برمی‌گرداند → خودترمیمی هرگز
 * منبعی وارد نمی‌کرد. این نسخه با join نسبی به cwd و ثبت صریح خطا کار می‌کند.
 */
export function readCatalogSources(): CatalogEntry[] | null {
  try {
    const raw = JSON.parse(readFileSync(join(process.cwd(), 'bot', 'sources.json'), 'utf8'));
    return Array.isArray(raw) ? (raw as CatalogEntry[]) : null;
  } catch (e) {
    console.error('[restore] خواندن bot/sources.json ناموفق:', e instanceof Error ? e.message : e);
    return null;
  }
}

interface RestoreSummary {
  categories: number;
  promptVersions: number;
  sources: number;
  links: number;
  skippedRetired: string[];
}

function key(platform: string, identifier: string): string {
  return `${platform}|${identifier}`;
}

/**
 * بازسازی idempotent دسته‌ها + پرامپت‌ها + منابع + پیوندها.
 * پیش‌فرض: اگر بانک منبع فعال داشته باشد فقط گزارش می‌دهد (هیچ بازنویسی‌ای برای
 * حفظ ویرایش‌های کاربر انجام نمی‌شود). force=true بازسازی کامل را الزامی می‌کند.
 */
export async function ensureAnalysisFoundation(
  db: PrismaClient,
  opts: { force?: boolean } = {},
): Promise<RestoreSummary> {
  const force = opts.force === true;
  const existingSources = await db.source.count();
  if (!force && existingSources > 0) {
    return { categories: -1, promptVersions: -1, sources: existingSources, links: -1, skippedRetired: [] };
  }

  const summary: RestoreSummary = { categories: 0, promptVersions: 0, sources: 0, links: 0, skippedRetired: [] };

  // ---------- ۱) دسته‌ها + پرامپت‌ها ----------
  const catIdBySlug = new Map<string, string>();
  for (const c of CATEGORIES) {
    const cat = await db.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, name: c.name, description: c.description, color: c.color, promptTemplate: c.prompt },
      // هم‌سطح seed جهانی: نام/توضیح/پرامپت به نسخهٔ رسمی کمیته به‌روزرسانی می‌شود
      update: { name: c.name, description: c.description, color: c.color, promptTemplate: c.prompt },
    });
    catIdBySlug.set(c.slug, cat.id);
    await db.promptVersion.upsert({
      where: { name_version: { name: `category:${c.slug}`, version: c.version } },
      create: { name: `category:${c.slug}`, version: c.version, content: c.prompt, isActive: true, notes: 'کمیته کارشناسی چندنفره — نسخه seed جهانی' },
      update: { content: c.prompt, isActive: true },
    });
    summary.promptVersions++;
  }

  // دستهٔ خودرو — پرامپت تخصصی عیناً از سند کاربر
  const khodro = await db.category.upsert({
    where: { slug: 'khodro' },
    create: {
      slug: 'khodro',
      name: 'خودرو، بازار خودرو و صنعت حمل‌ونقل',
      description: 'قیمت و معاملات، تولید و تیراژ، واردات و تعرفه، قطعات و زنجیره تأمین، خودروهای برقی و فناوری خودرو در ایران و جهان',
      color: '#0f766e',
      isActive: true,
      promptTemplate: CAR_PROMPT,
    },
    update: { promptTemplate: CAR_PROMPT, isActive: true },
  });
  catIdBySlug.set('khodro', khodro.id);
  const SPECIALIZED_V1: Array<{ slug: string; prompt: string }> = [
    { slug: 'khodro', prompt: CAR_PROMPT },
    { slug: 'economy', prompt: ECONOMY_PROMPT },
    { slug: 'foreign-policy', prompt: FOREIGN_POLICY_PROMPT },
    { slug: 'tech', prompt: TECH_PROMPT },
    { slug: 'energy', prompt: ENERGY_PROMPT },
  ];
  for (const s of SPECIALIZED_V1) {
    await db.promptVersion.upsert({
      where: { name_version: { name: `category:${s.slug}`, version: 'v1' } },
      create: { name: `category:${s.slug}`, version: 'v1', content: s.prompt, isActive: true, notes: 'پرامپت تخصصی دسته (خودرو: عیناً از سند کاربر؛ سایر: نگاشت هم‌سطح)' },
      update: { content: s.prompt, isActive: true },
    });
    summary.promptVersions++;
  }
  summary.categories = catIdBySlug.size;

  // ---------- ۲) پیوند کمکی (فقط افزودن) ----------
  async function link(sourceId: string, slugs: string[]): Promise<void> {
    for (const slug of slugs) {
      const categoryId = catIdBySlug.get(slug);
      if (!categoryId) continue;
      await db.sourceCategory
        .upsert({
          where: { sourceId_categoryId: { sourceId, categoryId } },
          create: { sourceId, categoryId },
          update: {},
        })
        .catch(() => {});
      summary.links++;
    }
  }

  // ---------- ۳) منابع کاتالوگ (rss/تلگرام — مرجع نهایی شناسه‌ها) ----------
  const catalog = readCatalogSources() ?? [];
  const catalogKeys = new Set(catalog.map((s) => key(s.platform, s.identifier)));
  for (const s of catalog) {
    if (!s?.name || !s?.platform || !s?.identifier) continue;
    await db.source.upsert({
      where: { platform_identifier: { platform: s.platform, identifier: s.identifier } },
      create: {
        name: s.name, platform: s.platform, identifier: s.identifier, url: s.url ?? null,
        language: s.language || 'fa', region: s.region || 'نامشخص', priority: s.priority || 'متوسط',
        isActive: true, status: 'غیرفعال', statusDetail: 'در انتظار اولین دریافت پس از بازیابی',
      },
      update: { name: s.name, url: s.url ?? null, language: s.language, region: s.region, priority: s.priority },
    }).catch(() => {});
    summary.sources++;
  }

  // ---------- ۴) ۷ منبع واقعی ایرانی (یادداشت اعتماد + پیوند دسته) ----------
  for (const s of REAL_SOURCES) {
    const src = await db.source.upsert({
      where: { platform_identifier: { platform: s.platform, identifier: s.identifier } },
      create: {
        name: s.name, platform: s.platform, identifier: s.identifier, url: s.url ?? null,
        status: 'غیرفعال', statusDetail: 'هنوز دریافت اولیه انجام نشده است',
        trustNote: s.trustNote, limitsNote: s.limits, fetchIntervalMin: 60, maxItemsPerFetch: 30,
      },
      update: { name: s.name, url: s.url ?? null, trustNote: s.trustNote, limitsNote: s.limits },
    });
    await link(src.id, s.cats);
  }

  // ---------- ۵) seed خارجی: فقط افزودنِ توییتر/وب + غنی‌سازی مشترک‌های کاتالوگ ----------
  for (const s of FOREIGN_SOURCES) {
    const k = key(s.platform, s.identifier);
    const inCatalog = catalogKeys.has(k);
    const fetchablePlatform = s.platform !== 'rss' && s.platform !== 'telegram';
    if (!inCatalog && !fetchablePlatform) { summary.skippedRetired.push(s.identifier); continue; }
    const existing = await db.source.findUnique({
      where: { platform_identifier: { platform: s.platform, identifier: s.identifier } },
    }).catch(() => null);
    if (existing) {
      await db.source.update({
        where: { id: existing.id },
        data: { trustNote: s.trustNote, notes: s.notes, limitsNote: s.limitsNote, url: s.url, topic: s.topic },
      });
      await link(existing.id, s.categories);
    } else {
      const cats = s.categories.map((slug) => catIdBySlug.get(slug)).filter(Boolean) as string[];
      const created = await db.source.create({
        data: {
          name: s.name, platform: s.platform, identifier: s.identifier, url: s.url,
          isActive: true, status: 'غیرفعال', statusDetail: 'در انتظار اولین دریافت',
          priority: 'عادی', language: s.language, region: 'جهانی', topic: s.topic,
          trustNote: s.trustNote, notes: s.notes, limitsNote: s.limitsNote,
          fetchIntervalMin: s.fetchIntervalMin ?? 60, maxItemsPerFetch: s.maxItemsPerFetch ?? 20,
          fetchMethod: s.fetchMethod ?? 'عمومی',
          ...(cats.length ? { categories: { create: cats.map((categoryId) => ({ categoryId })) } } : {}),
        },
      });
      summary.links += cats.length;
      void created;
    }
  }

  // ---------- ۶) منابع جهانی: توییتر/وب/تروث‌سوشال + غنی‌سازی مشترک‌های کاتالوگ ----------
  for (const s of [...MEDIA_SOURCES, ...PEOPLE_SOURCES]) {
    const k = key(s.platform, s.identifier);
    const inCatalog = catalogKeys.has(k);
    const fetchablePlatform = s.platform !== 'rss' && s.platform !== 'telegram';
    if (!inCatalog && !fetchablePlatform) { summary.skippedRetired.push(s.identifier); continue; }
    const existing = await db.source.findUnique({
      where: { platform_identifier: { platform: s.platform, identifier: s.identifier } },
    }).catch(() => null);
    if (existing) {
      // غنی‌سازی metadata — نام کاتالوگ (جدیدترین) دست‌نخورده می‌ماند
      await db.source.update({
        where: { id: existing.id },
        data: {
          url: s.url, topic: s.topic, entityType: s.entityType, politicalOrientation: s.politicalOrientation,
          trustNote: s.trustNote, notes: s.notes ?? null, limitsNote: s.limitsNote ?? null,
          fetchMethod: s.fetchMethod ?? 'عمومی', fetchIntervalMin: s.fetchIntervalMin ?? 60,
          maxItemsPerFetch: s.maxItemsPerFetch ?? 20,
        },
      });
      await link(existing.id, s.categories);
    } else {
      const cats = s.categories.map((slug) => catIdBySlug.get(slug)).filter(Boolean) as string[];
      await db.source.create({
        data: {
          name: s.name, platform: s.platform, identifier: s.identifier, url: s.url,
          language: s.language, region: s.region, topic: s.topic, entityType: s.entityType,
          politicalOrientation: s.politicalOrientation, trustNote: s.trustNote, notes: s.notes ?? null,
          limitsNote: s.limitsNote ?? null, fetchMethod: s.fetchMethod ?? 'عمومی',
          fetchIntervalMin: s.fetchIntervalMin ?? 60, maxItemsPerFetch: s.maxItemsPerFetch ?? 20,
          isActive: true,
          ...(cats.length ? { categories: { create: cats.map((categoryId) => ({ categoryId })) } } : {}),
        },
      });
      summary.links += cats.length;
    }
  }

  // ---------- ۷) بایگانی تروث سوشال ----------
  await ensureTruthsocialArchive(db);

  const [totalSources, totalCats, totalLinks] = await Promise.all([
    db.source.count(),
    db.category.count(),
    db.sourceCategory.count(),
  ]);
  summary.sources = totalSources;
  summary.categories = totalCats;
  summary.links = totalLinks;
  return summary;
}
