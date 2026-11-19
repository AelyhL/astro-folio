import { type CollectionEntry, getCollection } from 'astro:content';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { formatDate, formatDateTime } from './date.ts';
import {
  buildMomentTitle,
  extractMomentPlainText,
  getMomentAnchorId,
  hasExplicitTime,
} from './moments-text.ts';
import { memoizeProd } from './posts.ts';

export { buildMomentTitle, extractMomentPlainText, getMomentAnchorId };

// Moments order must be identical everywhere — the RSS feed computes each
// moment's page number from this exact sequence to anchor links correctly.
/** moments 按 `publishDate` 降序，生产构建内 memoize（DEV 下直取以即时响应编辑）。 */
export const getSortedMoments = memoizeProd(async (): Promise<CollectionEntry<'moments'>[]> => {
  const entries = await getCollection('moments');
  return entries.toSorted(
    (a, b) =>
      b.data.publishDate.getTime() - a.data.publishDate.getTime() || a.id.localeCompare(b.id),
  );
});

// Frontmatter content never changes within a production build; cache the probe
// per file in PROD only so `astro dev` picks up frontmatter edits immediately.
const explicitTimeCache = new Map<string, boolean>();

/**
 * Check whether the raw YAML frontmatter `publishDate` includes an explicit time component
 * (so pure dates like `2026-11-15` render without an inferred `08:00` offset).
 */
function hasExplicitTimeInFrontmatter(filePath?: string): boolean {
  const trimmedPath = filePath?.trim();
  if (!trimmedPath) return false;
  const resolvedPath = path.resolve(process.cwd(), trimmedPath);
  if (import.meta.env.PROD) {
    const cached = explicitTimeCache.get(resolvedPath);
    if (cached !== undefined) return cached;
  }

  let content = '';
  try {
    content = readFileSync(resolvedPath, 'utf-8');
  } catch {
    content = '';
  }

  const result = hasExplicitTime(content, false);
  if (import.meta.env.PROD) {
    explicitTimeCache.set(resolvedPath, result);
  }
  return result;
}

/**
 * Format a moment publishDate as `MMM D, YYYY HH:mm` when an explicit time was authored,
 * or `MMM D, YYYY` for date-only frontmatter.
 */
export function formatMomentDate(date: Date, filePath?: string): string {
  return hasExplicitTimeInFrontmatter(filePath) ? formatDateTime(date) : formatDate(date);
}
