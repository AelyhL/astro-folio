import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  codeBlockEnhancePlugin,
  createExternalLinksPlugin,
  extractCodeFenceTitle,
  normalizeCodeLangPlugin,
} from '../src/utils/markdown-plugins.ts';

interface MockNode {
  type: string;
  tagName?: string;
  value?: string;
  lang?: string;
  meta?: string;
  properties?: Record<string, unknown>;
  children?: MockNode[];
}

function getTextContent(node: MockNode): string {
  if (typeof node.value === 'string') return node.value;
  if (!Array.isArray(node.children)) return '';
  return node.children.map(getTextContent).join('');
}

function createMockCtx(data: Record<string, unknown> = {}) {
  return {
    data,
    textContent: getTextContent,
    setField(node: MockNode, field: string, value: unknown) {
      (node as unknown as Record<string, unknown>)[field] = value;
    },
    setProperty(node: MockNode, key: string, value: unknown) {
      node.properties ??= {};
      node.properties[key] = value;
    },
    wrapNode(node: MockNode, wrapper: MockNode) {
      wrapper.children = [node, ...(wrapper.children ?? [])];
      return wrapper;
    },
    appendChild(node: MockNode, child: MockNode) {
      node.children ??= [];
      node.children.push(child);
    },
  };
}

function asMdastPlugin(entry: unknown): {
  code?: (node: never, ctx: never) => void;
} {
  assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry));
  return entry as {
    code?: (node: never, ctx: never) => void;
  };
}

function asHastPlugin(entry: unknown): {
  element?: { visit: (node: never, ctx: never) => void };
} {
  assert.ok(entry && typeof entry === 'object' && !Array.isArray(entry));
  return entry as {
    element?: { visit: (node: never, ctx: never) => void };
  };
}

describe('extractCodeFenceTitle', () => {
  it('extracts double- and single-quoted titles', () => {
    assert.equal(extractCodeFenceTitle('title="src/app.ts"'), 'src/app.ts');
    assert.equal(extractCodeFenceTitle("other title='main.py'"), 'main.py');
  });

  it('returns undefined for missing or empty titles', () => {
    assert.equal(extractCodeFenceTitle(undefined), undefined);
    assert.equal(extractCodeFenceTitle('linenos'), undefined);
    assert.equal(extractCodeFenceTitle('title=""'), undefined);
  });
});

describe('codeBlockEnhancePlugin & normalizeCodeLangPlugin', () => {
  it('preserves original lang casing and skips title parsing on untitled docs', () => {
    const data: Record<string, unknown> = {};
    const ctx = createMockCtx(data);
    const mdNode: MockNode = { type: 'code', lang: 'TypeScript', value: 'const x = 1;\n' };
    asMdastPlugin(normalizeCodeLangPlugin).code?.(mdNode as never, ctx as never);
    assert.equal(mdNode.lang, 'typescript');

    let wrapped: MockNode | undefined;
    const preNode: MockNode = {
      type: 'element',
      tagName: 'pre',
      properties: { className: ['astro-code'], dataLanguage: 'typescript' },
      children: [{ type: 'text', value: 'const x = 1;\n' }],
    };
    const enhanceCtx = {
      ...ctx,
      wrapNode(node: MockNode, wrapper: MockNode) {
        wrapped = { ...wrapper, children: [node, ...(wrapper.children ?? [])] };
        return wrapped;
      },
    };

    const plugin = asHastPlugin(codeBlockEnhancePlugin);
    plugin.element?.visit(preNode as never, enhanceCtx as never);

    assert.equal(preNode.properties?.dataLanguage, 'TypeScript');
    assert.equal(preNode.properties?.dataTitle, undefined);
    const meta = wrapped?.children?.find(
      (c) => Array.isArray(c.properties?.className) && c.properties.className.includes('code-meta'),
    );
    assert.equal(meta?.children?.[0]?.value, 'TypeScript');
  });

  it('attaches dataTitle from fenced-code meta collected in the mdast pass', () => {
    const data: Record<string, unknown> = {};
    const ctx = createMockCtx(data);
    asMdastPlugin(normalizeCodeLangPlugin).code?.(
      { type: 'code', lang: 'ts', meta: 'title="demo.ts"', value: 'const x = 1;\n' } as never,
      ctx as never,
    );

    const preNode: MockNode = {
      type: 'element',
      tagName: 'pre',
      properties: { className: ['astro-code'], dataLanguage: 'ts' },
      children: [{ type: 'text', value: 'const x = 1;\n' }],
    };
    const plugin = asHastPlugin(codeBlockEnhancePlugin);
    plugin.element?.visit(preNode as never, ctx as never);
    assert.equal(preNode.properties?.dataTitle, 'demo.ts');
  });

  it('keeps duplicate titled blocks in document order', () => {
    const data: Record<string, unknown> = {};
    const ctx = createMockCtx(data);
    const mdast = asMdastPlugin(normalizeCodeLangPlugin);
    for (const meta of ['title="first.ts"', undefined, 'title="second.ts"']) {
      mdast.code?.(
        { type: 'code', lang: 'ts', ...(meta ? { meta } : {}), value: 'const x = 1;\n' } as never,
        ctx as never,
      );
    }

    const plugin = asHastPlugin(codeBlockEnhancePlugin);
    const titles: unknown[] = [];
    for (let i = 0; i < 3; i += 1) {
      const preNode: MockNode = {
        type: 'element',
        tagName: 'pre',
        properties: { className: ['astro-code'], dataLanguage: 'ts' },
        children: [{ type: 'text', value: 'const x = 1;\n' }],
      };
      plugin.element?.visit(preNode as never, ctx as never);
      titles.push(preNode.properties?.dataTitle);
    }
    assert.deepEqual(titles, ['first.ts', undefined, 'second.ts']);
  });
});

