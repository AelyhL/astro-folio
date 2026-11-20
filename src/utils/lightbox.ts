import { prefersReducedMotion } from './lifecycle';

const SWIPE_THRESHOLD = 60;
const FLY_MS = 280;
const FLY_EASE = 'cubic-bezier(0.2, 0, 0.2, 1)';
const FLY_CLEANUP_BUFFER_MS = 40;
const CLOSE_FALLBACK_MS = 200;
const DRAG_CLICK_SUPPRESS_MS = 350;
const MIN_DRAG_PX = 10;
const VERTICAL_SLOPE_RATIO = 1.2;
const BOUNDARY_DAMPING = 0.35;
const SNAP_BACK_MS = 160;

interface GalleryItem {
  src: string;
  alt: string;
  el: HTMLImageElement;
}

export interface LightboxController {
  openForImage: (target: HTMLImageElement) => void;
  cleanup: () => void;
}

// Pick the largest srcset candidate so the lightbox renders a high-resolution
// source instead of the small derivative the thumbnail layout selected.
function bestSource(el: HTMLImageElement): string {
  let best = '';
  let bestW = 0;
  for (const candidate of el.srcset.split(',')) {
    const parts = candidate.trim().split(/\s+/);
    const w = Number.parseFloat(parts[1] ?? '');
    if (parts[0] && w > bestW) {
      bestW = w;
      best = parts[0];
    }
  }
  return best || el.currentSrc || el.src;
}

// Uniform-scale FLIP so square-cropped thumbnails fly into full aspect ratio without distortion.
function flyTransform(first: DOMRect, final: DOMRect): string {
  const dx = first.left + first.width / 2 - (final.left + final.width / 2);
  const dy = first.top + first.height / 2 - (final.top + final.height / 2);
  const scale = Math.min(first.width / final.width, first.height / final.height);
  return `translate(${dx}px, ${dy}px) scale(${scale})`;
}

