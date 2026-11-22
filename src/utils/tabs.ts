export const TAB_ITEM_TAG = 'folio-tab-item';

let tabsCounter = 0;

export function nextTabsId(): number {
  tabsCounter += 1;
  return tabsCounter;
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
};

const HTML_ENTITY_RE = /&(?:amp|lt|gt|quot|#39|#x27|apos);/gi;

export function decodeHtmlEntities(value: string): string {
  return value.replace(HTML_ENTITY_RE, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity);
}

interface ParsedTabItem {
  label: string;
  content: string;
}

const TAB_ITEM_TAG_RE = /<(\/?)folio-tab-item\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const DATA_LABEL_ATTR_RE = /\bdata-label=(?:"([^"]*)"|'([^']*)')/;

/**
 * Parse top-level `<folio-tab-item>` elements from rendered slot HTML using
 * nesting-depth counting so nested `<Tabs>` blocks do not truncate outer panels.
 */
export function parseTabItems(html: string): ParsedTabItem[] {
  const items: ParsedTabItem[] = [];
  TAB_ITEM_TAG_RE.lastIndex = 0;

  let depth = 0;
  let currentLabel = '';
  let contentStart = 0;

  let match: RegExpExecArray | null = TAB_ITEM_TAG_RE.exec(html);
  while (match !== null) {
    const isClosing = match[1] === '/';
    if (!isClosing) {
      if (depth === 0) {
        const labelMatch = DATA_LABEL_ATTR_RE.exec(match[2] ?? '');
        currentLabel = decodeHtmlEntities(labelMatch?.[1] ?? labelMatch?.[2] ?? '');
        contentStart = TAB_ITEM_TAG_RE.lastIndex;
      }
      depth += 1;
    } else if (depth > 0) {
      depth -= 1;
      if (depth === 0) {
        items.push({
          label: currentLabel,
          content: html.slice(contentStart, match.index),
        });
      }
    }
    match = TAB_ITEM_TAG_RE.exec(html);
  }

  return items;
}

interface TabsPanelInfo {
  tabId: string;
  panelId: string;
  label: string;
}

interface TabsPanelsResult {
  panels: TabsPanelInfo[];
  html: string;
}

/**
 * Build the `role="tabpanel"` markup for parsed tab items.
 * Non-first panels use plain `hidden` (`display:none`, no layout box) — never
 * `hidden="until-found"`: Chromium maps the latter to `content-visibility: hidden`
 * with layout containment, whose zero-height box breaks sibling margin collapsing
 * between the tablist and the visible panel (+16px jump when leaving tab 1).
 */
export function buildTabsPanels(slotHtml: string, groupId: number): TabsPanelsResult {
  const panels: TabsPanelInfo[] = [];
  const html = parseTabItems(slotHtml)
    .map((item, index) => {
      const tabId = `folio-tabs-${groupId}-tab-${index}`;
      const panelId = `folio-tabs-${groupId}-panel-${index}`;
      const isFirst = index === 0;
      panels.push({ tabId, panelId, label: item.label });
      return `<div role="tabpanel" id="${panelId}" aria-labelledby="${tabId}" data-tab-panel${isFirst ? ' tabindex="0"' : ' hidden'}>${item.content}</div>`;
    })
    .join('');
  return { panels, html };
}
