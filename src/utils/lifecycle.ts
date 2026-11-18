interface PageLoadEntry {
  init: (signal: AbortSignal) => void;
  cleanup?: () => void;
}

const pageLoadEntries: PageLoadEntry[] = [];
let activeAbort: AbortController | null = null;
let lifecycleBound = false;

function runAllInits(): void {
  activeAbort?.abort();
  const controller = new AbortController();
  activeAbort = controller;
  for (const entry of pageLoadEntries) {
    entry.init(controller.signal);
  }
}

function runAllCleanups(): void {
  for (const entry of pageLoadEntries) {
    if (!entry.cleanup) continue;
    try {
      entry.cleanup();
    } catch (error) {
      console.warn('Page cleanup failed:', error);
    }
  }
  activeAbort?.abort();
  activeAbort = null;
}

function ensureLifecycleBound(): void {
  if (lifecycleBound) return;
  lifecycleBound = true;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runAllInits, { once: true });
  } else {
    runAllInits();
  }

  window.addEventListener('pagehide', runAllCleanups);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      runAllInits();
    }
  });
}

/**
 * Bind per-page initialization for native MPA navigation and bfcache restores.
 * `init` receives a shared AbortSignal that is aborted on `pagehide` and right
 * before the next `init`; use it for all listeners/observers.
 * `cleanup` runs before the signal is aborted (e.g. to close a <dialog>
 * while its signal-bound listeners are still attached).
 */
export function onPageLoad(init: (signal: AbortSignal) => void, cleanup?: () => void): void {
  const alreadyActive = activeAbort !== null;
  pageLoadEntries.push({ init, cleanup });
  ensureLifecycleBound();
  if (alreadyActive && activeAbort) {
    init(activeAbort.signal);
  }
}

let reducedMotionQuery: MediaQueryList | null = null;

/** Return whether the user prefers reduced motion. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  reducedMotionQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)');
  return reducedMotionQuery.matches;
}

/** Coalesce repeated work into at most one pending animation frame and cancel it on abort. */
export function createRafScheduler(callback: () => void, signal: AbortSignal): () => void {
  let rafId = 0;
  const schedule = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      callback();
    });
  };
  signal.addEventListener(
    'abort',
    () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { once: true },
  );
  return schedule;
}

const docHeightListeners = new Set<() => void>();
let docHeightObserver: ResizeObserver | null = null;

/**
 * Subscribe to `document.documentElement` size changes using a single shared
 * `ResizeObserver`, automatically disconnecting when the last subscriber aborts.
 */
export function observeDocumentHeight(callback: () => void, signal: AbortSignal): void {
  if (signal.aborted) return;

  docHeightListeners.add(callback);
  if (!docHeightObserver) {
    docHeightObserver = new ResizeObserver(() => {
      for (const listener of docHeightListeners) {
        listener();
      }
    });
    docHeightObserver.observe(document.documentElement);
  }

  signal.addEventListener(
    'abort',
    () => {
      docHeightListeners.delete(callback);
      if (docHeightListeners.size === 0 && docHeightObserver) {
        docHeightObserver.disconnect();
        docHeightObserver = null;
      }
    },
    { once: true },
  );
}

/**
 * Bind scroll/resize/document-height updates coalesced via RAF: runs `measure()`
 * then `update()` synchronously once, re-runs `update()` on scroll, and re-runs
 * `measure()` before `update()` on resize, document height changes, or when the
 * returned `scheduleRemeasure` callback is invoked.
 */
export function bindScrollLayout({
  measure,
  update,
  signal,
}: {
  measure: () => void;
  update: () => void;
  signal: AbortSignal;
}): () => void {
  let needsMeasure = false;
  const scheduleRaf = createRafScheduler(() => {
    if (needsMeasure) {
      needsMeasure = false;
      measure();
    }
    update();
  }, signal);
  const scheduleUpdate = (remeasure = false) => {
    if (remeasure) needsMeasure = true;
    scheduleRaf();
  };
  const scheduleRemeasure = () => scheduleUpdate(true);

  measure();
  update();

  window.addEventListener('scroll', () => scheduleUpdate(false), { passive: true, signal });
  window.addEventListener('resize', scheduleRemeasure, { passive: true, signal });
  observeDocumentHeight(scheduleRemeasure, signal);

  return scheduleRemeasure;
}
