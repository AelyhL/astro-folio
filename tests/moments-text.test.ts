import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMomentTitle,
  extractMomentPlainText,
  getMomentAnchorId,
  hasExplicitTime,
} from '../src/utils/moments-text.ts';

describe('getMomentAnchorId', () => {
  it('normalizes slashes into m-prefixed anchor IDs', () => {
    assert.equal(getMomentAnchorId('2026/11/hello-world'), 'm-2026-11-hello-world');
    assert.equal(getMomentAnchorId('note'), 'm-note');
  });
});

describe('hasExplicitTime', () => {
  it('detects explicit time in YAML frontmatter only unless scanWholeBody is true', () => {
    assert.equal(hasExplicitTime('---\npublishDate: 2026-11-15T08:30:00\n---\nBody', false), true);
    assert.equal(hasExplicitTime("---\npublishDate: '2026-11-15 08:30'\n...\nBody", false), true);
    assert.equal(hasExplicitTime('\uFEFF---\npublishDate: 2026-11-15\n---\nBody', false), false);
    assert.equal(
      hasExplicitTime('---\npublishDate: 2026-11-15\n---\npublishDate: 2026-11-15T08:30', false),
      false,
    );
    assert.equal(hasExplicitTime('publishDate: 2026-11-15T08:30', true), true);
    assert.equal(hasExplicitTime('', false), false);
  });
});

describe('extractMomentPlainText', () => {
  it('strips 3+ char backtick and tilde fences including unclosed EOF fences', () => {
    assert.equal(
      extractMomentPlainText('Before\n````md\n```js\nconst a = 1;\n```\n````\nAfter'),
      'Before After',
    );
    assert.equal(
      extractMomentPlainText('Before\n~~~~ts\nconst b = 2;\n~~~~\nAfter'),
      'Before After',
    );
    assert.equal(extractMomentPlainText('Before\n```js\nunclosed'), 'Before');
  });

  it('preserves multi-backtick inline code contents while stripping math/HTML/Markdown', () => {
    assert.equal(
      extractMomentPlainText('Use `` `x` `` and ``` $y$ ``` with **bold** and *italic*.'),
      'Use `x` and $y$ with bold and italic.',
    );
    assert.equal(extractMomentPlainText('\\\\`$x$`'), '\\$x$');
  });

  it('strips math, HTML comments/tags, links, images, and structural markers', () => {
    const md = [
      '## Heading',
      '> Quote with [link](https://example.com) and ![alt](img.png)',
      '- [x] Task item $a + b$ and $$c$$',
      '<!-- secret --><div>block</div><span>inline</span> \\$100',
    ].join('\n');
    assert.equal(
      extractMomentPlainText(md),
      'Heading Quote with link and alt Task item and block inline $100',
    );
  });
});

describe('buildMomentTitle', () => {
  it('builds title from first sentence and truncates CJK/EN cleanly', () => {
    assert.equal(buildMomentTitle('Nov 15, 2026', ''), 'Nov 15, 2026');
    assert.equal(buildMomentTitle('Nov 15, 2026', 'Hello.', 0), 'Nov 15, 2026');
    assert.equal(
      buildMomentTitle('Nov 15, 2026', 'First sentence. Second sentence.'),
      'Nov 15, 2026 · First sentence.',
    );
    assert.equal(
      buildMomentTitle(
        'Nov 15, 2026',
        '这是一个非常长的中文句子用来测试截断功能是否正常工作。',
        10,
      ),
      'Nov 15, 2026 · 这是一个非常长的中文…',
    );
    assert.equal(
      buildMomentTitle('Nov 15, 2026', 'A very long English sentence that exceeds limit', 12),
      'Nov 15, 2026 · A very long…',
    );
  });
});