export function initLightboxController(
  signal: AbortSignal,
  isEligible: (img: HTMLImageElement) => boolean,
): LightboxController | null {
  const dialog = document.getElementById('lightbox-dialog') as HTMLDialogElement | null;
  const image = document.getElementById('lightbox-image') as HTMLImageElement | null;
  const caption = document.getElementById('lightbox-caption') as HTMLParagraphElement | null;
  const prev = document.querySelector<HTMLButtonElement>('[data-lightbox-prev]');
  const next = document.querySelector<HTMLButtonElement>('[data-lightbox-next]');
  const counter = document.querySelector<HTMLElement>('[data-lightbox-counter]');

  if (!dialog || !image || !caption) return null;

  let gallery: GalleryItem[] = [];
  let index = 0;
  let dragging = false;
  let dragDx = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let lastDragEndAt = 0;
  let hiddenThumb: HTMLImageElement | null = null;
  let closing = false;
  let flyTimer: number | undefined;
  let closeTimer: number | undefined;
  let previousFocus: HTMLElement | null = null;
  let loadAbort: AbortController | null = null;

  // Scale the image to fit the viewport exactly (upscaling small sources too):
  // CSS cannot reference the intrinsic aspect ratio, so sizing happens here.
  const fitImage = () => {
    const nw = image.naturalWidth;
    const nh = image.naturalHeight;
    if (!nw || !nh) return;
    const scale = Math.min((window.innerWidth * 0.9) / nw, (window.innerHeight * 0.82) / nh);
    image.style.width = `${Math.round(nw * scale)}px`;
  };

  const clearTimers = () => {
    window.clearTimeout(flyTimer);
    window.clearTimeout(closeTimer);
    flyTimer = undefined;
    closeTimer = undefined;
  };

  const cancelPendingLoad = () => {
    loadAbort?.abort();
    loadAbort = null;
  };

  const restoreHiddenThumb = () => {
    if (hiddenThumb) {
      hiddenThumb.style.visibility = '';
      hiddenThumb = null;
    }
  };

  const resetLightbox = () => {
    clearTimers();
    cancelPendingLoad();
    gallery = [];
    index = 0;
    dragging = false;
    dragDx = 0;
    closing = false;
    restoreHiddenThumb();
    image.removeAttribute('src');
    image.alt = '';
    image.style.width = '';
    image.style.transform = '';
    image.style.transition = '';
    image.classList.remove('lightbox-anim-next', 'lightbox-anim-prev');
    caption.textContent = '';
    caption.classList.add('hidden');
    prev?.classList.add('hidden');
    next?.classList.add('hidden');
    if (counter) {
      counter.textContent = '';
      counter.classList.add('hidden');
    }
    dialog.classList.remove('lightbox-open');
  };

  const cleanup = () => {
    if (dialog.open) {
      dialog.close();
    }
    resetLightbox();
    previousFocus = null;
  };

  signal.addEventListener(
    'abort',
    () => {
      clearTimers();
      cancelPendingLoad();
    },
    { once: true },
  );

  image.addEventListener('load', fitImage, { signal });

  window.addEventListener(
    'resize',
    () => {
      if (dialog.open) fitImage();
    },
    { passive: true, signal },
  );

  image.addEventListener(
    'error',
    () => {
      restoreHiddenThumb();
    },
    { signal },
  );

  const flyIn = (thumb: HTMLImageElement) => {
    if (!dialog.open || closing || prefersReducedMotion()) return;
    const first = thumb.getBoundingClientRect();
    const final = image.getBoundingClientRect();
    if (first.width <= 0 || first.height <= 0 || final.width <= 0 || final.height <= 0) return;
    image.style.transform = flyTransform(first, final);
    // Force reflow so the browser commits the starting FLIP transform before transitioning.
    void image.offsetWidth;
    image.style.transition = `transform ${FLY_MS}ms ${FLY_EASE}`;
    image.style.transform = '';
    window.clearTimeout(flyTimer);
    flyTimer = window.setTimeout(() => {
      image.style.transition = '';
      flyTimer = undefined;
    }, FLY_MS + FLY_CLEANUP_BUFFER_MS);
  };

  const requestClose = () => {
    if (!dialog.open || closing) return;
    closing = true;
    window.clearTimeout(flyTimer);
    flyTimer = undefined;
    cancelPendingLoad();
    dialog.classList.remove('lightbox-open');
    if (prefersReducedMotion()) {
      dialog.close();
      return;
    }
    const thumb = gallery[index]?.el;
    const first = thumb?.isConnected ? thumb.getBoundingClientRect() : null;
    const final = image.getBoundingClientRect();
    const canFly =
      first !== null && first.width > 0 && first.height > 0 && final.width > 0 && final.height > 0;
    if (canFly) {
      image.style.transition = `transform ${FLY_MS}ms ${FLY_EASE}`;
      image.style.transform = flyTransform(first, final);
    }
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(
      () => {
        if (dialog.open) dialog.close();
      },
      canFly ? FLY_MS + 20 : CLOSE_FALLBACK_MS,
    );
  };

  const showImage = (i: number, dir?: 'next' | 'prev') => {
    const item = gallery[i];
    if (!item) return;

    cancelPendingLoad();
    index = i;
    image.src = item.src;
    image.alt = item.alt;
    if (image.complete && image.naturalWidth > 0) fitImage();

    if (item.el !== hiddenThumb) {
      restoreHiddenThumb();
      item.el.style.visibility = 'hidden';
      hiddenThumb = item.el;
    }

    const altText = item.alt.trim();
    caption.textContent = altText;
    caption.classList.toggle('hidden', !altText);

    const multi = gallery.length > 1;
    prev?.classList.toggle('hidden', !multi || i === 0);
    next?.classList.toggle('hidden', !multi || i === gallery.length - 1);
    if (counter) {
      counter.textContent = `${i + 1} / ${gallery.length}`;
      counter.classList.toggle('hidden', !multi);
    }

    if (dir) {
      image.classList.remove('lightbox-anim-next', 'lightbox-anim-prev');
      // Force reflow so re-adding the animation class restarts the transition.
      void image.offsetWidth;
      image.classList.add(dir === 'next' ? 'lightbox-anim-next' : 'lightbox-anim-prev');
    }
  };

  dialog.addEventListener(
    'close',
    () => {
      resetLightbox();
      if (previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
      previousFocus = null;
    },
    { signal },
  );

  dialog.addEventListener(
    'cancel',
    (event) => {
      event.preventDefault();
      requestClose();
    },
    { signal },
  );

  dialog.addEventListener(
    'click',
    (event) => {
      if (closing) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-lightbox-prev]')) {
        if (index > 0) showImage(index - 1, 'prev');
        return;
      }
      if (target.closest('[data-lightbox-next]')) {
        if (index < gallery.length - 1) showImage(index + 1, 'next');
        return;
      }
      if (
        target.closest('#lightbox-image') ||
        target === dialog ||
        target.classList.contains('modal-box')
      ) {
        if (performance.now() - lastDragEndAt < DRAG_CLICK_SUPPRESS_MS) return;
        requestClose();
      }
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (!dialog.open || closing) return;
      if (event.key === 'ArrowLeft' && index > 0) {
        showImage(index - 1, 'prev');
      } else if (event.key === 'ArrowRight' && index < gallery.length - 1) {
        showImage(index + 1, 'next');
      }
    },
    { signal },
  );

  dialog.addEventListener(
    'touchstart',
    (event) => {
      if (closing) return;
      dragging = event.touches.length === 1 && gallery.length > 1;
      if (!dragging) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      dragDx = 0;
    },
    { passive: true, signal },
  );

  dialog.addEventListener(
    'touchmove',
    (event) => {
      if (closing || !dragging || event.touches.length !== 1) return;
      const dx = event.touches[0].clientX - touchStartX;
      const dy = event.touches[0].clientY - touchStartY;
      if (Math.abs(dy) > Math.abs(dx) * VERTICAL_SLOPE_RATIO) {
        dragDx = 0;
        image.style.transform = '';
        return;
      }
      dragDx = dx;
      const atBoundary = (index === 0 && dx > 0) || (index === gallery.length - 1 && dx < 0);
      image.style.transform = `translateX(${atBoundary ? dx * BOUNDARY_DAMPING : dx}px)`;
    },
    { passive: true, signal },
  );

  dialog.addEventListener(
    'touchend',
    () => {
      if (closing || !dragging) return;
      dragging = false;
      if (Math.abs(dragDx) > MIN_DRAG_PX) lastDragEndAt = performance.now();
      const current = image.style.transform;
      image.style.transform = '';
      if (dragDx <= -SWIPE_THRESHOLD && index < gallery.length - 1) {
        showImage(index + 1, 'next');
      } else if (dragDx >= SWIPE_THRESHOLD && index > 0) {
        showImage(index - 1, 'prev');
      } else if (dragDx !== 0 && !prefersReducedMotion()) {
        image.animate(
          [{ transform: current || 'translateX(0px)' }, { transform: 'translateX(0px)' }],
          { duration: SNAP_BACK_MS, easing: 'ease-out' },
        );
      }
      dragDx = 0;
    },
    { passive: true, signal },
  );

  dialog.addEventListener(
    'touchcancel',
    () => {
      if (!dragging) return;
      dragging = false;
      dragDx = 0;
      image.style.transform = '';
    },
    { passive: true, signal },
  );

  const openForImage = (target: HTMLImageElement) => {
    if (closing || !isEligible(target)) return;

    const container = target.closest('.moment-images');
    if (container) {
      const imgs = Array.from(container.querySelectorAll('img')).filter(isEligible);
      gallery = imgs.map((el) => ({ src: bestSource(el), alt: el.alt, el }));
      index = Math.max(0, imgs.indexOf(target));
    } else {
      const src = bestSource(target);
      if (!src) return;
      gallery = [{ src, alt: target.alt, el: target }];
      index = 0;
    }

    if (!gallery[index]?.src) return;
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    showImage(index);

    if (!dialog.open) {
      dialog.showModal();
      dialog.focus({ preventScroll: true });
      void dialog.offsetWidth;
      dialog.classList.add('lightbox-open');
      const thumb = gallery[index].el;
      if (image.complete && image.naturalWidth > 0) {
        flyIn(thumb);
      } else {
        cancelPendingLoad();
        const controller = new AbortController();
        loadAbort = controller;
        image.addEventListener(
          'load',
          () => {
            if (loadAbort === controller) {
              loadAbort = null;
            }
            if (!controller.signal.aborted && !signal.aborted) {
              flyIn(thumb);
            }
          },
          { once: true, signal: controller.signal },
        );
      }
    }
  };

  return { openForImage, cleanup };
}
