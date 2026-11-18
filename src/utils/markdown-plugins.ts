import type { SatteriProcessorOptions } from '@astrojs/markdown-satteri';
import { normalizeCodeText } from './text.ts';
import { isHttpUrl } from './url.ts';

type MdastPluginEntry = NonNullable<SatteriProcessorOptions['mdastPlugins']>[number];
type HastPluginEntry = NonNullable<SatteriProcessorOptions['hastPlugins']>[number];

const TITLE_META_RE = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)')/;
const EXCLUDED_HIGHLIGHT_LANGS = new Set(['mermaid', 'math']);

interface CodeBlockMeta {
  originalLang: string;
  title?: string;
}

const codeMetaByData = new WeakMap<Record<string, unknown>, Map<string, CodeBlockMeta[]>>();

function getOrCreateWeak<V>(
  map: WeakMap<Record<string, unknown>, V>,
  key: Record<string, unknown>,
  create: () => V,
): V {
  let value = map.get(key);
  if (!value) {
    value = create();
    map.set(key, value);
  }
  return value;
}

type HastPropValue = string | number | boolean | string[] | null | undefined;
interface HastElement {
  type: 'element';
  tagName: string;
  properties: Record<string, HastPropValue>;
  children: Array<HastElement | { type: 'text'; value: string }>;
}

function h(
  tagName: string,
  properties: Record<string, HastPropValue>,
  children: Array<HastElement | { type: 'text'; value: string }> = [],
): HastElement {
  return { type: 'element', tagName, properties, children };
}

/** Extract an optional `title="..."` or `title='...'` value from a fenced-code meta string. */
export function extractCodeFenceTitle(meta?: string | null): string | undefined {
  if (!meta) return undefined;
  const match = TITLE_META_RE.exec(meta);
  const title = (match?.[1] ?? match?.[2] ?? '').trim();
  return title || undefined;
}

function buildCodeKey(lang: string | undefined, code: string): string {
  const normalizedLang = (lang ?? '').trim().toLowerCase() || 'plaintext';
  return `${normalizedLang}\0${code}`;
}

export const normalizeCodeLangPlugin: MdastPluginEntry = {
  name: 'normalize-code-lang',
  code(node, ctx) {
    const originalLang = typeof node.lang === 'string' ? node.lang : '';
    const lower = originalLang.toLowerCase();
    if (EXCLUDED_HIGHLIGHT_LANGS.has(lower)) return;

    const key = buildCodeKey(lower, normalizeCodeText(node.value));
    const metaMap = getOrCreateWeak(codeMetaByData, ctx.data, () => new Map());
    const entry: CodeBlockMeta = {
      originalLang,
      title: extractCodeFenceTitle(node.meta),
    };
    const queue = metaMap.get(key);
    if (queue) {
      queue.push(entry);
    } else {
      metaMap.set(key, [entry]);
    }

    if (originalLang && lower !== originalLang) {
      ctx.setField(node, 'lang', lower);
    }
  },
};

const COPY_SVG_PROPS = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  width: '14',
  height: '14',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '2',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  ariaHidden: 'true',
} as const;

function createCopyButtonNode() {
  return h(
    'button',
    {
      type: 'button',
      className: [
        'code-copy',
        'data-[copied=true]:border-success/40!',
        'data-[copied=true]:text-success!',
      ],
      ariaLabel: 'Copy code',
      title: 'Copy code',
      dataPagefindIgnore: '',
    },
    [
      h('svg', { ...COPY_SVG_PROPS, dataCopyIcon: 'idle' }, [
        h('rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }),
        h('path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }),
      ]),
      h('svg', { ...COPY_SVG_PROPS, dataCopyIcon: 'done', className: ['hidden'] }, [
        h('path', { d: 'M20 6 9 17l-5-5' }),
      ]),
    ],
  );
}

function readTokenList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .flatMap((item) => (typeof item === 'string' ? item.split(/\s+/) : []))
      .filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw.split(/\s+/).filter(Boolean);
  }
  return [];
}

function readClassList(properties: Record<string, unknown> | undefined): string[] {
  if (!properties) return [];
  return readTokenList(properties.className ?? properties.class);
}

