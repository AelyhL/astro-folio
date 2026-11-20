import { trackBackSource } from './back-link';
import { createRafScheduler, observeDocumentHeight, onPageLoad } from './lifecycle';
import type { LightboxController } from './lightbox';
import type { SearchModalController } from './search-modal';
import type { ThemeMode } from './theme';
import { showToast } from './toast';

// ---------------------------------------------------------------------------
// 1. Header & Mobile Drawer
// ---------------------------------------------------------------------------
const SCROLLED_THRESHOLD = 16;
const HIDE_THRESHOLD = 240;
const SCROLL_DELTA_DEADZONE = 10;
const BOTTOM_BOUNCE_MARGIN = 4;

function initHeader(signal: AbortSignal): void {
  const header = document.getElementById('site-header');
  const headerBar = document.getElementById('site-header-bar');
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-nav-menu');

  if (!header || !headerBar) return;

  let menuOpen = false;
  let lastScrollY = Math.max(0, window.scrollY);
  let maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  let lastScrolled: boolean | null = null;
  let lastHidden: boolean | null = null;

  const measureMaxScroll = () => {
    maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  };

  const setScrolled = (scrolled: boolean) => {
    if (scrolled === lastScrolled) return;
    lastScrolled = scrolled;
    const val = scrolled ? 'true' : 'false';
    headerBar.dataset.scrolled = val;
    header.dataset.scrolled = val;
  };

  const setHidden = (hidden: boolean) => {
    if (hidden === lastHidden) return;
    lastHidden = hidden;
    header.dataset.hidden = hidden ? 'true' : 'false';
  };

  const setMenuOpen = (open: boolean, returnFocus = false) => {
    menuOpen = open;
    const val = open ? 'true' : 'false';
    header.dataset.menuOpen = val;
    if (mobileMenu) {
      mobileMenu.inert = !open;
    }
    if (menuToggle) {
      menuToggle.dataset.open = val;
      menuToggle.setAttribute('aria-expanded', val);
      menuToggle.setAttribute(
        'aria-label',
        open ? 'Close navigation menu' : 'Toggle navigation menu',
      );
    }
    if (open) {
      setHidden(false);
      mobileMenu?.querySelector<HTMLAnchorElement>('a')?.focus({ preventScroll: true });
    } else if (returnFocus) {
      menuToggle?.focus({ preventScroll: true });
    }
  };

  const updateScrollState = () => {
    const currentY = Math.max(0, window.scrollY);
    setScrolled(currentY > SCROLLED_THRESHOLD);

    const hasFocusInside = header.querySelector(':focus-visible') !== null;

    if (menuOpen || hasFocusInside || currentY <= HIDE_THRESHOLD) {
      setHidden(false);
      lastScrollY = currentY;
      return;
    }

    // Ignore rubber-band overscroll bounce at the bottom of the document.
    if (maxScroll > HIDE_THRESHOLD && currentY >= maxScroll - BOTTOM_BOUNCE_MARGIN) {
      lastScrollY = currentY;
      return;
    }

    const delta = currentY - lastScrollY;
    if (delta >= SCROLL_DELTA_DEADZONE) {
      setHidden(true);
      lastScrollY = currentY;
    } else if (delta <= -SCROLL_DELTA_DEADZONE) {
      setHidden(false);
      lastScrollY = currentY;
    }
  };

  const scheduleScrollUpdate = createRafScheduler(updateScrollState, signal);

  updateScrollState();

  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true, signal });
  window.addEventListener('resize', measureMaxScroll, { passive: true, signal });
  observeDocumentHeight(measureMaxScroll, signal);

  menuToggle?.addEventListener(
    'click',
    (event) => {
      event.stopPropagation();
      setMenuOpen(!menuOpen, menuOpen);
    },
    { signal },
  );

  mobileMenu?.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('a')) {
        setMenuOpen(false);
      }
    },
    { signal },
  );

  document.addEventListener(
    'click',
    (event) => {
      if (!menuOpen) return;
      const target = event.target;
      if (
        target instanceof Element &&
        (target.closest('[data-search-trigger]') || !header.contains(target))
      ) {
        setMenuOpen(false);
      }
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (document.querySelector('dialog:modal')) return;
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false, true);
      }
    },
    { signal },
  );

  header.addEventListener(
    'focusin',
    () => {
      setHidden(false);
    },
    { signal },
  );

  const desktopMql = window.matchMedia('(width >= 48rem)');
  desktopMql.addEventListener(
    'change',
    (event) => {
      if (event.matches && menuOpen) {
        setMenuOpen(false);
      }
    },
    { signal },
  );

  signal.addEventListener(
    'abort',
    () => {
      if (menuOpen) setMenuOpen(false);
    },
    { once: true },
  );
}

