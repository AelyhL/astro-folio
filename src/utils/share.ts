/**
 * 分享平台注册表：`siteConfig.share` 按 key 数组勾选渲染。
 * `url` 构建分享 intent 链接；无 `url` 的条目（wechat）触发版权卡二维码弹层。
 */

interface ShareContext {
  title: string;
  url: string;
  author: string;
}

interface ShareTarget {
  icon: string;
  /** aria-label / title 提示 */
  name: string;
  url?: (ctx: ShareContext) => string;
}

const enc = encodeURIComponent;

export const SHARE_TARGETS = {
  x: {
    icon: 'mingcute:social-x-line',
    name: 'X',
    url: ({ title, url, author }) =>
      `https://x.com/intent/tweet?text=${enc(title)}&url=${enc(url)}&via=${enc(author)}`,
  },
  bluesky: {
    icon: 'mingcute:bluesky-social-line',
    name: 'Bluesky',
    url: ({ title, url }) => `https://bsky.app/intent/compose?text=${enc(`${title}\n${url}`)}`,
  },
  threads: {
    icon: 'mingcute:threads-line',
    name: 'Threads',
    url: ({ title, url }) => `https://www.threads.net/intent/post?text=${enc(`${title}\n${url}`)}`,
  },
  facebook: {
    icon: 'mingcute:facebook-line',
    name: 'Facebook',
    url: ({ url }) => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
  },
  linkedin: {
    icon: 'mingcute:linkedin-line',
    name: 'LinkedIn',
    url: ({ url }) => `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`,
  },
  reddit: {
    icon: 'mingcute:reddit-line',
    name: 'Reddit',
    url: ({ title, url }) => `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(title)}`,
  },
  telegram: {
    icon: 'mingcute:telegram-line',
    name: 'Telegram',
    url: ({ title, url }) => `https://t.me/share/url?url=${enc(url)}&text=${enc(title)}`,
  },
  whatsapp: {
    icon: 'mingcute:whatsapp-line',
    name: 'WhatsApp',
    url: ({ title, url }) => `https://wa.me/?text=${enc(`${title}\n${url}`)}`,
  },
  weibo: {
    icon: 'mingcute:weibo-line',
    name: 'Weibo',
    url: ({ title, url }) =>
      `https://service.weibo.com/share/share.php?url=${enc(url)}&title=${enc(title)}`,
  },
  qq: {
    icon: 'mingcute:qq-line',
    name: 'QQ',
    url: ({ title, url }) =>
      `https://connect.qq.com/widget/shareqq/index.html?url=${enc(url)}&title=${enc(title)}`,
  },
  wechat: {
    icon: 'mingcute:wechat-line',
    name: 'WeChat',
    // 微信无 Web 分享协议：此键渲染为按钮，点击打开版权卡二维码弹层供扫码分享
  },
  email: {
    icon: 'lucide:mail',
    name: 'Email',
    url: ({ title, url }) => `mailto:?subject=${enc(title)}&body=${enc(`${title}\n${url}`)}`,
  },
} satisfies Record<string, ShareTarget>;

export type ShareKey = keyof typeof SHARE_TARGETS;
