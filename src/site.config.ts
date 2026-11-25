import type { ShareKey } from './utils/share';

export const siteConfig: SiteConfig = {
  // [Basic]
  /** 站点标题：metadata、浏览器标签页与顶栏文字标题 */
  title: 'Astro Folio',
  /** [可选] 浏览器标签页标题分隔符（默认 `' | '`，如 `文章标题 | 站点标题`） */
  // titleDelimiter: ' | ',
  /** 作者名：`<meta name="author">`、版权卡片与页脚 © 行 */
  author: 'Folio',
  /** 站点描述：页面 meta 与 RSS `<description>` */
  description: 'An astro theme.',
  /** 站点绝对 URL：生成 canonical / OG / sitemap / RSS 链接（可被环境变量 `SITE_URL` 覆盖） */
  siteUrl: 'https://aelyhl.github.io',
  /** 区域与日期格式：独立控制页面语言（同时派生 `og:locale`）、时区与日期展示样式 */
  locale: {
    /** BCP 47 语言标签（如 `'zh-CN'` / `'en-US'` / `'ja-JP'`）：控制 `<html lang>`、RSS `<language>`、标签排序，并自动派生 `og:locale`（`-` 转 `_`） */
    lang: 'zh-CN',
    /** IANA 时区名（如 `'Asia/Shanghai'` / `'UTC'` / `'America/New_York'`）：全站日期、年份与过时提醒统一按此时区计算，不受构建机时区影响 */
    timeZone: 'Asia/Shanghai',
    /** 日期格式化使用的 BCP 47 语言标签（独立于页面 `lang`，如 `'en-US'` / `'en-CA'` / `'zh-CN'`） */
    dateLocale: 'en-US',
    /**
     * 透传给 `Intl.DateTimeFormat` 的默认日期选项（控制全站日期展示格式）：
     * - `year`: `'numeric'` | `'2-digit'`
     * - `month`: `'numeric'` | `'2-digit'` | `'short'` | `'long'` | `'narrow'`
     * - `day`: `'numeric'` | `'2-digit'`
     * - 也支持 `dateStyle`: `'full'` | `'long'` | `'medium'` | `'short'`
     * 注：归档月日视图会自动去掉 `year`，使用 `dateStyle` 时回退为 `month: 'short', day: 'numeric'`。
     */
    dateOptions: {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    },
  },
  /** [可选] 头像：支持 `src/assets/*`（构建期优化）、`public/*`（如 `'/avatar.png'`）或远程 `http(s)://` URL；省略或留空自动探测 `src/assets/avatar.*` */
  // avatar: 'src/assets/avatar.png',
  /** 默认社交分享卡片图（`og:image` / `twitter:image`）：支持 `public/*` 路径（如 `'/og-default.jpg'`）或远程 `http(s)://` URL */
  socialCard: '/og-default.jpg',
  /**
   * [可选] 注入到 `<head>` 的额外标签（分析脚本、站长验证 meta、自定义字体 link 等）：
   * - `tag`: `'meta'` | `'link'` | `'script'`
   * - `attrs`: `{ [key]: string | boolean }`
   * - `content`: 仅 `tag: 'script'` 支持内联脚本内容
   */
  // head: [
  //   { tag: 'meta', attrs: { name: 'google-site-verification', content: 'xxx' } },
  //   {
  //     tag: 'script',
  //     attrs: { defer: true, src: 'https://cloud.umami.is/script.js', 'data-website-id': 'xxx' },
  //   },
  // ],

  // [Header]
  /**
   * [可选] 顶栏自定义 Logo（省略或留空仅显示文字标题）：
   * - 单图字符串：支持 `public/*` 路径（如 `'/logo.svg'`）或远程 URL，不支持 `src/assets/*`
   * - 双色对象：`{ light, dark, alt? }`（与站点标题并列展示时留空或省略 `alt` 以避免读屏重复朗读）
   */
  // logo: {
  //   light: '/logo-light.svg',
  //   dark: '/logo-dark.svg',
  //   alt: '',
  // },
  /** 顶部导航菜单（顺序即渲染序；`href` 支持站内路径或外部链接） */
  nav: [
    { label: 'Docs', href: '/docs' },
    { label: 'Blog', href: '/blog' },
    { label: 'Moments', href: '/moments' },
    { label: 'Projects', href: '/projects' },
    { label: 'About', href: '/about' },
  ],

  // [Social]
  /** 页脚社交图标列表（顺序即渲染序，`[]` 隐藏；`icon` 支持已安装的 Iconify 集如 `lucide:*` / `mingcute:*` / `devicon:*` 或 `src/assets/icons/` 本地 SVG 名；`href` 支持外链、站内路径或 `mailto:`） */
  social: [
    {
      icon: 'mingcute:github-line',
      label: 'GitHub',
      href: 'https://github.com/AelyhL/astro-folio',
    },
  ],

  // [Content]
  /** 首页近期文章展示条数（正整数） */
  homePostLimit: 5,
  /** 博客侧边栏标签云最多展示条数（正整数） */
  sidebarTagLimit: 18,
  /** 博客列表每页条数（正整数，自动向下取整且最小为 1） */
  blogPageSize: 8,
  /** 随笔列表每页条数（正整数，自动向下取整且最小为 1） */
  momentsPageSize: 16,
  /** 文章发布/更新满 1 年时在详情页展示过时提醒（单篇可用 frontmatter `outdatedNotice: false` 关闭） */
  outdatedNotice: true,
  /** 代码块行号开关：`true` 显示行号，`false` 隐藏 */
  codeLineNumbers: false,
  /** 正文 Markdown 外部链接处理：`newTab` 控制是否新标签页打开（附 `noopener noreferrer`），`marker` 可选追加在文字外链末尾的标记（如 `'↗'`，留空 `''` 或省略不显示） */
  externalLinks: {
    newTab: true,
    marker: '',
  },
  /** 文末版权卡片协议：`enable` 为全局开关（单篇可用 frontmatter `license: false` 关闭），`name` 为协议展示名，`url` 为协议详情链接 */
  license: {
    enable: true,
    name: 'CC BY-NC-SA 4.0',
    url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  },
  /**
   * 版权卡片分享按钮（顺序即渲染序，`[]` 隐藏）：
   * 可选：`'x'` | `'bluesky'` | `'threads'` | `'facebook'` | `'linkedin'` | `'reddit'` | `'telegram'` | `'whatsapp'` | `'weibo'` | `'qq'` | `'wechat'`（触发二维码弹层）| `'email'`
   */
  share: [],

  // [Feeds]
  /** RSS 订阅：`enable: false` 时不生成 `/rss.xml` 并隐藏页脚图标与 `<link>`；`collections` 内置可选 `'blog'` | `'moments'`，也支持 `src/content.config.ts` 中新增的自定义集合名 */
  rss: {
    enable: true,
    collections: ['blog'],
  },

  // [Footer]
  footer: {
    /** 页脚中部 “Powered by Astro & Folio” */
    poweredBy: true,
    /** [可选] 版权行模板：支持 `{year}`（智能年份）与 `{author}`（作者名）；省略或 `''` 整行隐藏 */
    copyright: '© {year} {author}',
    /** [可选] 版权起始年（仅 `copyright` 启用时生效）：早于当前年时显示 `起始年 - 当前年`，否则显示当前单年 */
    copyrightSince: 2026,
    /** [可选] 页脚左下法务/备案条目（按序渲染；`text` 必填，`url` 可选——有 `url` 为链接否则纯文本） */
    // legal: [
    //   { text: '京ICP备XXXXXXXX号', url: 'https://beian.miit.gov.cn/' },
    //   { text: '京公网安备XXXXXXXX号', url: 'https://beian.mps.gov.cn/' },
    //   // 其他地区示例：{ text: 'Impressum', url: '/imprint' }、{ text: 'Privacy', url: '/privacy' }
    // ],
  },
};

