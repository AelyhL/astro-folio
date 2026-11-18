/**
 * `data-theme` 名 → 页面底色（必须与 global.css 对应主题的 `--color-base-100` 同步）。
 * 供 `<meta name="theme-color">`、`site.webmanifest` 与 BaseLayout 主题切换内联脚本共用。
 */
export const THEME_COLORS = {
  latte: '#eff1f5', // Catppuccin Latte Base
  mocha: '#1e1e2e', // Catppuccin Mocha Base
} as const;

export type ThemeName = keyof typeof THEME_COLORS;
export type ThemeMode = 'system' | 'light' | 'dark';

declare global {
  interface Window {
    __folioSetThemeMode?: (mode: ThemeMode) => void;
    __folioThemeBound?: boolean;
  }
}
