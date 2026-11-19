import { type SectionLabelMap, sectionLabel } from './sections.ts';

export const SEARCH_UI = {
  dialogLabel: 'Search',
  placeholderAll: 'Search all content...',
  placeholderBlog: 'Search blog posts...',
  placeholderMoments: 'Search moments...',
  closeLabel: 'Close search',
  idleHint: 'Type keywords to start searching',
  loadingHint: 'Loading search index...',
  searchingHint: 'Searching...',
  emptyResult: 'No matching results found',
  devHint:
    'Search index not found. Run a production build and preview server to test search locally.',
  errorHint: 'Failed to load search index. Please try again.',
  shortcutHint: 'to close',
  resultUnit: 'result',
  resultsUnit: 'results',
  scopeAll: 'All',
} as const;

type SearchUiStrings = typeof SEARCH_UI;

const SCOPE_PLACEHOLDERS: Record<string, keyof SearchUiStrings> = {
  blog: 'placeholderBlog',
  moments: 'placeholderMoments',
};

export function resolveScopeLabel(value: string, labels?: SectionLabelMap): string {
  return value ? sectionLabel(value, labels) : SEARCH_UI.scopeAll;
}

export function scopePlaceholder(scope: string, labels?: SectionLabelMap): string {
  const key = SCOPE_PLACEHOLDERS[scope];
  if (key) return SEARCH_UI[key];
  if (scope) return `Search ${sectionLabel(scope, labels).toLowerCase()}...`;
  return SEARCH_UI.placeholderAll;
}
