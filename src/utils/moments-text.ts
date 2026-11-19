import {
  CODE_FENCE_RE,
  normalizeLineEndings,
  replaceInlineCodeSpans,
  truncateText,
} from './text.ts';

const BOM_RE = /^\uFEFF/;
const FRONTMATTER_BLOCK_RE = /^---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)(?:\r?\n|$)/;
const EXPLICIT_TIME_RE = /(?:^|\r?\n)\s*publishDate\s*:\s*['"]?\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/;

const DEFAULT_CODE_PREFIX = '\uE000FOLIOCODE';
const DEFAULT_CODE_RESTORE_RE = /\uE000FOLIOCODE(\d+)\uE001/g;
const BLOCK_MATH_RE = /\$\$[\s\S]*?\$\$/g;
const INLINE_MATH_RE = /(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)(?<!\\)\$/g;
const HTML_COMMENT_RE = /<!--[\s\S]*?-->/g;
const BLOCK_HTML_TAG_RE = /<\/?(?:p|div|br|hr|li|ul|ol|blockquote|h[1-6]|tr|td|th)[^>]*>/gi;
const INLINE_HTML_TAG_RE = /<\/?[a-zA-Z][^>]*>/g;
const LINK_REF_DEF_RE = /^\s*\[[^\]]+\]:\s*\S+.*$/gm;
const IMAGE_INLINE_RE = /!\[([^\]]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g;
const IMAGE_REF_RE = /!\[([^\]]*)\]\[[^\]]*\]/g;
const LINK_INLINE_RE = /\[([^\]]+)\]\((?:[^()\n]|\([^()\n]*\))*\)/g;
const LINK_REF_RE = /\[([^\]]+)\]\[[^\]]*\]/g;
const HR_RE = /^[ \t]*(?:[-*_][ \t]*){3,}$/gm;
const HEADING_RE = /^[ \t]*#{1,6}[ \t]+/gm;
const BLOCKQUOTE_RE = /^[ \t]*(?:>[ \t]?)+/gm;
const LIST_ITEM_RE = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm;
const EMPHASIS_DOUBLE_RE = /(\*\*|__|~~)(?=\S)([\s\S]*?\S)\1/g;
const EMPHASIS_STAR_RE = /\*([^*\n]+)\*/g;
const EMPHASIS_UNDER_RE = /(?<!\w)_([^_\n]+)_(?!\w)/g;
const UNESCAPE_RE = /\\([\\`*_{}[\]()#+\-.!$>~|])/g;
const COLLAPSE_WS_RE = /\s+/g;
const FIRST_SENTENCE_RE = /^(.+?(?:[。！？；]|[.!?](?=\s|$)))/u;

/**
 * Build a deterministic HTML anchor ID for a moment entry.
 */
export function getMomentAnchorId(entryId: string): string {
  return `m-${entryId.replace(/\//g, '-')}`;
}

/**
 * Check whether raw content (YAML frontmatter or fallback body) declares a
 * `publishDate` with an explicit time component.
 */
export function hasExplicitTime(content: string, scanWholeBody: boolean): boolean {
  const normalized = content.replace(BOM_RE, '');
  if (!normalized) return false;

  const frontmatterMatch = normalized.match(FRONTMATTER_BLOCK_RE);
  if (frontmatterMatch) {
    return EXPLICIT_TIME_RE.test(frontmatterMatch[1]);
  }

  return scanWholeBody && EXPLICIT_TIME_RE.test(normalized);
}

function protectInlineCodeSpans(text: string, codePrefix: string, inlineCodes: string[]): string {
  return replaceInlineCodeSpans(text, (rawInner) => {
    // CommonMark strips one leading and one trailing space when both are
    // present and the span contains at least one non-space character.
    const inner =
      rawInner.length >= 2 &&
      rawInner.startsWith(' ') &&
      rawInner.endsWith(' ') &&
      rawInner.trim().length > 0
        ? rawInner.slice(1, -1)
        : rawInner;
    const token = `${codePrefix}${inlineCodes.length}\uE001`;
    inlineCodes.push(inner);
    return token;
  });
}

/**
 * Strip Markdown and LaTeX syntax into a single collapsed plain-text string.
 */
export function extractMomentPlainText(markdown?: string): string {
  if (!markdown) return '';

  let text = normalizeLineEndings(markdown);

  // Remove fenced code blocks (3+ backticks or tildes)
  text = text.replace(CODE_FENCE_RE, ' ');

  // Protect inline code spans before LaTeX/HTML/Markdown stripping
  let codePrefix = DEFAULT_CODE_PREFIX;
  while (text.includes(codePrefix)) {
    codePrefix += 'X';
  }
  const inlineCodes: string[] = [];
  text = protectInlineCodeSpans(text, codePrefix, inlineCodes);

  // Remove block and inline LaTeX math (preserving escaped \$)
  text = text.replace(BLOCK_MATH_RE, ' ');
  text = text.replace(INLINE_MATH_RE, ' ');

  // Strip HTML comments and tags (block-ish tags become spaces to avoid word concatenation)
  text = text.replace(HTML_COMMENT_RE, ' ');
  text = text.replace(BLOCK_HTML_TAG_RE, ' ');
  text = text.replace(INLINE_HTML_TAG_RE, '');

  // Keep alt/link text for images and links; drop reference definitions
  text = text.replace(LINK_REF_DEF_RE, '');
  text = text.replace(IMAGE_INLINE_RE, '$1');
  text = text.replace(IMAGE_REF_RE, '$1');
  text = text.replace(LINK_INLINE_RE, '$1');
  text = text.replace(LINK_REF_RE, '$1');

  // Remove Markdown structural markers at line starts
  text = text.replace(HR_RE, ' ');
  text = text.replace(HEADING_RE, '');
  text = text.replace(BLOCKQUOTE_RE, '');
  text = text.replace(LIST_ITEM_RE, '');

  // Unwrap emphasis and strikethrough markers
  text = text.replace(EMPHASIS_DOUBLE_RE, '$2');
  text = text.replace(EMPHASIS_STAR_RE, '$1');
  text = text.replace(EMPHASIS_UNDER_RE, '$1');

  // Unescape Markdown backslash escapes
  text = text.replace(UNESCAPE_RE, '$1');

  // Restore inline code contents in a single pass
  if (inlineCodes.length > 0) {
    const restoreRe =
      codePrefix === DEFAULT_CODE_PREFIX
        ? DEFAULT_CODE_RESTORE_RE
        : new RegExp(`${codePrefix}(\\d+)\uE001`, 'g');
    text = text.replace(restoreRe, (_match, index: string) => inlineCodes[Number(index)] ?? '');
  }

  return text.replace(COLLAPSE_WS_RE, ' ').trim();
}

/**
 * Build a concise Pagefind/RSS title from a formatted date and the first sentence of a moment.
 */
export function buildMomentTitle(dateStr: string, markdown?: string, maxLen = 36): string {
  if (maxLen <= 0) return dateStr;
  const plain = extractMomentPlainText(markdown);
  if (!plain) return dateStr;

  const sentenceMatch = plain.match(FIRST_SENTENCE_RE);
  const firstSentence = (sentenceMatch ? sentenceMatch[1] : plain).trim();
  return `${dateStr} · ${truncateText(firstSentence, maxLen)}`;
}
