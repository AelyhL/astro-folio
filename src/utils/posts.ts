import { type CollectionEntry, getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { getEffectiveDate } from './date';

interface NormalizedCover {
  src: ImageMetadata;
  alt: string;
  color?: string;
}

type CoverField = CollectionEntry<'blog'>['data']['cover'];

export function resolveCover(cover: CoverField): NormalizedCover | undefined {
  if (!cover) return undefined;
  if ('width' in cover && 'height' in cover && 'format' in cover) {
    return { src: cover, alt: '' };
  }
  return {
    src: cover.src,
    alt: cover.alt ?? '',
    color: cover.color?.trim() || undefined,
  };
}

export function normalizePageSize(size: number): number {
  return Number.isFinite(size) ? Math.max(1, Math.trunc(size)) : 1;
}

export function isPublished(entry: {
  data: { draft?: boolean } & Record<string, unknown>;
}): boolean {
  return import.meta.env.PROD ? entry.data.draft !== true : true;
}

/** Memoize an async loader during production builds; pass through in dev for live edits. */
export function memoizeProd<T>(loader: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    if (!import.meta.env.PROD) return loader();
    cached ??= loader().catch((err) => {
      cached = null;
      throw err;
    });
    return cached;
  };
}

export const getPublishedPosts = memoizeProd(async (): Promise<CollectionEntry<'blog'>[]> => {
  const posts = await getCollection('blog', isPublished);
  return posts.toSorted(
    (a, b) =>
      getEffectiveDate(b).getTime() - getEffectiveDate(a).getTime() || a.id.localeCompare(b.id),
  );
});