export const codeBlockEnhancePlugin: HastPluginEntry = {
  name: 'code-block-enhance',
  element: {
    filter: ['pre'],
    visit(node, ctx) {
      const classList = readClassList(node.properties);
      if (!classList.includes('astro-code')) return;

      const props = node.properties;
      const langPropKey =
        typeof props?.dataLanguage === 'string'
          ? 'dataLanguage'
          : typeof props?.['data-language'] === 'string'
            ? 'data-language'
            : null;
      let dataLang = langPropKey ? (props?.[langPropKey] as string) : '';
      if (dataLang.toLowerCase() === 'mermaid') return;

      const code = normalizeCodeText(ctx.textContent(node));
      const codeKey = buildCodeKey(dataLang, code);
      const meta = codeMetaByData.get(ctx.data)?.get(codeKey)?.shift();

      if (
        meta?.originalLang &&
        dataLang &&
        langPropKey &&
        meta.originalLang.toLowerCase() === dataLang.toLowerCase() &&
        meta.originalLang !== dataLang
      ) {
        ctx.setProperty(node, langPropKey, meta.originalLang);
        dataLang = meta.originalLang;
      }

      let title = '';
      if (meta?.title) {
        title = meta.title;
        ctx.setProperty(node, 'dataTitle', title);
      }

      const label =
        title || (dataLang && dataLang.toLowerCase() !== 'plaintext' ? dataLang.trim() : '');

      const wrapperChildren = [];
      if (label) {
        wrapperChildren.push(
          h('span', { className: ['code-meta'], dataPagefindIgnore: '' }, [
            { type: 'text' as const, value: label },
          ]),
        );
      }
      wrapperChildren.push(createCopyButtonNode());

      ctx.wrapNode(node, {
        type: 'element',
        tagName: 'div',
        properties: { className: ['code-block'] },
        children: wrapperChildren,
      });
    },
  },
};

const MEDIA_TAG_NAMES = new Set([
  'img',
  'picture',
  'svg',
  'video',
  'audio',
  'canvas',
  'iframe',
  'object',
]);

function parseOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

function hasNonMediaText(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const record = node as {
    type?: unknown;
    tagName?: unknown;
    value?: unknown;
    children?: unknown;
  };
  if (record.type === 'text') {
    return typeof record.value === 'string' && record.value.trim().length > 0;
  }
  if (record.type === 'mdxTextExpression' || record.type === 'mdxFlowExpression') {
    return true;
  }
  if (
    record.type === 'element' &&
    typeof record.tagName === 'string' &&
    MEDIA_TAG_NAMES.has(record.tagName.toLowerCase())
  ) {
    return false;
  }
  if (Array.isArray(record.children)) {
    return record.children.some((child) => hasNonMediaText(child));
  }
  return false;
}

interface ExternalLinksPluginOptions {
  siteUrl?: string;
  newTab?: boolean;
  marker?: string;
}

export function createExternalLinksPlugin(
  options: ExternalLinksPluginOptions = {},
): HastPluginEntry {
  const siteOrigin = parseOrigin(options.siteUrl);
  const newTab = options.newTab !== false;
  const marker =
    typeof options.marker === 'string' && options.marker.trim().length > 0 ? options.marker : '';

  return {
    name: 'external-links',
    element: {
      filter: ['a'],
      visit(node, ctx) {
        if (!newTab && !marker) return;

        const href = typeof node.properties?.href === 'string' ? node.properties.href.trim() : '';
        if (!isHttpUrl(href)) return;

        const hrefOrigin = parseOrigin(href);
        if (!hrefOrigin) return;
        if (siteOrigin && hrefOrigin === siteOrigin) return;

        if (newTab) {
          const existingTarget =
            typeof node.properties?.target === 'string' ? node.properties.target.trim() : '';
          if (!existingTarget) {
            ctx.setProperty(node, 'target', '_blank');
          }

          const existingRel = readTokenList(node.properties?.rel);
          const relTokens: string[] = [];
          const seen = new Set<string>();
          for (const token of [...existingRel, 'noopener', 'noreferrer']) {
            const lower = token.toLowerCase();
            if (seen.has(lower)) continue;
            seen.add(lower);
            relTokens.push(token);
          }
          ctx.setProperty(node, 'rel', relTokens.join(' '));
        }

        if (marker && hasNonMediaText(node)) {
          ctx.appendChild(node, {
            type: 'element',
            tagName: 'span',
            properties: {
              className: ['external-link-marker'],
              ariaHidden: 'true',
            },
            children: [{ type: 'text', value: marker }],
          });
        }
      },
    },
  };
}