// ---------------------------------------------------------------------------
// 2. Theme Toggle
// ---------------------------------------------------------------------------
const THEME_MODES = ['system', 'dark', 'light'] as const satisfies readonly ThemeMode[];

const THEME_MODE_LABELS: Record<ThemeMode, string> = {
  system: 'Theme: System (click for Dark)',
  dark: 'Theme: Dark Mocha (click for Light)',
  light: 'Theme: Light Latte (click for System)',
};

function getCurrentThemeMode(): ThemeMode {
  const attr = document.documentElement.getAttribute('data-theme-mode');
  if (attr === 'light' || attr === 'dark' || attr === 'system') {
    return attr;
  }
  return 'system';
}

function syncThemeToggleLabels(): void {
  const label = THEME_MODE_LABELS[getCurrentThemeMode()];
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')) {
    if (btn.getAttribute('aria-label') !== label) {
      btn.setAttribute('aria-label', label);
    }
    if (btn.getAttribute('title') !== label) {
      btn.setAttribute('title', label);
    }
  }
}

function initThemeToggle(signal: AbortSignal): void {
  syncThemeToggleLabels();

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.closest('[data-theme-toggle]')) return;

      const current = getCurrentThemeMode();
      const next = THEME_MODES[(THEME_MODES.indexOf(current) + 1) % THEME_MODES.length];

      window.__folioSetThemeMode?.(next);
      showToast(`Set theme to ${next}`);

      syncThemeToggleLabels();
    },
    { signal },
  );

  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === null || event.key === 'theme') {
        queueMicrotask(syncThemeToggleLabels);
      }
    },
    { signal },
  );
}

// ---------------------------------------------------------------------------
// 3. Toast Notifications
// ---------------------------------------------------------------------------
const TOAST_EVENT = 'toast';
const DEFAULT_TOAST_DURATION = 3000;

function showToastRegion(region: HTMLElement): void {
  if (typeof region.showPopover === 'function') {
    if (region.matches(':popover-open')) return;
    try {
      region.showPopover();
      return;
    } catch {
      // fall through to manual class fallback
    }
  }
  region.classList.remove('hidden');
  region.classList.add('flex');
}

function hideToastRegion(region: HTMLElement): void {
  if (typeof region.hidePopover === 'function') {
    if (region.matches(':popover-open')) {
      try {
        region.hidePopover();
      } catch {
        // ignore
      }
    }
  }
  region.classList.remove('flex');
  region.classList.add('hidden');
}

function initToast(signal: AbortSignal): void {
  const region = document.getElementById('toast-region');
  const template = document.getElementById('toast-template') as HTMLTemplateElement | null;
  if (!region || !template) return;

  const live = document.getElementById('toast-live');
  let dismissTimer: number | undefined;
  let announceRaf = 0;
  let lastAnnounced = '';
  let pendingToast: { message: string; time?: number } | null = null;
  let pendingModal: Element | null = null;

  const announce = (message: string) => {
    const doc = document as Document & { ariaNotify?: (message: string) => void };
    if (typeof doc.ariaNotify === 'function') {
      doc.ariaNotify(message);
      return;
    }
    if (!live) return;
    if (announceRaf) cancelAnimationFrame(announceRaf);
    // VoiceOver skips identical consecutive live-region announcements; alternate a trailing NBSP.
    const nextText = message === lastAnnounced ? `${message}\u00A0` : message;
    lastAnnounced = nextText;
    live.textContent = '';
    announceRaf = requestAnimationFrame(() => {
      announceRaf = 0;
      live.textContent = nextText;
    });
  };

  const dismiss = (toast: HTMLElement) => {
    toast.remove();
    if (region.children.length === 0) {
      hideToastRegion(region);
    }
  };

  const createToast = (message: string, time?: number) => {
    const node = template.content.firstElementChild?.cloneNode(true) as HTMLElement | null;
    if (!node) return;

    const messageEl = node.querySelector<HTMLElement>('[data-toast-message]');
    if (messageEl) messageEl.textContent = message;

    window.clearTimeout(dismissTimer);
    region.replaceChildren(node);
    showToastRegion(region);
    announce(message);

    dismissTimer = window.setTimeout(() => dismiss(node), time || DEFAULT_TOAST_DURATION);
  };

  const handleToast = (event: Event) => {
    const detail = (event as CustomEvent<{ message?: string; time?: number }>).detail;
    const message = detail?.message;
    if (!message) return;

    const modal = document.querySelector('dialog:modal');
    if (modal) {
      pendingToast = { message, time: detail.time };
      if (pendingModal !== modal) {
        pendingModal = modal;
        modal.addEventListener(
          'close',
          () => {
            pendingModal = null;
            const next = pendingToast;
            pendingToast = null;
            if (!signal.aborted && next) {
              createToast(next.message, next.time);
            }
          },
          { once: true, signal },
        );
      }
      return;
    }

    createToast(message, detail.time);
  };

  document.addEventListener(TOAST_EVENT, handleToast, { signal });
  signal.addEventListener(
    'abort',
    () => {
      window.clearTimeout(dismissTimer);
      if (announceRaf) cancelAnimationFrame(announceRaf);
      pendingToast = null;
      pendingModal = null;
    },
    { once: true },
  );
}

