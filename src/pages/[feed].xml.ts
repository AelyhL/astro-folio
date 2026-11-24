import { type CollectionEntry, type CollectionKey, getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { collections as definedCollections } from '../content.config';
import { siteConfig } from '../site.config';
import {
  buildMomentTitle,
  extractMomentPlainText,
  formatMomentDate,
  getMomentAnchorId,
  getSortedMoments,
} from '../utils/moments';
import { getPublishedPosts, isPublished, normalizePageSize } from '../utils/posts';
import { truncateText } from '../utils/text';
import { url } from '../utils/url';

interface RssItem {
  title: string;
  link: string;
  guid: string;
  guidIsPermaLink: boolean;
  description: string;
  pubDate: Date;
  categories?: string[];
}

const XML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

const XML_UNSAFE_CHARS_RE = /[&<>"']/g;
// Strip C0 control characters disallowed in XML 1.0 (preserving \t, \n, \r)
// and Unicode non-characters \uFFFE / \uFFFF.
// biome-ignore lint/suspicious/noControlCharactersInRegex: intentional XML 1.0 control character sanitization
const XML_INVALID_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
// Strip unpaired UTF-16 surrogates, which are invalid in XML 1.0.
const XML_LONE_SURROGATE_RE =
  /(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g;

function escapeXml(str: string): string {
  return str
    .replace(XML_INVALID_CONTROL_RE, '')
    .replace(XML_LONE_SURROGATE_RE, '')
    .replace(XML_UNSAFE_CHARS_RE, (ch) => XML_ESCAPE_MAP[ch] ?? ch);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseDateValue(value: unknown): Date | null {
  const date =
    value instanceof Date
      ? value
      : typeof value === 'string' || typeof value === 'number'
        ? new Date(value)
        : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

// Effective date (updated ?? published) for arbitrary collections; schema
// coercion normally yields a Date already, strings kept as a fallback.
function resolveDate(data: Record<string, unknown>): Date | null {
  return parseDateValue(data.updatedDate) ?? parseDateValue(data.publishDate);
}

function extractCategories(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const categories: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    categories.push(trimmed);
  }
  return categories.length > 0 ? categories : undefined;
}

// `rss: false` 时 getStaticPaths 返回空数组——/rss.xml 整个不产出（静态托管同样生效）
export function getStaticPaths() {
  if (!siteConfig.rss.enable) return [];
  return [{ params: { feed: 'rss' } }];
}

export async function GET(context: APIContext): Promise<Response> {
  if (!siteConfig.rss.enable) return new Response('Not Found', { status: 404 });

  const siteBase = context.site ?? new URL(siteConfig.siteUrl);
  const siteLink = new URL(url('/'), siteBase).href;
  const rssLink = new URL(url('/rss.xml'), siteBase).href;

  const items: RssItem[] = [];
  const validCollections = new Set<string>(Object.keys(definedCollections));
  const collections = new Set<string>(siteConfig.rss.collections);

  for (const collectionName of collections) {
    if (!validCollections.has(collectionName)) {
      throw new Error(
        `[rss] Unknown collection "${collectionName}" in siteConfig.rss.collections. Valid collections: ${[...validCollections].join(', ')}.`,
      );
    }

    if (collectionName === 'moments') {
      const moments = await getSortedMoments();
      const pageSize = normalizePageSize(siteConfig.momentsPageSize);

      for (const [index, entry] of moments.entries()) {
        const pubDate = parseDateValue(entry.data.publishDate);
        if (!pubDate) continue;

        const pageNum = Math.floor(index / pageSize) + 1;
        const anchorId = getMomentAnchorId(entry.id);
        const momentPath =
          pageNum === 1 ? `/moments/#${anchorId}` : `/moments/${pageNum}/#${anchorId}`;
        const dateStr = formatMomentDate(pubDate, entry.filePath);

        items.push({
          title: buildMomentTitle(dateStr, entry.body),
          link: new URL(url(momentPath), siteBase).href,
          // Paginated moment links shift across pages when newer entries are added,
          // so use a stable non-permalink GUID derived from entry.id.
          guid: `moment:${entry.id}`,
          guidIsPermaLink: false,
          description: truncateText(extractMomentPlainText(entry.body), 200),
          pubDate,
        });
      }
      continue;
    }

    const entries: CollectionEntry<CollectionKey>[] =
      collectionName === 'blog'
        ? await getPublishedPosts()
        : await getCollection(collectionName as CollectionKey, isPublished);

    for (const entry of entries) {
      const rawData: unknown = entry.data;
      if (!isRecord(rawData)) continue;
      const pubDate = resolveDate(rawData);
      if (!pubDate) continue;

      const rawTitle = typeof rawData.title === 'string' ? rawData.title.trim() : '';
      const title = rawTitle || entry.id;
      const rawDescription =
        typeof rawData.description === 'string' ? rawData.description.trim() : '';
      const description = rawDescription || truncateText(extractMomentPlainText(entry.body), 200);
      const link = new URL(url(`/${collectionName}/${entry.id}/`), siteBase).href;
      const categories = extractCategories(rawData.tags);

      items.push({
        title,
        link,
        guid: link,
        guidIsPermaLink: true,
        description,
        pubDate,
        categories,
      });
    }
  }

  items.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  const latestPubDate = items[0]?.pubDate;
  const lastBuildDateLine = latestPubDate
    ? [`    <lastBuildDate>${latestPubDate.toUTCString()}</lastBuildDate>`]
    : [];
  const itemsXml = items
    .map((item) => {
      const categoryLines =
        item.categories?.map((cat) => `      <category>${escapeXml(cat)}</category>`) ?? [];
      return [
        '    <item>',
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid isPermaLink="${item.guidIsPermaLink ? 'true' : 'false'}">${escapeXml(item.guid)}</guid>`,
        `      <pubDate>${item.pubDate.toUTCString()}</pubDate>`,
        `      <description>${escapeXml(item.description)}</description>`,
        ...categoryLines,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(siteConfig.title)}</title>`,
    `    <link>${escapeXml(siteLink)}</link>`,
    `    <description>${escapeXml(siteConfig.description)}</description>`,
    `    <language>${escapeXml(siteConfig.locale.lang)}</language>`,
    ...lastBuildDateLine,
    `    <atom:link href="${escapeXml(rssLink)}" rel="self" type="application/rss+xml" />`,
    ...(itemsXml ? [itemsXml] : []),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
}
