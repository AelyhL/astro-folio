import type { APIRoute } from 'astro';
import { siteConfig } from '../site.config';
import { THEME_COLORS } from '../utils/theme';
import { BASE_PATH, url } from '../utils/url';

interface WebManifestIcon {
  src: string;
  sizes: string;
  type: string;
}

interface WebAppManifest {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  icons: WebManifestIcon[];
  theme_color: string;
  background_color: string;
  display: 'standalone';
}

// 动态路由而非 public/ 静态文件：图标路径与站名才能吃到 url() 的
// BASE_PATH 前缀和 siteConfig 单一数据源（子路径部署下静态 manifest 的 /favicon/... 会 404）。
export const GET: APIRoute = () => {
  const siteName = siteConfig.title.trim() || 'Folio';
  const manifest: WebAppManifest = {
    name: siteName,
    short_name: siteName,
    start_url: url('/'),
    scope: `${BASE_PATH}/`,
    icons: [
      {
        src: url('/favicon/android-chrome-192x192.png'),
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: url('/favicon/android-chrome-512x512.png'),
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    theme_color: THEME_COLORS.latte,
    background_color: THEME_COLORS.latte,
    display: 'standalone',
  };

  return new Response(JSON.stringify(manifest), {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
};
