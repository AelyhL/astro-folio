const OL_OPEN_RE = /^<ol\b[^>]*>/i;
const OL_CLOSE_END_RE = /<\/ol>$/i;
const OL_TAG_RE = /<\/?ol\b[^>]*>/gi;
const START_ATTR_RE = /\bstart=(?:"(\d+)"|'(\d+)'|(\d+))/i;
const ROLE_ATTR_RE = /\brole\s*=/i;

/**
 * Validate and normalize the slot HTML of `<Steps>` so it contains exactly one
 * root `<ol>` element, preserves `start`, and ensures `role="list"` is present.
 */
export function transformStepsHtml(rawHtml: string): { html: string; startOffset: number } {
  const html = rawHtml.trim();
  const openMatch = OL_OPEN_RE.exec(html);

  let validSingleRoot = Boolean(openMatch && OL_CLOSE_END_RE.test(html));
  if (validSingleRoot) {
    let depth = 0;
    for (const match of html.matchAll(OL_TAG_RE)) {
      const isClose = match[0][1] === '/';
      depth += isClose ? -1 : 1;
      const matchEnd = (match.index ?? 0) + match[0].length;
      if (depth < 1 && matchEnd < html.length) {
        validSingleRoot = false;
        break;
      }
    }
    if (depth !== 0) {
      validSingleRoot = false;
    }
  }

  if (!validSingleRoot || !openMatch) {
    const received = html.length > 80 ? `${html.slice(0, 80)}…` : html;
    throw new Error(
      `\`<Steps>\` expects its content to be a single ordered list (\`<ol>\`). Received: "${received}"`,
    );
  }

  const openTag = openMatch[0];
  const startMatch = START_ATTR_RE.exec(openTag);
  const startRaw = startMatch?.[1] ?? startMatch?.[2] ?? startMatch?.[3];
  const startOffset = startRaw ? Number(startRaw) - 1 : 0;

  const olTag = ROLE_ATTR_RE.test(openTag) ? openTag : openTag.replace(/>$/, ' role="list">');
  return {
    html: olTag + html.slice(openTag.length),
    startOffset,
  };
}
