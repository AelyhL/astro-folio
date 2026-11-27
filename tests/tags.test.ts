import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectTags, resolvePostTags, slugifyTag } from '../src/utils/tags.ts';

describe('slugifyTag', () => {
  it('normalizes special characters, whitespace, and edge punctuation', () => {
    assert.equal(slugifyTag('C++'), 'c-plus-plus');
    assert.equal(slugifyTag('C#'), 'c-sharp');
    assert.equal(slugifyTag('A & B / C'), 'a-and-b-c');
    assert.equal(slugifyTag('..Astro.js--'), 'astro.js');
    assert.equal(slugifyTag('前端开发'), '前端开发');
  });
});

describe('collectTags', () => {
  it('merges case variants by frequency then first appearance and counts unique entries', () => {
    const entries = [
      { data: { tags: ['astro', 'Astro', 'TypeScript'] } },
      { data: { tags: ['Astro', 'typescript'] } },
      { data: { tags: ['ASTRO'] } },
    ];
    assert.deepEqual(collectTags(entries), [
      { name: 'Astro', slug: 'astro', count: 3 },
      { name: 'TypeScript', slug: 'typescript', count: 2 },
    ]);
  });

  it('merges whitespace variants that normalize to the same tag', () => {
    const entries = [{ data: { tags: ['Foo  Bar'] } }, { data: { tags: ['foo bar'] } }];

    assert.deepEqual(collectTags(entries), [{ name: 'Foo  Bar', slug: 'foo-bar', count: 2 }]);
  });

  it('throws on empty slug or slug collision', () => {
    assert.throws(() => collectTags([{ data: { tags: ['---'] } }]), /empty slug/);
    assert.throws(() => collectTags([{ data: { tags: ['a b', 'a/b'] } }]), /Tag slug collision/);
  });
});

describe('resolvePostTags', () => {
  it('resolves canonical display names and deduplicates by slug', () => {
    const allTags = [{ name: 'TypeScript', slug: 'typescript', count: 2 }];
    assert.deepEqual(resolvePostTags(['typescript', 'TypeScript', '---', 'Astro'], allTags), [
      { name: 'TypeScript', slug: 'typescript' },
      { name: 'Astro', slug: 'astro' },
    ]);
  });
});
