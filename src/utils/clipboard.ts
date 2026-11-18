import { showToast } from './toast';

const feedbackTimers = new WeakMap<HTMLElement, number>();

function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.tabIndex = -1;
  textarea.style.cssText =
    'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;font-size:16px;';

  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.body.appendChild(textarea);

  let ok = false;
  try {
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const execCommand = (document as Document & { execCommand?: (cmd: string) => boolean })
      .execCommand;
    ok = typeof execCommand === 'function' && execCommand.call(document, 'copy');
  } catch {
    ok = false;
  } finally {
    textarea.remove();
    previousFocus?.focus({ preventScroll: true });
  }
  return ok;
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back below when Clipboard API is denied or unavailable
    }
  }
  return legacyCopy(text);
}

function showCopiedFeedback(button: HTMLElement): void {
  showToast('Copied to clipboard');
  const idleIcon = button.querySelector('[data-copy-icon="idle"]');
  const doneIcon = button.querySelector('[data-copy-icon="done"]');
  button.dataset.copied = 'true';
  idleIcon?.classList.add('hidden');
  doneIcon?.classList.remove('hidden');

  const existing = feedbackTimers.get(button);
  if (existing !== undefined) {
    window.clearTimeout(existing);
  }
  const timer = window.setTimeout(() => {
    button.dataset.copied = 'false';
    idleIcon?.classList.remove('hidden');
    doneIcon?.classList.add('hidden');
    feedbackTimers.delete(button);
  }, 2000);
  feedbackTimers.set(button, timer);
}

/**
 * Copy `text` to the clipboard and update UI feedback: shows `errorMessage`
 * via toast on failure, or triggers `showCopiedFeedback(button)` on success.
 */
export async function copyWithFeedback(
  text: string,
  button: HTMLElement,
  errorMessage = 'Failed to copy to clipboard',
): Promise<boolean> {
  const copied = await copyToClipboard(text);
  if (!copied) {
    showToast(errorMessage);
    return false;
  }
  showCopiedFeedback(button);
  return true;
}

/** Delegate click-to-copy for `.code-block button.code-copy` inside `container`. */
export function bindCodeCopy(container: HTMLElement | null, signal: AbortSignal): void {
  if (!container) return;
  container.addEventListener(
    'click',
    async (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const copyButton = target.closest<HTMLButtonElement>('button.code-copy');
      if (!copyButton) return;

      const block = copyButton.closest('.code-block');
      const pre = block?.querySelector<HTMLPreElement>('pre.astro-code');
      const codeEl = pre?.querySelector('code');
      const rawCode = codeEl?.textContent ?? pre?.textContent ?? '';

      await copyWithFeedback(rawCode, copyButton);
    },
    { signal },
  );
}