describe('createExternalLinksPlugin', () => {
  it('adds target="_blank" and rel="noopener noreferrer" to external http/https links', () => {
    const plugin = asHastPlugin(createExternalLinksPlugin({ siteUrl: 'https://example.com' }));
    const ctx = createMockCtx();

    const httpsLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build/docs' },
      children: [{ type: 'text', value: 'Astro Docs' }],
    };
    const httpLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'http://example.org' },
      children: [{ type: 'text', value: 'Example Org' }],
    };

    plugin.element?.visit(httpsLink as never, ctx as never);
    plugin.element?.visit(httpLink as never, ctx as never);

    assert.equal(httpsLink.properties?.target, '_blank');
    assert.equal(httpsLink.properties?.rel, 'noopener noreferrer');
    assert.equal(httpsLink.children?.length, 1);
    assert.equal(httpLink.properties?.target, '_blank');
    assert.equal(httpLink.properties?.rel, 'noopener noreferrer');
  });

  it('preserves existing rel tokens (string or array) and explicit target', () => {
    const plugin = asHastPlugin(createExternalLinksPlugin());
    const ctx = createMockCtx();

    const stringRelLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build', rel: 'me nofollow', target: '_self' },
      children: [{ type: 'text', value: 'Astro' }],
    };
    const arrayRelLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build', rel: ['external', 'noopener'] },
      children: [{ type: 'text', value: 'Astro' }],
    };

    plugin.element?.visit(stringRelLink as never, ctx as never);
    plugin.element?.visit(arrayRelLink as never, ctx as never);

    assert.equal(stringRelLink.properties?.target, '_self');
    assert.equal(stringRelLink.properties?.rel, 'me nofollow noopener noreferrer');
    assert.equal(arrayRelLink.properties?.target, '_blank');
    assert.equal(arrayRelLink.properties?.rel, 'external noopener noreferrer');
  });

  it('skips same-origin links matching siteUrl', () => {
    const plugin = asHastPlugin(
      createExternalLinksPlugin({ siteUrl: 'https://aelyhl.github.io/blog/', marker: '↗' }),
    );
    const ctx = createMockCtx();

    const sameOriginLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://AELYHL.GITHUB.IO/about' },
      children: [{ type: 'text', value: 'About' }],
    };
    const otherOriginLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://docs.astro.build' },
      children: [{ type: 'text', value: 'Docs' }],
    };

    plugin.element?.visit(sameOriginLink as never, ctx as never);
    plugin.element?.visit(otherOriginLink as never, ctx as never);

    assert.equal(sameOriginLink.properties?.target, undefined);
    assert.equal(sameOriginLink.properties?.rel, undefined);
    assert.equal(sameOriginLink.children?.length, 1);
    assert.equal(otherOriginLink.properties?.target, '_blank');
    assert.equal(otherOriginLink.children?.length, 2);
  });

  it('skips relative, hash, mailto, tel, and invalid links', () => {
    const plugin = asHastPlugin(
      createExternalLinksPlugin({ siteUrl: 'https://example.com', marker: '↗' }),
    );
    const ctx = createMockCtx();

    for (const href of ['/blog/post', './local', '#section', 'mailto:a@b.com', 'tel:+123456', '']) {
      const link: MockNode = {
        type: 'element',
        tagName: 'a',
        properties: { href },
        children: [{ type: 'text', value: 'Link' }],
      };
      plugin.element?.visit(link as never, ctx as never);
      assert.equal(link.properties?.target, undefined, `expected skip for ${href}`);
      assert.equal(link.properties?.rel, undefined, `expected skip for ${href}`);
      assert.equal(link.children?.length, 1, `expected no marker for ${href}`);
    }
  });

  it('appends marker for text links and skips image-only/media-only links', () => {
    const plugin = asHastPlugin(createExternalLinksPlugin({ marker: '↗' }));
    const ctx = createMockCtx();

    const textLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build' },
      children: [{ type: 'text', value: 'Astro' }],
    };
    const imgOnlyLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build' },
      children: [
        {
          type: 'element',
          tagName: 'img',
          properties: { src: '/logo.png', alt: 'Astro' },
          children: [],
        },
      ],
    };
    const pictureOnlyLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build' },
      children: [
        { type: 'text', value: '  ' },
        {
          type: 'element',
          tagName: 'picture',
          properties: {},
          children: [{ type: 'element', tagName: 'img', properties: { src: '/a.webp' } }],
        },
      ],
    };
    const svgWithTitleLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build' },
      children: [
        {
          type: 'element',
          tagName: 'svg',
          properties: {},
          children: [
            {
              type: 'element',
              tagName: 'title',
              properties: {},
              children: [{ type: 'text', value: 'Icon' }],
            },
          ],
        },
      ],
    };
    const imgAndTextLink: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build' },
      children: [
        { type: 'element', tagName: 'img', properties: { src: '/icon.png', alt: '' } },
        { type: 'text', value: 'Astro' },
      ],
    };

    plugin.element?.visit(textLink as never, ctx as never);
    plugin.element?.visit(imgOnlyLink as never, ctx as never);
    plugin.element?.visit(pictureOnlyLink as never, ctx as never);
    plugin.element?.visit(svgWithTitleLink as never, ctx as never);
    plugin.element?.visit(imgAndTextLink as never, ctx as never);

    assert.deepEqual(textLink.children?.at(-1), {
      type: 'element',
      tagName: 'span',
      properties: { className: ['external-link-marker'], ariaHidden: 'true' },
      children: [{ type: 'text', value: '↗' }],
    });
    assert.equal(imgOnlyLink.children?.length, 1);
    assert.equal(imgOnlyLink.properties?.target, '_blank');
    assert.equal(pictureOnlyLink.children?.length, 2);
    assert.equal(svgWithTitleLink.children?.length, 1);
    assert.equal(imgAndTextLink.children?.length, 3);
  });

  it('respects newTab: false while still appending marker when configured', () => {
    const plugin = asHastPlugin(createExternalLinksPlugin({ newTab: false, marker: ' ↗' }));
    const ctx = createMockCtx();

    const link: MockNode = {
      type: 'element',
      tagName: 'a',
      properties: { href: 'https://astro.build' },
      children: [{ type: 'text', value: 'Astro' }],
    };

    plugin.element?.visit(link as never, ctx as never);

    assert.equal(link.properties?.target, undefined);
    assert.equal(link.properties?.rel, undefined);
    assert.deepEqual(link.children?.at(-1), {
      type: 'element',
      tagName: 'span',
      properties: { className: ['external-link-marker'], ariaHidden: 'true' },
      children: [{ type: 'text', value: ' ↗' }],
    });
  });
});