function cleanupToast(): void {
  const region = document.getElementById('toast-region');
  if (!region) return;
  region.replaceChildren();
  hideToastRegion(region);
}

// ---------------------------------------------------------------------------
// 4. Search Modal Trigger (lazy-loads ./search-modal on first open)
// ---------------------------------------------------------------------------
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function closeSearchModal(): void {
  const dialog = document.getElementById('search-modal') as HTMLDialogElement | null;
  if (dialog?.open) {
    dialog.close();
  }
}

function initSearchTrigger(signal: AbortSignal): void {
  const dialog = document.getElementById('search-modal') as HTMLDialogElement | null;
  if (!dialog) return;

  let controllerPromise: Promise<SearchModalController | null> | null = null;

  const ensureController = (): Promise<SearchModalController | null> => {
    if (!controllerPromise) {
      controllerPromise = import('./search-modal')
        .then(({ initSearchModalController }) =>
          signal.aborted ? null : initSearchModalController(signal),
        )
        .catch((error: unknown) => {
          controllerPromise = null;
          console.warn('Failed to load search modal:', error);
          return null;
        });
    }
    return controllerPromise;
  };

  const openModal = async () => {
    const controller = await ensureController();
    if (!signal.aborted) {
      await controller?.open();
    }
  };

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-search-trigger]')) {
        void openModal();
      }
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing) return;
      const isCmdK =
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === 'k';
      const isSlash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;

      if (isCmdK) {
        if (dialog.open) {
          event.preventDefault();
          dialog.close();
          return;
        }
        if (!isEditableTarget(event.target)) {
          event.preventDefault();
          void openModal();
        }
        return;
      }

      if (isSlash && !dialog.open && !isEditableTarget(event.target)) {
        event.preventDefault();
        void openModal();
      }
    },
    { signal },
  );
}

// ---------------------------------------------------------------------------
// 5. Lightbox Trigger (lazy-loads ./lightbox only when eligible images exist)
// ---------------------------------------------------------------------------
const LIGHTBOX_SELECTOR =
  '.prose img:not(.not-prose img), .moment-images img, img[data-lightbox], [data-lightbox] img';

function isLightboxEligible(img: HTMLImageElement): boolean {
  if (!img.matches(LIGHTBOX_SELECTOR) || img.hasAttribute('data-no-lightbox')) return false;
  const parentLink = img.closest('a');
  if (
    parentLink &&
    !img.hasAttribute('data-lightbox') &&
    !parentLink.hasAttribute('data-lightbox')
  ) {
    return false;
  }
  return true;
}

let activeLightboxCleanup: (() => void) | null = null;

