import { type CollectionEntry, getCollection } from 'astro:content';
import { isPublished, memoizeProd } from './posts';

export interface DocGroupMeta {
  id: string;
  title: string;
  description: string;
}

export interface DocGroup extends DocGroupMeta {
  items: CollectionEntry<'docs'>[];
}

export const DOCS_GROUPS: readonly DocGroupMeta[] = [
  {
    id: 'setup',
    title: 'Getting Started',
    description: '环境安装、站点配置与静态部署指南。',
  },
  {
    id: 'writing',
    title: 'Writing & Components',
    description: '内容集合规范、Markdown 排版、公式图表与内置 MDX 组件。',
  },
  {
    id: 'customization',
    title: 'Customization',
    description: '主题字体、检索特性、架构约定与按需裁剪。',
  },
];

const GROUP_ORDER = new Map(DOCS_GROUPS.map((group, index) => [group.id, index]));
const GROUP_META = new Map(DOCS_GROUPS.map((group) => [group.id, group]));

export function getDocGroupId(entryId: string): string {
  const slashIdx = entryId.indexOf('/');
  return slashIdx === -1 ? 'general' : entryId.slice(0, slashIdx);
}

export function getDocGroupMeta(groupId: string): DocGroupMeta {
  return (
    GROUP_META.get(groupId) ?? {
      id: groupId,
      title: groupId.charAt(0).toUpperCase() + groupId.slice(1),
      description: '',
    }
  );
}

export const getPublishedDocs = memoizeProd(async (): Promise<CollectionEntry<'docs'>[]> => {
  const entries = await getCollection('docs', isPublished);
  return entries.toSorted((a, b) => {
    const ga = GROUP_ORDER.get(getDocGroupId(a.id)) ?? Number.MAX_SAFE_INTEGER;
    const gb = GROUP_ORDER.get(getDocGroupId(b.id)) ?? Number.MAX_SAFE_INTEGER;
    if (ga !== gb) return ga - gb;
    if (a.data.order !== b.data.order) return a.data.order - b.data.order;
    return a.id.localeCompare(b.id);
  });
});

export function getDocGroups(docs: readonly CollectionEntry<'docs'>[]): DocGroup[] {
  const buckets = new Map<string, CollectionEntry<'docs'>[]>();
  for (const doc of docs) {
    const groupId = getDocGroupId(doc.id);
    const list = buckets.get(groupId);
    if (list) {
      list.push(doc);
    } else {
      buckets.set(groupId, [doc]);
    }
  }

  return [...buckets.entries()].map(([groupId, items]) => ({
    ...getDocGroupMeta(groupId),
    items,
  }));
}

export function getAdjacentDocs(
  docs: readonly CollectionEntry<'docs'>[],
  currentId: string,
): { prev?: CollectionEntry<'docs'>; next?: CollectionEntry<'docs'> } {
  const idx = docs.findIndex((doc) => doc.id === currentId);
  if (idx === -1) return {};
  return {
    prev: idx > 0 ? docs[idx - 1] : undefined,
    next: idx < docs.length - 1 ? docs[idx + 1] : undefined,
  };
}
