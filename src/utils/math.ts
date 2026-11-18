import { CODE_FENCE_RE, normalizeLineEndings, replaceInlineCodeSpans } from './text.ts';

const MATH_FENCE_INFO_RE = /^[ \t]*math(?:\b|$)/i;
const MATH_DELIM_RE = /(?<!\\)(?:\$\$[\s\S]+?\$\$|\$[^\s$](?:[^$\n]*?[^\s$\\])?\$)/;

/** Detect whether Markdown/MDX source contains math fences or LaTeX delimiters outside code. */
export function detectMath(body?: string): boolean {
  if (!body) return false;
  const normalized = normalizeLineEndings(body);
  let hasMathFence = false;
  const stripped = normalized.replace(CODE_FENCE_RE, (_match, _fence, info: string) => {
    if (MATH_FENCE_INFO_RE.test(info)) {
      hasMathFence = true;
    }
    return '';
  });
  if (hasMathFence) return true;
  return MATH_DELIM_RE.test(replaceInlineCodeSpans(stripped, () => ''));
}
