import { siteConfig } from '../site.config.ts';

export interface TagInfo {
  name: string;
  slug: string;
  count: number;
}

const TAG_PLUS_RE = /\+/g;
const TAG_SHARP_RE = /#/g;
const TAG_AMP_RE = /&/g;
const TAG_SEP_RE = /[/\\\s]+/g;
const TAG_STRIP_RE = /[^\p{L}\p{N}_.-]/gu;
const TAG_DASH_COLLAPSE_RE = /-+/g;
const TAG_EDGE_TRIM_RE = /^[-.]+|[-.]+$/g;

export function slugifyTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(TAG_PLUS_RE, '-plus')
    .replace(TAG_SHARP_RE, '-sharp')
    .replace(TAG_AMP_RE, '-and-')
    .replace(TAG_SEP_RE, '-')
    .replace(TAG_STRIP_RE, '')
    .replace(TAG_DASH_COLLAPSE_RE, '-')
    .replace(TAG_EDGE_TRIM_RE, '');
}

interface TagBucket {
  entryCount: number;
  variants: Map<string, { count: number; firstIndex: number }>;
}

function collectTagsImpl<T extends { data: { tags?: string[] } }>(
  entries: readonly T[],
): TagInfo[] {
  const buckets = new Map<string, TagBucket>();
  let appearanceIndex = 0;

  for (const entry of entries) {
    const rawTags = entry.data.tags ?? [];
    const seenInEntry = new Set<string>();

    for (const raw of rawTags) {
      const trimmed = raw.trim();
      if (!trimmed) continue;

      const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ');
      let bucket = buckets.get(normalized);
      if (!bucket) {
        bucket = { entryCount: 0, variants: new Map() };
        buckets.set(normalized, bucket);
      }

      const existingVariant = bucket.variants.get(trimmed);
      if (existingVariant) {
        existingVariant.count += 1;
      } else {
        bucket.variants.set(trimmed, { count: 1, firstIndex: appearanceIndex });
      }
      appearanceIndex += 1;

      if (!seenInEntry.has(normalized)) {
        seenInEntry.add(normalized);
        bucket.entryCount += 1;
      }
    }
  }

  const slugOwner = new Map<string, string>();
  const result: TagInfo[] = [];

  for (const [normalized, bucket] of buckets) {
    let bestName = normalized;
    let bestCount = -1;
    let bestIndex = Number.POSITIVE_INFINITY;

    for (const [variantName, stats] of bucket.variants) {
      if (stats.count > bestCount || (stats.count === bestCount && stats.firstIndex < bestIndex)) {
        bestName = variantName;
        bestCount = stats.count;
        bestIndex = stats.firstIndex;
      }
    }

    const slug = slugifyTag(bestName);
    if (!slug) {
      throw new Error(`Tag "${bestName}" produces an empty slug.`);
    }

    const existingNormalized = slugOwner.get(slug);
    if (existingNormalized && existingNormalized !== normalized) {
      throw new Error(
        `Tag slug collision: "${existingNormalized}" and "${normalized}" both map to slug "${slug}".`,
      );
    }
    slugOwner.set(slug, normalized);

    result.push({
      name: bestName,
      slug,
      count: bucket.entryCount,
    });
  }

  result.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, siteConfig.locale.lang));
  return result;
}

// collectTags output depends only on the entries array — memoize by array
// identity so repeated calls over the same (memoized) posts array are free.
const collectTagsCache = new WeakMap<readonly unknown[], TagInfo[]>();

export function collectTags<T extends { data: { tags?: string[] } }>(
  entries: readonly T[],
): TagInfo[] {
  const cached = collectTagsCache.get(entries);
  if (cached) return cached;
  const result = collectTagsImpl(entries);
  collectTagsCache.set(entries, result);
  return result;
}

// Cache lookup tables per TagInfo[] identity so repeated tag pill renders resolve in O(1).
const tagLookupCache = new WeakMap<
  readonly TagInfo[],
  { bySlug: Map<string, TagInfo>; byName: Map<string, TagInfo> }
>();

function getTagLookup(allTags: readonly TagInfo[]) {
  let lookup = tagLookupCache.get(allTags);
  if (!lookup) {
    const bySlug = new Map<string, TagInfo>();
    const byName = new Map<string, TagInfo>();
    for (const tag of allTags) {
      bySlug.set(tag.slug, tag);
      byName.set(tag.name.trim().toLowerCase(), tag);
    }
    lookup = { bySlug, byName };
    tagLookupCache.set(allTags, lookup);
  }
  return lookup;
}

function resolveTagDisplayName(
  rawTag: string,
  allTags?: readonly TagInfo[],
): { name: string; slug: string } {
  const trimmed = rawTag.trim();
  const slug = slugifyTag(trimmed);
  if (allTags) {
    const { bySlug, byName } = getTagLookup(allTags);
    const matched = bySlug.get(slug) ?? byName.get(trimmed.toLowerCase());
    if (matched) {
      return { name: matched.name, slug: matched.slug };
    }
  }
  return { name: trimmed, slug };
}

/** Resolve a post's raw tags into canonical display/slug pairs, filtering empty
 *  slugs and deduplicating case/whitespace variants by slug. */
export function resolvePostTags(
  rawTags: readonly string[],
  allTags?: readonly TagInfo[],
): Array<{ name: string; slug: string }> {
  const seen = new Set<string>();
  const resolved: Array<{ name: string; slug: string }> = [];
  for (const raw of rawTags) {
    const tag = resolveTagDisplayName(raw, allTags);
    if (!tag.slug || seen.has(tag.slug)) continue;
    seen.add(tag.slug);
    resolved.push(tag);
  }
  return resolved;
}