interface SiteLocaleConfig {
  /** BCP 47 语言标签（如 `'zh-CN'`），同时派生 `og:locale` */
  lang: string;
  /** IANA 时区名（如 `'Asia/Shanghai'`） */
  timeZone: string;
  /** 日期格式化 BCP 47 语言标签（如 `'en-US'`） */
  dateLocale: string;
  /** 透传给 `Intl.DateTimeFormat` 的默认日期选项 */
  dateOptions: Intl.DateTimeFormatOptions;
}

export type SiteHeadTag =
  | { tag: 'meta' | 'link'; attrs?: Record<string, string | boolean> }
  | { tag: 'script'; attrs?: Record<string, string | boolean>; content?: string };

/** 单图路径/URL，或 `{ light, dark, alt? }` 双色对象（支持 `public/*` 与远程 URL，不支持 `src/assets/*`） */
type SiteLogoConfig =
  | string
  | {
      light: string;
      dark: string;
      alt?: string;
    };

interface ExternalLinksConfig {
  newTab: boolean;
  /** 可选追加在正文文字外链末尾的标记（如 `'↗'`） */
  marker?: string;
}

interface NavItem {
  label: string;
  href: string;
}

interface SocialItem {
  /** Iconify 图标名（如 `'mingcute:github-line'`）或 `src/assets/icons/` 本地 SVG 名 */
  icon: string;
  label: string;
  href: string;
}

/** 内置 `'blog' | 'moments'`，也支持 `src/content.config.ts` 中新增的集合名 */
type RssCollection = 'blog' | 'moments' | (string & {});

export interface SiteConfig {
  title: string;
  /** 标签页标题分隔符，默认 `' | '` */
  titleDelimiter?: string;
  author: string;
  description: string;
  /** 站点绝对 URL（可被环境变量 `SITE_URL` 覆盖） */
  siteUrl: string;
  locale: SiteLocaleConfig;
  /** 支持 `src/assets/*`、`public/*` 或远程 URL；省略或留空自动探测 `src/assets/avatar.*` */
  avatar?: string;
  /** 默认社交分享图（`public/*` 路径或远程 URL） */
  socialCard: string;
  head?: SiteHeadTag[];
  /** 省略或留空仅显示文字标题 */
  logo?: SiteLogoConfig;
  nav: NavItem[];
  social: SocialItem[];
  homePostLimit: number;
  sidebarTagLimit: number;
  blogPageSize: number;
  momentsPageSize: number;
  outdatedNotice: boolean;
  codeLineNumbers: boolean;
  externalLinks: ExternalLinksConfig;
  license: {
    enable: boolean;
    name: string;
    url: string;
  };
  /** 分享按钮 key（见 `utils/share.ts`），`wechat` 触发二维码弹层 */
  share: ShareKey[];
  rss: {
    enable: boolean;
    collections: RssCollection[];
  };
  footer: {
    poweredBy: boolean;
    /** `{year}` `{author}` 占位模板；省略或 `''` 隐藏 */
    copyright?: string;
    /** 版权起始年（仅 `copyright` 启用时生效） */
    copyrightSince?: number;
    legal?: Array<{ text: string; url?: string }>;
  };
}
