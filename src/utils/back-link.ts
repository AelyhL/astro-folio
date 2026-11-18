import { onPageLoad } from './lifecycle';
import { parseSectionLabels, type SectionLabelMap, sectionLabel } from './sections';
import { BASE_PATH, normalizePathname } from './url';

const BACK_SOURCE_KEY = 'folio:back-source';
const MAX_CHAIN_PATHS = 20;
let tracking = false;

interface StoredBackChain {
  s: string;
  p: string[];
}

function readLocalChain(): StoredBackChain | null {
  try {
    const raw = localStorage.getItem(BACK_SOURCE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      's' in parsed &&
      'p' in parsed &&
      typeof (parsed as StoredBackChain).s === 'string' &&
      Array.isArray((parsed as StoredBackChain).p) &&
      (parsed as StoredBackChain).p.every((item) => typeof item === 'string')
    ) {
      return parsed as StoredBackChain;
    }
    return null;
  } catch {
    return null;
  }
}

function writeLocalChain(chain: StoredBackChain): void {
  try {
    localStorage.setItem(BACK_SOURCE_KEY, JSON.stringify(chain));
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

function readBackSource(refPath: string): string | null {
  try {
    const sessionValue = sessionStorage.getItem(BACK_SOURCE_KEY);
    if (sessionValue) return sessionValue;
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  const chain = readLocalChain();
  if (chain?.p.includes(refPath)) {
    return chain.s;
  }
  return null;
}

function writeBackSource(source: string, currentPath: string, append = false): void {
  try {
    sessionStorage.setItem(BACK_SOURCE_KEY, source);
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  let paths: string[];
  if (append) {
    const existing = readLocalChain();
    if (existing && existing.s === source) {
      paths = existing.p.filter((path) => path !== currentPath);
      paths.push(currentPath);
      if (paths.length > MAX_CHAIN_PATHS) {
        paths = paths.slice(-MAX_CHAIN_PATHS);
      }
    } else {
      paths = [currentPath];
    }
  } else {
    paths = [currentPath];
  }
  writeLocalChain({ s: source, p: paths });
}

function clearBackSource(): void {
  try {
    sessionStorage.removeItem(BACK_SOURCE_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  try {
    localStorage.removeItem(BACK_SOURCE_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

function stripBasePath(pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (!BASE_PATH) return normalized;
  if (normalized === BASE_PATH) return '/';
  if (normalized.startsWith(`${BASE_PATH}/`)) {
    return normalized.slice(BASE_PATH.length) || '/';
  }
  return normalized;
}

function isDetailRoutePath(relPath: string): boolean {
  const seg = relPath.split('/').filter(Boolean);
  return seg.length >= 2 && seg[0] === 'blog' && !/^\d+$/.test(seg[1]);
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function backLabelFor(pathname: string, labels?: SectionLabelMap): string | null {
  const seg = pathname.split('/').filter(Boolean);
  if (seg.length === 0) return 'Home';
  if (seg[0] === 'tags' && seg[1]) return `#${safeDecode(seg[1])}`;
  return sectionLabel(seg[0], labels);
}

function updateBackLink(source: string): void {
  const link = document.querySelector<HTMLAnchorElement>('a[data-back-link]');
  if (!link || !source) return;
  const [sourcePathname] = source.split(/[?#]/);
  if (normalizePathname(sourcePathname) === normalizePathname(location.pathname)) return;

  const rel = stripBasePath(sourcePathname);
  const labels = parseSectionLabels(document.body?.dataset.sectionLabels);
  const label = backLabelFor(rel, labels);
  if (!label) return;

  link.href = source;
  const labelEl = link.querySelector(':scope > span');
  if (labelEl) labelEl.textContent = label;
}

function applyBackSource(): void {
  const currentPath = normalizePathname(location.pathname);
  const isDetailPage = Boolean(document.querySelector('[data-post-meta]'));
  if (!isDetailPage) {
    writeBackSource(location.pathname + location.search + location.hash, currentPath);
    return;
  }

  if (!document.referrer) {
    clearBackSource();
    return;
  }

  let refUrl: URL;
  try {
    refUrl = new URL(document.referrer);
  } catch {
    clearBackSource();
    return;
  }

  if (refUrl.origin !== location.origin) {
    clearBackSource();
    return;
  }

  const refPath = normalizePathname(refUrl.pathname);
  const refSource = refUrl.pathname + refUrl.search + refUrl.hash;
  const refRel = stripBasePath(refUrl.pathname);

  if (!isDetailRoutePath(refRel) && refPath !== currentPath) {
    writeBackSource(refSource, currentPath);
    updateBackLink(refSource);
    return;
  }

  const stored = readBackSource(refPath);
  if (stored) {
    const [storedPathname] = stored.split(/[?#]/);
    if (normalizePathname(storedPathname) !== currentPath) {
      writeBackSource(stored, currentPath, true);
      updateBackLink(stored);
    }
  }
}

export function trackBackSource(): void {
  if (tracking) return;
  tracking = true;
  onPageLoad(() => {
    applyBackSource();
  });
}
