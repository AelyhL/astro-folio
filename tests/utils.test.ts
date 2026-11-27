import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveScopeLabel, scopePlaceholder } from '../src/utils/search.ts';
import { buildSectionLabels, parseSectionLabels, sectionLabel } from '../src/utils/sections.ts';
import { transformStepsHtml } from '../src/utils/steps.ts';
import { normalizeCodeText, normalizeLineEndings, truncateText } from '../src/utils/text.ts';
import {
  BASE_PATH,
  externalLinkAttrs,
  isHttpUrl,
  normalizePathname,
  parseTrailingSlash,
  resolveUrl,
  TRAILING_SLASH,
  toCanonicalUrl,
  url,
} from '../src/utils/url.ts';

describe('url.ts', () => {
  it('parses and validates TRAILING_SLASH values', () => {
    assert.equal(parseTrailingSlash(undefined), 'never');
    assert.equal(parseTrailingSlash(null), 'never');
    assert.equal(parseTrailingSlash(''), 'never');
    assert.equal(parseTrailingSlash('never'), 'never');
    assert.equal(parseTrailingSlash('always'), 'always');
    assert.equal(parseTrailingSlash(' ALWAYS '), 'always');
    assert.equal(parseTrailingSlash(' Never '), 'never');
    assert.throws(() => parseTrailingSlash('true'), /Invalid TRAILING_SLASH/);
    assert.throws(() => parseTrailingSlash('alway'), /Invalid TRAILING_SLASH/);
    assert.throws(() => parseTrailingSlash('ignore'), /Invalid TRAILING_SLASH/);
    assert.throws(() => parseTrailingSlash(true), /Invalid TRAILING_SLASH/);
    assert.throws(() => parseTrailingSlash(123), /Invalid TRAILING_SLASH/);
  });

  it('resolves routes, assets, queries, hashes, and external URLs across basePath and trailingSlash modes', () => {
    // Root deployment + trailingSlash: 'never'
    assert.equal(resolveUrl('/', { basePath: '', trailingSlash: 'never' }), '/');
    assert.equal(
      resolveUrl('/?tab=1#top', { basePath: '', trailingSlash: 'never' }),
      '/?tab=1#top',
    );
    assert.equal(resolveUrl('/blog/', { basePath: '', trailingSlash: 'never' }), '/blog');
    assert.equal(resolveUrl('/blog', { basePath: '', trailingSlash: 'never' }), '/blog');
    assert.equal(
      resolveUrl('about?tab=1#top', { basePath: '', trailingSlash: 'never' }),
      '/about?tab=1#top',
    );
    assert.equal(
      resolveUrl('/moments/#m-1', { basePath: '', trailingSlash: 'never' }),
      '/moments#m-1',
    );
    assert.equal(
      resolveUrl('/favicon/icon.png', { basePath: '', trailingSlash: 'never' }),
      '/favicon/icon.png',
    );
    assert.equal(resolveUrl('/rss.xml', { basePath: '', trailingSlash: 'never' }), '/rss.xml');
    assert.equal(
      resolveUrl('/site.webmanifest', { basePath: '', trailingSlash: 'never' }),
      '/site.webmanifest',
    );
    assert.equal(resolveUrl('/blog/v1.0/', { basePath: '', trailingSlash: 'never' }), '/blog/v1.0');
    assert.equal(
      resolveUrl('https://example.com', { basePath: '', trailingSlash: 'never' }),
      'https://example.com',
    );
    assert.equal(resolveUrl('#section', { basePath: '', trailingSlash: 'never' }), '#section');

    // Root deployment + trailingSlash: 'always'
    assert.equal(resolveUrl('/', { basePath: '', trailingSlash: 'always' }), '/');
    assert.equal(
      resolveUrl('/?tab=1#top', { basePath: '', trailingSlash: 'always' }),
      '/?tab=1#top',
    );
    assert.equal(resolveUrl('/blog/', { basePath: '', trailingSlash: 'always' }), '/blog/');
    assert.equal(resolveUrl('/blog', { basePath: '', trailingSlash: 'always' }), '/blog/');
    assert.equal(
      resolveUrl('about?tab=1#top', { basePath: '', trailingSlash: 'always' }),
      '/about/?tab=1#top',
    );
    assert.equal(
      resolveUrl('/moments/#m-1', { basePath: '', trailingSlash: 'always' }),
      '/moments/#m-1',
    );
    assert.equal(
      resolveUrl('/favicon/icon.png', { basePath: '', trailingSlash: 'always' }),
      '/favicon/icon.png',
    );
    assert.equal(resolveUrl('/rss.xml', { basePath: '', trailingSlash: 'always' }), '/rss.xml');
    assert.equal(
      resolveUrl('/site.webmanifest', { basePath: '', trailingSlash: 'always' }),
      '/site.webmanifest',
    );
    assert.equal(
      resolveUrl('/blog/v1.0/', { basePath: '', trailingSlash: 'always' }),
      '/blog/v1.0/',
    );
    assert.equal(
      resolveUrl('/docs/v1.html/', { basePath: '', trailingSlash: 'always' }),
      '/docs/v1.html/',
    );
    assert.equal(
      resolveUrl('https://example.com', { basePath: '', trailingSlash: 'always' }),
      'https://example.com',
    );
    assert.equal(resolveUrl('#section', { basePath: '', trailingSlash: 'always' }), '#section');

    // Subpath deployment + trailingSlash: 'never'
    assert.equal(resolveUrl('/', { basePath: '/repo', trailingSlash: 'never' }), '/repo');
    assert.equal(resolveUrl('/', { basePath: '/repo/', trailingSlash: 'never' }), '/repo');
    assert.equal(
      resolveUrl('/?tab=1#top', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo?tab=1#top',
    );
    assert.equal(resolveUrl('/blog/', { basePath: '/repo', trailingSlash: 'never' }), '/repo/blog');
    assert.equal(resolveUrl('/blog', { basePath: '/repo', trailingSlash: 'never' }), '/repo/blog');
    assert.equal(
      resolveUrl('about?tab=1#top', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo/about?tab=1#top',
    );
    assert.equal(
      resolveUrl('/moments/#m-1', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo/moments#m-1',
    );
    assert.equal(
      resolveUrl('/favicon/icon.png', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo/favicon/icon.png',
    );
    assert.equal(
      resolveUrl('/rss.xml', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo/rss.xml',
    );
    assert.equal(
      resolveUrl('/site.webmanifest', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo/site.webmanifest',
    );
    assert.equal(
      resolveUrl('/blog/v1.0/', { basePath: '/repo', trailingSlash: 'never' }),
      '/repo/blog/v1.0',
    );
    assert.equal(
      resolveUrl('https://example.com', { basePath: '/repo', trailingSlash: 'never' }),
      'https://example.com',
    );
    assert.equal(resolveUrl('#section', { basePath: '/repo', trailingSlash: 'never' }), '#section');

    // Subpath deployment + trailingSlash: 'always'
    assert.equal(resolveUrl('/', { basePath: '/repo', trailingSlash: 'always' }), '/repo/');
    assert.equal(
      resolveUrl('/?tab=1#top', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/?tab=1#top',
    );
    assert.equal(
      resolveUrl('/blog/', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/blog/',
    );
    assert.equal(
      resolveUrl('/blog', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/blog/',
    );
    assert.equal(
      resolveUrl('about?tab=1#top', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/about/?tab=1#top',
    );
    assert.equal(
      resolveUrl('/moments/#m-1', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/moments/#m-1',
    );
    assert.equal(
      resolveUrl('/favicon/icon.png', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/favicon/icon.png',
    );
    assert.equal(
      resolveUrl('/rss.xml', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/rss.xml',
    );
    assert.equal(
      resolveUrl('/site.webmanifest', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/site.webmanifest',
    );
    assert.equal(
      resolveUrl('/blog/v1.0/', { basePath: '/repo', trailingSlash: 'always' }),
      '/repo/blog/v1.0/',
    );
    assert.equal(
      resolveUrl('https://example.com', { basePath: '/repo', trailingSlash: 'always' }),
      'https://example.com',
    );
    assert.equal(
      resolveUrl('#section', { basePath: '/repo', trailingSlash: 'always' }),
      '#section',
    );
  });

  it('canonicalizes URLs and normalizes pathnames across trailingSlash modes', () => {
    assert.equal(normalizePathname('/blog/index.html'), '/blog');
    assert.equal(normalizePathname('/blog/'), '/blog');
    assert.equal(normalizePathname('/'), '/');

    // trailingSlash: 'never'
    assert.equal(toCanonicalUrl('/', 'never'), '/');
    assert.equal(toCanonicalUrl('/blog/index.html', 'never'), '/blog');
    assert.equal(toCanonicalUrl('/blog/', 'never'), '/blog');
    assert.equal(toCanonicalUrl('/blog', 'never'), '/blog');
    assert.equal(toCanonicalUrl('/moments/index.html#m-1', 'never'), '/moments#m-1');
    assert.equal(toCanonicalUrl('/blog/?q=1#h', 'never'), '/blog?q=1#h');
    assert.equal(toCanonicalUrl('/repo/', 'never'), '/repo');

    // trailingSlash: 'always'
    assert.equal(toCanonicalUrl('/', 'always'), '/');
    assert.equal(toCanonicalUrl('/blog/index.html', 'always'), '/blog/');
    assert.equal(toCanonicalUrl('/blog/', 'always'), '/blog/');
    assert.equal(toCanonicalUrl('/blog', 'always'), '/blog/');
    assert.equal(toCanonicalUrl('/moments/index.html#m-1', 'always'), '/moments/#m-1');
    assert.equal(toCanonicalUrl('/blog/?q=1#h', 'always'), '/blog/?q=1#h');
    assert.equal(toCanonicalUrl('/repo/', 'always'), '/repo/');
  });

  it('delegates url() to resolveUrl() using active env defaults', () => {
    assert.equal(TRAILING_SLASH, parseTrailingSlash(process.env.TRAILING_SLASH));
    assert.equal(url('/blog/'), resolveUrl('/blog/'));
    assert.equal(url('/'), resolveUrl('/', { basePath: BASE_PATH, trailingSlash: TRAILING_SLASH }));
  });
  it('adds target and rel only for http/https URLs', () => {
    assert.equal(isHttpUrl('https://example.com'), true);
    assert.equal(isHttpUrl('http://example.com'), true);
    assert.equal(isHttpUrl('/blog'), false);
    assert.deepEqual(externalLinkAttrs('https://example.com'), {
      target: '_blank',
      rel: 'noopener noreferrer',
    });
    assert.deepEqual(externalLinkAttrs('/blog'), {});
    assert.deepEqual(externalLinkAttrs('mailto:a@b.com'), {});
    assert.deepEqual(externalLinkAttrs(), {});
  });
});

describe('sections.ts & search.ts', () => {
  it('builds/parses section labels and resolves search scope strings', () => {
    const labels = buildSectionLabels([
      { label: 'Blog', href: '/blog/' },
      { label: 'Moments', href: '/moments' },
    ]);
    assert.deepEqual(labels, { blog: 'Blog', moments: 'Moments' });
    assert.deepEqual(parseSectionLabels('{"blog":"Blog","bad":1}'), { blog: 'Blog' });
    assert.equal(parseSectionLabels('[1,2]'), undefined);
    assert.equal(sectionLabel('projects', labels), 'Projects');
    assert.equal(resolveScopeLabel('', labels), 'All');
    assert.equal(resolveScopeLabel('blog', labels), 'Blog');
    assert.equal(scopePlaceholder('blog', labels), 'Search blog posts...');
    assert.equal(scopePlaceholder('projects', labels), 'Search projects...');
  });
});

describe('text.ts', () => {
  it('normalizes CRLF/CR line endings, trailing code newlines, and truncates by code point', () => {
    assert.equal(normalizeLineEndings('a\r\nb\rc\n'), 'a\nb\nc\n');
    assert.equal(normalizeCodeText('const x = 1;\r\n'), 'const x = 1;');
    assert.equal(truncateText('  hello  ', 10), 'hello');
    assert.equal(truncateText('😀😁😂😃😄', 3), '😀😁😂…');
    assert.equal(truncateText('hello world', 6), 'hello…');
    assert.equal(truncateText('', 5), '');
  });
});

describe('steps.ts', () => {
  it('normalizes a single root <ol> and preserves start offsets and existing role', () => {
    assert.deepEqual(transformStepsHtml('  <ol><li>One</li></ol>  '), {
      html: '<ol role="list"><li>One</li></ol>',
      startOffset: 0,
    });
    assert.deepEqual(transformStepsHtml('<ol start="3"><li>Three</li></ol>'), {
      html: '<ol start="3" role="list"><li>Three</li></ol>',
      startOffset: 2,
    });
    assert.deepEqual(transformStepsHtml("<ol start='2'><li>Two</li></ol>"), {
      html: '<ol start=\'2\' role="list"><li>Two</li></ol>',
      startOffset: 1,
    });
    assert.deepEqual(transformStepsHtml('<ol role="list" class="custom"><li>One</li></ol>'), {
      html: '<ol role="list" class="custom"><li>One</li></ol>',
      startOffset: 0,
    });
  });

  it('allows nested <ol> inside <li> while rejecting multiple sibling <ol> or non-<ol>', () => {
    const nested = '<ol><li>Outer<ol><li>Inner</li></ol></li></ol>';
    assert.deepEqual(transformStepsHtml(nested), {
      html: '<ol role="list"><li>Outer<ol><li>Inner</li></ol></li></ol>',
      startOffset: 0,
    });
    assert.throws(() => transformStepsHtml('<ol><li>1</li></ol><p>gap</p><ol><li>2</li></ol>'));
    assert.throws(() => transformStepsHtml('<p>Not a list</p>'));
  });
});
