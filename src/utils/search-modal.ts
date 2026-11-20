import { prefersReducedMotion } from './lifecycle';
import { resolveScopeLabel, SEARCH_UI, scopePlaceholder } from './search';
import { parseSectionLabels } from './sections';
import { normalizePathname, toCanonicalUrl } from './url';

interface PagefindSubResult {
  title?: string;
  url: string;
  excerpt?: string;
}

interface PagefindResultData {
  url: string;
  meta?: {
    title?: string;
  };
  excerpt?: string;
  filters?: {
    section?: string[];
  };
  sub_results?: PagefindSubResult[];
}

interface SearchDisplayEntry {
  url: string;
  title: string;
  excerpt?: string;
  section?: string;
}

interface PagefindSearchResultItem {
  data(): Promise<PagefindResultData>;
}

interface PagefindSearchResponse {
  results: PagefindSearchResultItem[];
}

interface PagefindApi {
  init?: () => Promise<void>;
  search: (
    query: string,
    options?: { filters?: Record<string, string> },
  ) => Promise<PagefindSearchResponse>;
}

export interface SearchModalController {
  open: () => Promise<void>;
  close: () => void;
}

const SEARCH_DEBOUNCE_MS = 150;
const MAX_DISPLAY_RESULTS = 15;

let cachedPagefindUrl = '';
let pagefindPromise: Promise<PagefindApi> | null = null;
let excerptParser: DOMParser | null = null;

async function loadPagefind(pagefindUrl: string): Promise<PagefindApi> {
  if (!pagefindPromise || cachedPagefindUrl !== pagefindUrl) {
    cachedPagefindUrl = pagefindUrl;
    pagefindPromise = (async () => {
      const mod = (await import(/* @vite-ignore */ pagefindUrl)) as PagefindApi;
      if (typeof mod.init === 'function') {
        await mod.init();
      }
      return mod;
    })().catch((error) => {
      pagefindPromise = null;
      throw error;
    });
  }
  return pagefindPromise;
}

function renderStatusMessage(container: HTMLElement, message: string, isError = false) {
  container.replaceChildren();
  const p = document.createElement('p');
  p.className = isError
    ? 'py-8 px-4 text-center text-sm text-warning'
    : 'py-8 px-4 text-center text-sm text-subtext-1';
  p.textContent = message;
  container.appendChild(p);
}

function appendSanitizedExcerpt(parent: HTMLElement, htmlExcerpt: string) {
  if (!excerptParser) {
    excerptParser = new DOMParser();
  }
  const doc = excerptParser.parseFromString(htmlExcerpt, 'text/html');
  const walk = (node: Node, target: HTMLElement) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        target.appendChild(document.createTextNode(child.textContent ?? ''));
      } else if (child instanceof HTMLElement) {
        if (child.tagName === 'MARK') {
          const mark = document.createElement('mark');
          mark.className = 'rounded bg-accent/20 px-0.5 text-accent';
          mark.textContent = child.textContent ?? '';
          target.appendChild(mark);
        } else {
          walk(child, target);
        }
      }
    }
  };
  walk(doc.body, parent);
}

function safeDecodeHash(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function navigateToSamePageHash(targetUrl: URL, dialog: HTMLDialogElement) {
  dialog.close();
  const targetId = safeDecodeHash(targetUrl.hash);
  const targetEl = targetId ? document.getElementById(targetId) : null;
  const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
  const nextUrl = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;

  if (window.location.hash === targetUrl.hash) {
    // Clear hash without scrolling, then re-apply via location.replace so :target retriggers
    // without pushing a duplicate history entry.
    history.replaceState(null, '', `${targetUrl.pathname}${targetUrl.search}`);
  }

  window.requestAnimationFrame(() => {
    window.location.replace(nextUrl);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior, block: 'start' });
      if (!targetEl.hasAttribute('tabindex')) {
        targetEl.setAttribute('tabindex', '-1');
      }
      targetEl.focus({ preventScroll: true });
    }
  });
}

function getLoadErrorMessage(): string {
  return import.meta.env.DEV ? SEARCH_UI.devHint : SEARCH_UI.errorHint;
}

