const HTTP_URL_RE = /^https?:\/\//i;
const EXTERNAL_URL_RE = /^(?:https?:\/\/|mailto:|tel:|#)/i;
const TRAILING_SLASHES_RE = /\/+$/;
const EDGE_SLASHES_RE = /^\/+|\/+$/g;
const QUERY_HASH_RE = /[?#]/;
const INDEX_HTML_RE = /\/index\.html$/i;
const STATIC_ASSET_EXT_RE =
  /\.(?:xml|ico|png|jpe?g|webp|avif|gif|svg|woff2?|ttf|otf|css|m?js|cjs|json|webmanifest|txt|html|pdf|map)$/i;

type TrailingSlash = 'always' | 'never';

interface ResolveUrlOptions {
  basePath?: string;
  trailingSlash?: TrailingSlash;
}

export function isHttpUrl(value: string): boolean {
  return HTTP_URL_RE.test(value);
}

export function externalLinkAttrs(href?: string): { target?: '_blank'; rel?: string } {
  if (href && isHttpUrl(href)) {
    return { target: '_blank', rel: 'noopener noreferrer' };
  }
  return {};
}

function normalizeBasePath(basePath: string): string {
  const trimmed = basePath.replace(TRAILING_SLASHES_RE, '');
  return trimmed && !trimmed.startsWith('/') ? `/${trimmed}` : trimmed;
}

/**
 * Parse and validate a `TRAILING_SLASH` env value.
 * Nullish / empty values default to `'never'`; invalid values throw so CI typos fail fast.
 */
export function parseTrailingSlash(raw: unknown): TrailingSlash {
  if (raw === undefined || raw === null) {
    return 'never';
  }
  if (typeof raw !== 'string') {
    throw new Error(
      `Invalid TRAILING_SLASH value of type "${typeof raw}". Expected "always" or "never".`,
    );
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === '' || normalized === 'never') {
    return 'never';
  }
  if (normalized === 'always') {
    return 'always';
  }
  throw new Error(`Invalid TRAILING_SLASH value "${raw}". Expected "always" or "never".`);
}

/** Deployment base path without a trailing slash (`''` when served at root). */
export const BASE_PATH = normalizeBasePath(import.meta.env?.BASE_URL || '/');

/**
 * Single source of truth for the route URL convention — astro.config.ts
 * reads this for `trailingSlash`, and link emission follows it here.
 * Set `TRAILING_SLASH=always` at build time for hosts whose canonical form
 * ends in `/` (GitHub/GitLab Pages redirect `/page` → `/page/` via
 * DirectorySlash); `never` is the default everywhere else.
 * Checked via `import.meta.env` first (injected via vite `define` so client
 * bundles constant-fold it cleanly), falling back to `process.env` in Node.
 */
const envTrailingSlash =
  import.meta.env?.TRAILING_SLASH ??
  (typeof process !== 'undefined' ? process.env?.TRAILING_SLASH : undefined);
export const TRAILING_SLASH: TrailingSlash = parseTrailingSlash(envTrailingSlash);

/**
 * Normalize a URL pathname for equality comparisons (strips `/index.html` and
 * trailing slashes, returning `'/'` for root).
 */
export function normalizePathname(pathname: string): string {
  const stripped = pathname.replace(INDEX_HTML_RE, '').replace(TRAILING_SLASHES_RE, '');
  return stripped || '/';
}

/**
 * Canonicalize a root-relative route URL (e.g. a Pagefind search result URL)
 * by stripping `/index.html` and aligning its trailing slash with `trailingSlash`
 * while preserving any query string and hash fragment.
 */
export function toCanonicalUrl(
  rawUrl: string,
  trailingSlash: TrailingSlash = TRAILING_SLASH,
): string {
  const suffixIndex = rawUrl.search(QUERY_HASH_RE);
  const pathname = suffixIndex === -1 ? rawUrl : rawUrl.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : rawUrl.slice(suffixIndex);
  const normalized = normalizePathname(pathname);
  const withSlash =
    trailingSlash === 'always' && normalized !== '/' ? `${normalized}/` : normalized;
  return `${withSlash}${suffix}`;
}

/**
 * Resolve an internal route or static asset path against a base path and
 * trailing-slash policy (static file assets stay extension-terminated unless
 * an explicit trailing slash is present on the input pathname).
 */
export function resolveUrl(path: string, options?: ResolveUrlOptions): string {
  if (EXTERNAL_URL_RE.test(path)) {
    return path;
  }

  const cleanBase =
    options?.basePath !== undefined ? normalizeBasePath(options.basePath) : BASE_PATH;
  const trailingSlash = options?.trailingSlash ?? TRAILING_SLASH;

  const suffixIndex = path.search(QUERY_HASH_RE);
  const rawPathname = suffixIndex === -1 ? path : path.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : path.slice(suffixIndex);

  const hasExplicitTrailingSlash = rawPathname.endsWith('/');
  const cleanPathname = rawPathname.replace(EDGE_SLASHES_RE, '');

  if (cleanPathname === '') {
    if (!cleanBase) {
      return `/${suffix}`;
    }
    return `${cleanBase}${trailingSlash === 'always' ? '/' : ''}${suffix}`;
  }

  const isStaticAsset = !hasExplicitTrailingSlash && STATIC_ASSET_EXT_RE.test(cleanPathname);
  const slash = trailingSlash === 'always' && !isStaticAsset ? '/' : '';
  return `${cleanBase}/${cleanPathname}${slash}${suffix}`;
}

/**
 * Resolve an internal route or static asset path with Astro's BASE_URL,
 * emitting route URLs per TRAILING_SLASH (file assets unaffected either way).
 */
export function url(path: string): string {
  return resolveUrl(path);
}
