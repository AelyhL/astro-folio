import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTabsPanels,
  decodeHtmlEntities,
  nextTabsId,
  parseTabItems,
  TAB_ITEM_TAG,
} from '../src/utils/tabs.ts';

function slotHtml(items: Array<{ label: string; content: string }>): string {
  return items
    .map((item) => `<${TAB_ITEM_TAG} data-label="${item.label}">${item.content}</${TAB_ITEM_TAG}>`)
    .join('\n');
}

describe('buildTabsPanels', () => {
  const { panels, html } = buildTabsPanels(
    slotHtml([
      { label: 'npm', content: '<p>npm content</p>' },
      { label: 'pnpm', content: '<p>pnpm content</p>' },
      { label: 'bun', content: '<p>bun content</p>' },
    ]),
    3,
  );

  it('emits paired tab/panel ids and labels in order', () => {
    assert.deepEqual(panels, [
      { tabId: 'folio-tabs-3-tab-0', panelId: 'folio-tabs-3-panel-0', label: 'npm' },
      { tabId: 'folio-tabs-3-tab-1', panelId: 'folio-tabs-3-panel-1', label: 'pnpm' },
      { tabId: 'folio-tabs-3-tab-2', panelId: 'folio-tabs-3-panel-2', label: 'bun' },
    ]);
  });

  it('first panel is visible and focusable, others use plain hidden', () => {
    assert.match(html, /id="folio-tabs-3-panel-0"[^>]*tabindex="0"/);
    assert.doesNotMatch(html, /id="folio-tabs-3-panel-0"[^>]*hidden/);
    assert.match(html, /id="folio-tabs-3-panel-1"[^>]* hidden/);
    assert.match(html, /id="folio-tabs-3-panel-2"[^>]* hidden/);
  });

  // Regression guard: hidden="until-found" maps to content-visibility:hidden in
  // Chromium, whose zero-height box breaks margin collapsing between the tablist
  // and the visible panel — switching away from the first tab jumped +16px.
  it('never uses hidden="until-found" (margin-collapse regression)', () => {
    assert.doesNotMatch(html, /until-found/);
  });

  it('keeps aria-labelledby pairing and panel content intact', () => {
    assert.match(
      html,
      /role="tabpanel" id="folio-tabs-3-panel-1" aria-labelledby="folio-tabs-3-tab-1"/,
    );
    assert.ok(html.includes('<p>pnpm content</p>'));
  });
});

describe('tabs.ts helpers', () => {
  it('parses nested tab items and decodes HTML entities in labels', () => {
    const html = [
      '<folio-tab-item data-label="A &amp; B">',
      '<p>Outer</p>',
      '<folio-tab-item data-label="Inner"><p>Nested</p></folio-tab-item>',
      '</folio-tab-item>',
      "<folio-tab-item data-label='Two'><p>Second</p></folio-tab-item>",
    ].join('');
    const items = parseTabItems(html);
    assert.equal(items.length, 2);
    assert.equal(items[0]?.label, 'A & B');
    assert.match(items[0]?.content ?? '', /Nested/);
    assert.equal(items[1]?.label, 'Two');
    assert.equal(decodeHtmlEntities('&lt;div&gt;'), '<div>');
    const firstId = nextTabsId();
    const secondId = nextTabsId();
    assert.ok(firstId < secondId);
  });
});
