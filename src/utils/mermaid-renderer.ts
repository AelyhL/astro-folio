import { THEME_COLORS, type ThemeName } from './theme';

type MermaidAPI = typeof import('mermaid')['default'];

interface MermaidPalette {
  darkMode: boolean;
  base: string;
  primary: string;
  secondary: string;
  tertiary: string;
  text: string;
  blue: string;
  lavender: string;
  mauve: string;
  line: string;
  borderMuted: string;
  labelBorder: string;
  yellow: string;
}

function buildThemeVariables(p: MermaidPalette): Record<string, string | boolean> {
  return {
    darkMode: p.darkMode,
    background: p.base,
    primaryColor: p.primary,
    primaryTextColor: p.text,
    primaryBorderColor: p.blue,
    secondaryColor: p.secondary,
    secondaryTextColor: p.text,
    secondaryBorderColor: p.lavender,
    tertiaryColor: p.tertiary,
    tertiaryTextColor: p.text,
    tertiaryBorderColor: p.mauve,
    lineColor: p.line,
    textColor: p.text,
    mainBkg: p.primary,
    nodeBorder: p.blue,
    clusterBkg: p.secondary,
    clusterBorder: p.borderMuted,
    titleColor: p.text,
    edgeLabelBackground: p.base,
    actorBkg: p.primary,
    actorBorder: p.blue,
    actorTextColor: p.text,
    actorLineColor: p.borderMuted,
    signalColor: p.text,
    signalTextColor: p.text,
    labelBoxBkgColor: p.primary,
    labelBoxBorderColor: p.labelBorder,
    labelTextColor: p.text,
    loopTextColor: p.text,
    noteBkgColor: p.tertiary,
    noteBorderColor: p.yellow,
    noteTextColor: p.text,
    activationBkgColor: p.tertiary,
    activationBorderColor: p.lavender,
  };
}

// Hex values below must stay in sync with the Catppuccin Latte/Mocha tokens in src/styles/global.css.
const MERMAID_THEME_VARIABLES: Record<ThemeName, Record<string, string | boolean>> = {
  latte: buildThemeVariables({
    darkMode: false,
    base: THEME_COLORS.latte,
    primary: '#e6e9ef',
    secondary: '#dce0e8',
    tertiary: '#ccd0da',
    text: '#4c4f69',
    blue: '#1e66f5',
    lavender: '#7287fd',
    mauve: '#8839ef',
    line: '#7c7f93',
    borderMuted: '#9ca0b0',
    labelBorder: '#bcc0cc',
    yellow: '#df8e1d',
  }),
  mocha: buildThemeVariables({
    darkMode: true,
    base: THEME_COLORS.mocha,
    primary: '#313244',
    secondary: '#181825',
    tertiary: '#45475a',
    text: '#cdd6f4',
    blue: '#89b4fa',
    lavender: '#b4befe',
    mauve: '#cba6f7',
    line: '#9399b2',
    borderMuted: '#6c7086',
    labelBorder: '#45475a',
    yellow: '#f9e2af',
  }),
};

let mermaidPromise: Promise<MermaidAPI> | null = null;
let lastInitializedTheme: ThemeName | null = null;
let themeObserver: MutationObserver | null = null;
let renderGeneration = 0;
let renderQueue: Promise<void> = Promise.resolve();

function loadMermaid(): Promise<MermaidAPI> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid')
      .then((mod) => mod.default)
      .catch((error) => {
        mermaidPromise = null;
        throw error;
      });
  }
  return mermaidPromise;
}

function cleanupMermaid(): void {
  renderGeneration += 1;
  themeObserver?.disconnect();
  themeObserver = null;
}

function getActiveTheme(): ThemeName {
  return document.documentElement.getAttribute('data-theme') === 'mocha' ? 'mocha' : 'latte';
}

