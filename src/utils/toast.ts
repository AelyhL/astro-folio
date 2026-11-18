export interface ToastDetail {
  message: string;
  time?: number;
}

declare global {
  interface DocumentEventMap {
    toast: CustomEvent<ToastDetail>;
  }
}

export function showToast(message: string, time?: number): void {
  if (typeof document === 'undefined') return;
  document.dispatchEvent(new CustomEvent('toast', { detail: { message, time } }));
}
