import { satteri, satteriHeadingIdsPlugin } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';
import icon from 'astro-icon';
import { satteriKatex } from 'satteri-katex';
import { siteConfig } from './src/site.config.ts';
import {
  codeBlockEnhancePlugin,
  createExternalLinksPlugin,
  normalizeCodeLangPlugin,
} from './src/utils/markdown-plugins.ts';
import { TRAILING_SLASH } from './src/utils/url.ts';

const siteUrl = process.env.SITE_URL || siteConfig.siteUrl;

export default defineConfig({
  output: 'static',
  site: siteUrl,
  base: process.env.BASE_PATH || '/',
  trailingSlash: TRAILING_SLASH,
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  build: {
    format: 'directory',
  },
  markdown: {
    processor: satteri({
      features: { math: true, rawHtml: true },
      mdastPlugins: [satteriKatex(), normalizeCodeLangPlugin],
      hastPlugins: [
        codeBlockEnhancePlugin,
        satteriHeadingIdsPlugin(),
        createExternalLinksPlugin({
          siteUrl,
          ...siteConfig.externalLinks,
        }),
      ],
    }),
    syntaxHighlight: {
      type: 'shiki',
      excludeLangs: ['mermaid', 'math'],
    },
    shikiConfig: {
      themes: {
        light: 'catppuccin-latte',
        dark: 'catppuccin-mocha',
      },
    },
  },
  integrations: [icon({ iconDir: 'src/assets/icons' }), mdx(), sitemap()],
  fonts: [
    {
      provider: fontProviders.fontshare(),
      name: 'Satoshi',
      cssVariable: '--font-satoshi',
      styles: ['normal', 'italic'],
      weights: ['300 900'],
      display: 'fallback',
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Geist Mono',
      cssVariable: '--font-geist-mono',
      styles: ['normal'],
      weights: ['100 900'],
      subsets: ['latin'],
      display: 'fallback',
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    define: {
      // Expose the route-URL convention to client bundles (e.g. SearchModal
      // canonicalizes Pagefind result URLs with it); process.env is absent
      // in the browser.
      'import.meta.env.TRAILING_SLASH': JSON.stringify(TRAILING_SLASH),
    },
  },
});