function prepareMermaidContainers(): HTMLElement[] {
  const codeNodes = document.querySelectorAll<HTMLElement>('pre > code.language-mermaid');
  for (const codeNode of codeNodes) {
    const pre = codeNode.parentElement;
    if (!pre) continue;
    const source = codeNode.textContent?.trim() ?? '';
    const container = document.createElement('div');
    container.className = 'mermaid';
    container.setAttribute('data-mermaid-source', source);
    container.textContent = source;
    pre.replaceWith(container);
  }

  const containers = Array.from(document.querySelectorAll<HTMLElement>('.mermaid'));
  for (const container of containers) {
    if (!container.hasAttribute('data-mermaid-source')) {
      container.setAttribute('data-mermaid-source', container.textContent?.trim() ?? '');
    }
  }

  return containers;
}

async function renderAllMermaid(
  mermaid: MermaidAPI,
  containers: HTMLElement[],
  generation: number,
  signal: AbortSignal,
): Promise<ThemeName | null> {
  if (signal.aborted || generation !== renderGeneration) return null;

  const theme = getActiveTheme();
  if (lastInitializedTheme !== theme) {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      suppressErrorRendering: true,
      themeVariables: MERMAID_THEME_VARIABLES[theme],
    });
    lastInitializedTheme = theme;
  }

  for (let index = 0; index < containers.length; index += 1) {
    if (signal.aborted || generation !== renderGeneration) return null;
    const container = containers[index];
    if (!container.isConnected) continue;
    const source = container.getAttribute('data-mermaid-source') ?? '';
    if (!source) continue;

    try {
      const id = `folio-mermaid-${generation}-${index}`;
      const { svg, bindFunctions } = await mermaid.render(id, source);
      if (signal.aborted || generation !== renderGeneration) return null;
      container.innerHTML = svg;
      container.removeAttribute('data-mermaid-error');
      container.setAttribute('data-mermaid-rendered', 'true');
      container.setAttribute('data-mermaid-theme', theme);
      bindFunctions?.(container);
    } catch {
      if (signal.aborted || generation !== renderGeneration) return null;
      // Fallback to raw Mermaid source text if parsing/rendering fails.
      container.textContent = source;
      container.removeAttribute('data-mermaid-rendered');
      container.removeAttribute('data-mermaid-theme');
      container.setAttribute('data-mermaid-error', 'true');
    }
  }

  return theme;
}

export function initMermaidPage(signal: AbortSignal): void {
  cleanupMermaid();
  const containers = prepareMermaidContainers();
  if (containers.length === 0 || signal.aborted) return;

  let currentTheme = getActiveTheme();

  const enqueueRender = () => {
    renderGeneration += 1;
    const generation = renderGeneration;

    renderQueue = renderQueue
      .catch(() => {})
      .then(async () => {
        if (signal.aborted || generation !== renderGeneration) return;
        let mermaid: MermaidAPI;
        try {
          mermaid = await loadMermaid();
        } catch {
          return;
        }
        if (signal.aborted || generation !== renderGeneration) return;

        const activeContainers = Array.from(
          document.querySelectorAll<HTMLElement>('.mermaid[data-mermaid-source]'),
        );
        if (activeContainers.length === 0) return;

        const renderedTheme = await renderAllMermaid(mermaid, activeContainers, generation, signal);
        if (
          renderedTheme !== null &&
          !signal.aborted &&
          generation === renderGeneration &&
          getActiveTheme() !== renderedTheme
        ) {
          currentTheme = getActiveTheme();
          enqueueRender();
        }
      });
  };

  // Observe theme changes immediately so toggles during chunk download or render are never dropped.
  themeObserver = new MutationObserver(() => {
    if (signal.aborted) return;
    const nextTheme = getActiveTheme();
    if (nextTheme === currentTheme) return;
    currentTheme = nextTheme;
    enqueueRender();
  });

  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  signal.addEventListener('abort', cleanupMermaid, { once: true });

  const needsInitialRender = containers.some(
    (container) =>
      container.getAttribute('data-mermaid-rendered') !== 'true' ||
      container.getAttribute('data-mermaid-theme') !== currentTheme,
  );
  if (needsInitialRender) {
    enqueueRender();
  }
}
