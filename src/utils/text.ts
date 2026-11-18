const CRLF_RE = /\r\n?/g;
const TRAILING_NEWLINE_RE = /\n$/;

/** Match Markdown fenced code blocks (3+ backticks or tildes, including unclosed EOF fences). */
export const CODE_FENCE_RE =
  /^[ \t]*(`{3,}|~{3,})([^\n]*)(?:\n[\s\S]*?(?:^[ \t]*\1[ \t]*$|(?![\s\S]))|$)/gm;

export function normalizeLineEndings(value: string): string {
  return value.includes('\r') ? value.replace(CRLF_RE, '\n') : value;
}

export function normalizeCodeText(value: string): string {
  return normalizeLineEndings(value).replace(TRAILING_NEWLINE_RE, '');
}

/**
 * Truncate text to at most `maxLen` Unicode code points (preserving surrogate
 * pairs such as emoji) and append an ellipsis when shortened.
 */
export function truncateText(text: string, maxLen = 200): string {
  const trimmed = text.trim();
  if (!trimmed || maxLen <= 0) return '';
  if (trimmed.length <= maxLen) return trimmed;
  const chars = Array.from(trimmed);
  if (chars.length <= maxLen) return trimmed;
  return `${chars.slice(0, maxLen).join('').trimEnd()}…`;
}

function findClosingBackticks(text: string, start: number, count: number): number {
  let i = start;
  const len = text.length;
  while (i < len) {
    // CommonMark code spans cannot cross a blank line (paragraph boundary).
    if (text[i] === '\n') {
      let next = i + 1;
      while (next < len && (text[next] === ' ' || text[next] === '\t')) next += 1;
      if (next < len && text[next] === '\n') return -1;
    }
    if (text[i] === '`') {
      let end = i + 1;
      while (end < len && text[end] === '`') end += 1;
      if (end - i === count) return i;
      i = end;
      continue;
    }
    i += 1;
  }
  return -1;
}

/**
 * Scan Markdown text for CommonMark inline code spans and replace each matched
 * span's raw inner content using `replacer`, preserving backslash escapes.
 */
export function replaceInlineCodeSpans(text: string, replacer: (inner: string) => string): string {
  let out = '';
  let i = 0;
  const len = text.length;
  while (i < len) {
    if (text[i] === '\\' && i + 1 < len) {
      out += text.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (text[i] === '`') {
      let openEnd = i + 1;
      while (openEnd < len && text[openEnd] === '`') openEnd += 1;
      const count = openEnd - i;
      const closeStart = findClosingBackticks(text, openEnd, count);
      if (closeStart !== -1) {
        out += replacer(text.slice(openEnd, closeStart));
        i = closeStart + count;
        continue;
      }
      out += text.slice(i, openEnd);
      i = openEnd;
      continue;
    }
    out += text[i];
    i += 1;
  }
  return out;
}
