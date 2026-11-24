import type { APIRoute } from 'astro';
import { siteConfig } from '../site.config';
import { url } from '../utils/url';

export const GET: APIRoute = ({ site }) => {
  const siteBase = site ?? new URL(siteConfig.siteUrl);
  const sitemapUrl = new URL(url('/sitemap-index.xml'), siteBase).href;

  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
