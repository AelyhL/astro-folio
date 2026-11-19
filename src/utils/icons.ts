import type { ImageMetadata } from 'astro';

const rasterIcons = import.meta.glob<ImageMetadata>(
  '/src/assets/icons/**/*.{png,jpg,jpeg,webp,avif,gif,PNG,JPG,JPEG,WEBP,AVIF,GIF}',
  { eager: true, import: 'default' },
);

const rawSvgIcons = import.meta.glob<string>('/src/assets/icons/**/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
});

export type ResolvedIcon =
  | { type: 'icon'; name: string }
  | { type: 'image'; src: ImageMetadata }
  | { type: 'raw'; svg: string }
  | { type: 'none' };

/** 常见技能名 → 图标 ID 速查表（键为归一化技能名：小写、`++`→`plusplus`、
 *  `#`→`sharp`、去掉其他非字母数字字符）。未收录的名字不渲染图标，降级为纯文字 chip。 */
const SKILL_ICONS: Record<string, string> = {
  // Languages
  python: 'devicon:python',
  javascript: 'devicon:javascript',
  typescript: 'devicon:typescript',
  go: 'devicon:go',
  rust: 'devicon:rust',
  java: 'devicon:java',
  c: 'devicon:c',
  cplusplus: 'devicon:cplusplus',
  csharp: 'devicon:csharp',
  php: 'devicon:php',
  ruby: 'devicon:ruby',
  swift: 'devicon:swift',
  kotlin: 'devicon:kotlin',
  bash: 'devicon:bash',
  shell: 'devicon:bash',
  lua: 'devicon:lua',
  zig: 'devicon:zig',
  // Frontend
  html: 'devicon:html5',
  css: 'devicon:css3',
  react: 'devicon:react',
  vue: 'devicon:vuejs',
  vuejs: 'devicon:vuejs',
  svelte: 'devicon:svelte',
  astro: 'devicon:astro',
  tailwind: 'devicon:tailwindcss',
  tailwindcss: 'devicon:tailwindcss',
  vite: 'devicon:vitejs',
  nextjs: 'devicon:nextjs',
  // Backend & DevOps
  nodejs: 'devicon:nodejs',
  linux: 'devicon:linux',
  docker: 'devicon:docker',
  nginx: 'devicon:nginx',
  kubernetes: 'devicon:kubernetes',
  git: 'devicon:git',
  github: 'devicon:github',
  gitlab: 'devicon:gitlab',
  githubactions: 'devicon:githubactions',
  cloudflare: 'devicon:cloudflare',
  // Data
  mysql: 'devicon:mysql',
  postgresql: 'devicon:postgresql',
  sqlite: 'devicon:sqlite',
  redis: 'devicon:redis',
  mongodb: 'devicon:mongodb',
};

const LEADING_SLASHES_RE = /^\/+/;
const PLUS_PLUS_RE = /\+\+/g;
const HASH_RE = /#/g;
const NON_ALNUM_RE = /[^a-z0-9]/g;
const SVG_EXT_RE = /\.svg$/i;
const RASTER_EXT_RE = /\.(png|jpe?g|webp|avif|gif)$/i;
const XML_DECL_RE = /<\?xml[^?]*\?>/;

/** 技能名直接换图标：命中速查表返回图标，否则返回 `none`（纯文字 chip）。 */
export function skillIcon(name: string): ResolvedIcon {
  const key = name
    .toLowerCase()
    .replace(PLUS_PLUS_RE, 'plusplus')
    .replace(HASH_RE, 'sharp')
    .replace(NON_ALNUM_RE, '');
  return resolveIcon(SKILL_ICONS[key], { required: false });
}

function missingIcon(required: boolean, message: string): ResolvedIcon {
  if (!required) return { type: 'none' };
  throw new Error(message);
}

/**
 * 解析 src/assets/icons/ 内的图标引用：
 * - `子目录/名.svg`（带扩展名）→ `?raw` 原样渲染，保留文件官方配色
 * - `子目录/名.{png,jpg,...}` → ImageMetadata（`<Image>` 优化管线）
 * - `子目录/名` → astro-icon 图标名（走单色转 currentColor）；
 *   `required=false` 且文件不存在时返回 `none`（供降级渲染），`required=true` 直接抛错
 * - ImageMetadata 对象 → 直接 `<Image>`
 */
export function resolveIcon(
  icon: string | ImageMetadata | undefined,
  options?: { required?: true },
): Exclude<ResolvedIcon, { type: 'none' }>;
export function resolveIcon(
  icon: string | ImageMetadata | undefined,
  options: { required: false },
): ResolvedIcon;
export function resolveIcon(
  icon: string | ImageMetadata | undefined,
  { required = true }: { required?: boolean } = {},
): ResolvedIcon {
  if (icon === undefined) {
    return missingIcon(required, '[resolveIcon] icon is required');
  }
  if (typeof icon !== 'string') return { type: 'image', src: icon };
  const normalizedIcon = icon.replace(LEADING_SLASHES_RE, '');
  if (SVG_EXT_RE.test(normalizedIcon)) {
    const svg = rawSvgIcons[`/src/assets/icons/${normalizedIcon}`];
    if (!svg) {
      return missingIcon(
        required,
        `[resolveIcon] svg icon not found: src/assets/icons/${normalizedIcon}`,
      );
    }
    return { type: 'raw', svg: svg.replace(XML_DECL_RE, '') };
  }
  if (RASTER_EXT_RE.test(normalizedIcon)) {
    const src = rasterIcons[`/src/assets/icons/${normalizedIcon}`];
    if (!src) {
      return missingIcon(
        required,
        `[resolveIcon] raster icon not found: src/assets/icons/${normalizedIcon}`,
      );
    }
    return { type: 'image', src };
  }
  // Bare name → iconify/local astro-icon name; a `dir/name` path must exist
  // as an svg file (astro-icon renders it mono), otherwise it's a mistake.
  if (
    normalizedIcon.includes('/') &&
    !Object.hasOwn(rawSvgIcons, `/src/assets/icons/${normalizedIcon}.svg`)
  ) {
    return missingIcon(
      required,
      `[resolveIcon] local icon not found: src/assets/icons/${normalizedIcon}.svg`,
    );
  }
  return { type: 'icon', name: normalizedIcon };
}
