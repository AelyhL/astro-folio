export type SectionLabelMap = Record<string, string>;

const EDGE_SLASHES_RE = /^\/+|\/+$/g;

/** 从导航配置构建 `首段路径 → 显示名` 映射（如 `'/blog/'` → `{ blog: 'Blog' }`）。 */
export function buildSectionLabels(
  nav: ReadonlyArray<{ label: string; href: string }>,
): SectionLabelMap {
  const labels: SectionLabelMap = {};
  for (const item of nav) {
    const segment = item.href.replace(EDGE_SLASHES_RE, '').split('/')[0] ?? '';
    if (segment && !(segment in labels)) {
      labels[segment] = item.label;
    }
  }
  return labels;
}

/** 安全解析挂载于 DOM（如 `body[data-section-labels]`）的 JSON 映射。 */
export function parseSectionLabels(raw?: string | null): SectionLabelMap | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return undefined;
    }
    const labels: SectionLabelMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string') {
        labels[key] = value;
      }
    }
    return labels;
  } catch {
    return undefined;
  }
}

/** 区块首段名 → 显示名：优先取 `labels` 对应项，未命中时首字母大写兜底。 */
export function sectionLabel(section: string, labels?: SectionLabelMap): string {
  if (!section) return '';
  return labels?.[section] ?? section.charAt(0).toUpperCase() + section.slice(1);
}