function initLightboxTrigger(signal: AbortSignal): void {
  let eligibleCount = 0;
  for (const img of document.querySelectorAll<HTMLImageElement>(LIGHTBOX_SELECTOR)) {
    if (!isLightboxEligible(img)) continue;
    eligibleCount += 1;
    if (!img.hasAttribute('tabindex')) img.setAttribute('tabindex', '0');
    if (!img.hasAttribute('role')) img.setAttribute('role', 'button');
    img.setAttribute('aria-haspopup', 'dialog');
    if (!img.hasAttribute('aria-label')) {
      const alt = img.alt.trim();
      img.setAttribute('aria-label', alt ? `Preview image: ${alt}` : 'Preview image');
    }
  }
  if (eligibleCount === 0) return;

  let controllerPromise: Promise<LightboxController | null> | null = null;

  const ensureController = (): Promise<LightboxController | null> => {
    if (!controllerPromise) {
      controllerPromise = import('./lightbox')
        .then(({ initLightboxController }) => {
          if (signal.aborted) return null;
          const controller = initLightboxController(signal, isLightboxEligible);
          if (controller) {
            activeLightboxCleanup = controller.cleanup;
          }
          return controller;
        })
        .catch((error: unknown) => {
          controllerPromise = null;
          console.warn('Failed to load lightbox:', error);
          return null;
        });
    }
    return controllerPromise;
  };

  if (typeof window.requestIdleCallback === 'function') {
    const idleId = window.requestIdleCallback(() => void ensureController(), { timeout: 2000 });
    signal.addEventListener('abort', () => window.cancelIdleCallback(idleId), { once: true });
  } else {
    const timerId = window.setTimeout(() => void ensureController(), 1500);
    signal.addEventListener('abort', () => window.clearTimeout(timerId), { once: true });
  }

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (target instanceof HTMLImageElement && isLightboxEligible(target)) {
        void ensureController().then((controller) => {
          if (!signal.aborted) controller?.openForImage(target);
        });
      }
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const dialog = document.getElementById('lightbox-dialog') as HTMLDialogElement | null;
      if (dialog?.open) return;
      const target = event.target;
      if (!(target instanceof HTMLImageElement) || !isLightboxEligible(target)) return;
      event.preventDefault();
      void ensureController().then((controller) => {
        if (!signal.aborted) controller?.openForImage(target);
      });
    },
    { signal },
  );
}

function cleanupLightbox(): void {
  activeLightboxCleanup?.();
  activeLightboxCleanup = null;
  const dialog = document.getElementById('lightbox-dialog') as HTMLDialogElement | null;
  if (dialog?.open) {
    dialog.close();
  }
}

// ---------------------------------------------------------------------------
// 6. Page Glow Fallback & Conditional Mermaid Renderer
// ---------------------------------------------------------------------------
const MERMAID_SELECTOR = 'pre > code.language-mermaid, .mermaid';

const supportsScrollGlow =
  typeof CSS !== 'undefined' &&
  CSS.supports('animation-timeline', 'scroll()') &&
  CSS.supports('animation-range', '0px 100dvh');

function initPageEnhancements(signal: AbortSignal): void {
  const mainContent = document.getElementById('main-content');
  if (mainContent?.querySelector('.code-block button.code-copy')) {
    void import('./clipboard')
      .then(({ bindCodeCopy }) => {
        if (!signal.aborted) {
          bindCodeCopy(mainContent, signal);
        }
      })
      .catch((error: unknown) => {
        console.warn('Failed to load code copy handler:', error);
      });
  }

  if (document.querySelector(MERMAID_SELECTOR)) {
    void import('./mermaid-renderer')
      .then(({ initMermaidPage }) => {
        if (!signal.aborted) {
          initMermaidPage(signal);
        }
      })
      .catch((error: unknown) => {
        console.warn('Failed to load Mermaid renderer:', error);
      });
  }

  if (!supportsScrollGlow) {
    const el = document.querySelector<HTMLElement>('.page-glow');
    if (!el) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      if (reducedMotion.matches) {
        el.style.opacity = '1';
        return;
      }
      const vh = window.innerHeight;
      const opacity = vh > 0 ? Math.max(0, 1 - window.scrollY / vh) : 1;
      el.style.opacity = String(opacity);
    };

    const scheduleRaf = createRafScheduler(update, signal);
    const scheduleUpdate = () => {
      if (!reducedMotion.matches) scheduleRaf();
    };

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true, signal });
    window.addEventListener('resize', scheduleUpdate, { passive: true, signal });
    reducedMotion.addEventListener('change', update, { signal });
  }
}

// ---------------------------------------------------------------------------
// Unified Global Shell Entry
// ---------------------------------------------------------------------------
let shellInitialized = false;

export function initShell(): void {
  if (shellInitialized) return;
  shellInitialized = true;

  trackBackSource();
  onPageLoad(
    (signal) => {
      initHeader(signal);
      initThemeToggle(signal);
      initToast(signal);
      initSearchTrigger(signal);
      initLightboxTrigger(signal);
      initPageEnhancements(signal);
    },
    () => {
      closeSearchModal();
      cleanupLightbox();
      cleanupToast();
    },
  );
}
