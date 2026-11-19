import type { ImageMetadata } from 'astro';
import { siteConfig } from '../site.config';
import { isHttpUrl, url } from './url';

const assetModules = import.meta.glob<{ default: ImageMetadata }>([
  '/src/assets/**/*.{png,jpg,jpeg,webp,avif,PNG,JPG,JPEG,WEBP,AVIF}',
  '!/src/assets/icons/**',
]);

type ResolvedAvatar = { kind: 'asset'; image: ImageMetadata } | { kind: 'url'; src: string } | null;

const LEADING_DOT_SLASH_RE = /^\.\//;
const DEFAULT_AVATAR_KEY_RE = /^\/src\/assets\/avatar\.[^/.]+$/i;

async function findAsset(globKey: string): Promise<ResolvedAvatar> {
  const loader = assetModules[globKey];
  if (!loader) return null;
  const mod = await loader();
  return mod?.default ? { kind: 'asset', image: mod.default } : null;
}

export async function resolveAvatar(): Promise<ResolvedAvatar> {
  const configured = siteConfig.avatar?.trim();

  if (configured) {
    if (isHttpUrl(configured)) {
      return { kind: 'url', src: configured };
    }

    if (configured.startsWith('/')) {
      return configured.startsWith('/src/assets/')
        ? findAsset(configured)
        : { kind: 'url', src: url(configured) };
    }

    const normalizedPath = configured.replace(LEADING_DOT_SLASH_RE, '');
    const globKey = normalizedPath.startsWith('src/assets/')
      ? `/${normalizedPath}`
      : `/src/assets/${normalizedPath}`;
    return findAsset(globKey);
  }

  // Unconfigured: probe the conventional src/assets/avatar.<ext> path.
  const defaultAvatarKey = Object.keys(assetModules).find((key) => DEFAULT_AVATAR_KEY_RE.test(key));
  return defaultAvatarKey ? findAsset(defaultAvatarKey) : null;
}