export function initSearchModalController(signal: AbortSignal): SearchModalController | null {
  const dialog = document.getElementById('search-modal') as HTMLDialogElement | null;
  const input = document.getElementById('search-modal-input') as HTMLInputElement | null;
  const resultsEl = document.getElementById('search-modal-results');
  const countEl = document.getElementById('search-modal-count');
  if (!dialog || !input || !resultsEl || !countEl) return null;

  const scope = dialog.dataset.scope ?? '';
  const pagefindUrl = dialog.dataset.pagefindUrl ?? '/pagefind/pagefind.js';
  const sectionLabels = parseSectionLabels(document.body.dataset.sectionLabels);
  const scopedBtn = dialog.querySelector<HTMLButtonElement>('[data-scope-mode="scoped"]');
  const allBtn = dialog.querySelector<HTMLButtonElement>('[data-scope-mode="all"]');

  let activeScope = scope;
  let searchSeq = 0;
  let debounceTimer: number | undefined;
  let indexUnavailable = false;
  let previousFocus: HTMLElement | null = null;
  let suppressFocusRestore = false;

  const setActiveScope = (nextScope: string) => {
    activeScope = nextScope;
    input.placeholder = scopePlaceholder(activeScope, sectionLabels);
    const isScoped = Boolean(scope) && activeScope === scope;
    if (scopedBtn) {
      scopedBtn.dataset.active = isScoped ? 'true' : 'false';
      scopedBtn.setAttribute('aria-pressed', isScoped ? 'true' : 'false');
    }
    if (allBtn) {
      allBtn.dataset.active = isScoped ? 'false' : 'true';
      allBtn.setAttribute('aria-pressed', isScoped ? 'false' : 'true');
    }
  };

  const runSearch = async (rawQuery: string) => {
    window.clearTimeout(debounceTimer);
    debounceTimer = undefined;
    const query = rawQuery.trim();
    const seq = ++searchSeq;
    const currentScope = activeScope;

    if (!query) {
      countEl.textContent = '';
      renderStatusMessage(
        resultsEl,
        indexUnavailable ? getLoadErrorMessage() : SEARCH_UI.idleHint,
        indexUnavailable,
      );
      return;
    }

    renderStatusMessage(resultsEl, SEARCH_UI.searchingHint);

    try {
      const pagefind = await loadPagefind(pagefindUrl);
      if (seq !== searchSeq || signal.aborted) return;
      indexUnavailable = false;
      const response = await pagefind.search(
        query,
        currentScope ? { filters: { section: currentScope } } : undefined,
      );
      if (seq !== searchSeq || signal.aborted) return;

      const total = response.results.length;
      if (total === 0) {
        countEl.textContent = `0 ${SEARCH_UI.resultsUnit}`;
        renderStatusMessage(resultsEl, SEARCH_UI.emptyResult);
        return;
      }

      const items = await Promise.all(
        response.results.slice(0, MAX_DISPLAY_RESULTS).map((item) => item.data()),
      );
      if (seq !== searchSeq || signal.aborted) return;

      const entries: SearchDisplayEntry[] = [];
      for (const item of items) {
        const itemSection = item.filters?.section?.[0];
        const anchoredMomentResults =
          itemSection === 'moments'
            ? item.sub_results?.filter((sub) => sub.url.includes('#m-'))
            : undefined;
        const momentSubResults =
          anchoredMomentResults && anchoredMomentResults.length > 0
            ? anchoredMomentResults
            : itemSection === 'moments'
              ? item.sub_results?.filter((sub) => Boolean(sub.url))
              : undefined;

        if (momentSubResults && momentSubResults.length > 0) {
          for (const sub of momentSubResults) {
            entries.push({
              url: toCanonicalUrl(sub.url),
              title: sub.title || item.meta?.title || sub.url,
              excerpt: sub.excerpt || item.excerpt,
              section: itemSection,
            });
          }
        } else {
          const anchoredSub = item.sub_results?.find((sub) => sub.url.includes('#'));
          const baseTitle = item.meta?.title || item.url;
          entries.push({
            url: toCanonicalUrl(anchoredSub?.url ?? item.url),
            title: anchoredSub?.title ? `${baseTitle} › ${anchoredSub.title}` : baseTitle,
            excerpt: anchoredSub?.excerpt ?? item.excerpt,
            section: itemSection,
          });
        }
      }

      const displayTotal =
        total <= MAX_DISPLAY_RESULTS ? entries.length : Math.max(total, entries.length);
      countEl.textContent = `${displayTotal} ${displayTotal === 1 ? SEARCH_UI.resultUnit : SEARCH_UI.resultsUnit}`;

      const list = document.createElement('ul');
      list.className = 'flex flex-col gap-1.5';

      for (const entry of entries) {
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = entry.url;
        link.dataset.searchResult = '';
        link.className =
          'block rounded-lg border border-transparent p-3 transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:-outline-offset-2';

        const titleRow = document.createElement('div');
        titleRow.className = 'flex items-center justify-between gap-2';

        const titleEl = document.createElement('div');
        titleEl.className = 'min-w-0 break-words text-sm font-medium text-base-content';
        titleEl.textContent = entry.title;
        titleRow.appendChild(titleEl);

        if (currentScope === '' && entry.section) {
          const sectionBadge = document.createElement('span');
          sectionBadge.className = 'badge badge-accent shrink-0';
          sectionBadge.textContent = resolveScopeLabel(entry.section, sectionLabels);
          titleRow.appendChild(sectionBadge);
        }

        link.appendChild(titleRow);

        if (entry.excerpt) {
          const excerptEl = document.createElement('p');
          excerptEl.className = 'mt-1 line-clamp-2 text-xs leading-relaxed text-subtext-1';
          appendSanitizedExcerpt(excerptEl, entry.excerpt);
          link.appendChild(excerptEl);
        }

        li.appendChild(link);
        list.appendChild(li);
      }

      resultsEl.replaceChildren(list);
    } catch {
      if (seq !== searchSeq || signal.aborted) return;
      countEl.textContent = '';
      renderStatusMessage(resultsEl, getLoadErrorMessage(), true);
    }
  };

  const open = async () => {
    setActiveScope(scope);
    if (!dialog.open) {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    }
    input.focus();
    input.select();

    const openSeq = searchSeq;
    if (!input.value.trim()) {
      countEl.textContent = '';
      renderStatusMessage(resultsEl, SEARCH_UI.loadingHint);
    }

    try {
      await loadPagefind(pagefindUrl);
      if (signal.aborted || !dialog.open) return;
      indexUnavailable = false;
      // Skip overriding if a newer search already started while the index was loading.
      if (searchSeq !== openSeq) return;
      if (!input.value.trim()) {
        renderStatusMessage(resultsEl, SEARCH_UI.idleHint);
      } else {
        window.clearTimeout(debounceTimer);
        debounceTimer = undefined;
        void runSearch(input.value);
      }
    } catch {
      if (signal.aborted || !dialog.open || searchSeq !== openSeq) return;
      indexUnavailable = true;
      countEl.textContent = '';
      renderStatusMessage(resultsEl, getLoadErrorMessage(), true);
    }
  };

  const close = () => {
    if (dialog.open) {
      dialog.close();
    }
  };

  // Single delegated listener on resultsEl avoids leaking detached result link listeners on signal.
  resultsEl.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest<HTMLAnchorElement>('a[data-search-result]');
      if (!link) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
        return;

      const targetUrl = new URL(link.href, window.location.href);
      const isSamePageHash =
        targetUrl.origin === window.location.origin &&
        normalizePathname(targetUrl.pathname) === normalizePathname(window.location.pathname) &&
        targetUrl.search === window.location.search &&
        Boolean(targetUrl.hash);

      if (isSamePageHash) {
        event.preventDefault();
        suppressFocusRestore = true;
        navigateToSamePageHash(targetUrl, dialog);
        return;
      }

      suppressFocusRestore = true;
      dialog.close();
    },
    { signal },
  );

  dialog.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const resultLinks = Array.from(
        resultsEl.querySelectorAll<HTMLAnchorElement>('a[data-search-result]'),
      );
      if (resultLinks.length === 0) return;

      const active = document.activeElement;
      const currentIndex = active instanceof HTMLAnchorElement ? resultLinks.indexOf(active) : -1;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % resultLinks.length;
        resultLinks[nextIndex]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (currentIndex <= 0) {
          input.focus();
        } else {
          resultLinks[currentIndex - 1]?.focus();
        }
      }
    },
    { signal },
  );

  dialog.addEventListener(
    'close',
    () => {
      window.clearTimeout(debounceTimer);
      debounceTimer = undefined;
      searchSeq++;
      const shouldRestore = !suppressFocusRestore;
      suppressFocusRestore = false;
      if (shouldRestore && previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
      previousFocus = null;
    },
    { signal },
  );

  signal.addEventListener(
    'abort',
    () => {
      window.clearTimeout(debounceTimer);
      searchSeq++;
    },
    { once: true },
  );

  input.addEventListener(
    'input',
    () => {
      window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void runSearch(input.value);
      }, SEARCH_DEBOUNCE_MS);
    },
    { signal },
  );

  dialog.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      if (target.closest('[data-search-close]')) {
        dialog.close();
        return;
      }

      const scopeBtn = target.closest<HTMLButtonElement>('[data-scope-mode]');
      if (scopeBtn) {
        const mode = scopeBtn.dataset.scopeMode;
        const nextScope = mode === 'scoped' ? scope : '';
        if (nextScope !== activeScope) {
          window.clearTimeout(debounceTimer);
          setActiveScope(nextScope);
          if (input.value.trim()) {
            void runSearch(input.value);
          }
        }
        input.focus();
      }
    },
    { signal },
  );

  const modalBox = dialog.querySelector<HTMLElement>('.modal-box');
  if (modalBox) {
    const isOutsideBox = (ev: PointerEvent) => {
      const rect = modalBox.getBoundingClientRect();
      return (
        ev.clientX < rect.left ||
        ev.clientX > rect.right ||
        ev.clientY < rect.top ||
        ev.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener(
      'pointerdown',
      (ev) => {
        pressedOutside = isOutsideBox(ev);
      },
      { signal },
    );
    dialog.addEventListener(
      'pointerup',
      (ev) => {
        if (pressedOutside && isOutsideBox(ev)) {
          dialog.close();
        }
        pressedOutside = false;
      },
      { signal },
    );
  }

  return { open, close };
}
