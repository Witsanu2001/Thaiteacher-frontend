export type ToastKind = "success" | "error" | "info";
export type ToastItem = { id: number; kind: ToastKind; message: string; title?: string; leaving: boolean; key: string };
export const TOAST_VISIBLE_MS = 5_000;
export const TOAST_ANIMATION_MS = 300;
export function createToastStore() {
  let items: ToastItem[] = [];
  let serial = 0;
  const listeners = new Set<() => void>();
  const timers = new Map<number, ReturnType<typeof setTimeout>[]>();
  const emit = () => listeners.forEach(listener => listener());
  const clear = (id: number) => { timers.get(id)?.forEach(clearTimeout); timers.delete(id); };
  const remove = (id: number) => { clear(id); items = items.filter(item => item.id !== id); emit(); };
  const dismiss = (id: number) => {
    if (!items.some(item => item.id === id && !item.leaving)) return;
    clear(id);
    items = items.map(item => item.id === id ? { ...item, leaving: true } : item);
    timers.set(id, [setTimeout(() => remove(id), TOAST_ANIMATION_MS)]);
    emit();
  };
  return {
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    snapshot: () => items,
    dismiss,
    push(kind: ToastKind, message: string, title?: string, key = `${kind}:${message}`) {
      message = message.trim();
      if (!message) return;
      const existing = items.find(item => item.key === key && !item.leaving);
      if (existing) return existing.id;
      const id = ++serial;
      // A bounded stack avoids hiding the page when several requests fail together.
      if (items.length >= 3) { clear(items[0].id); items = items.slice(1); }
      items = [...items, { id, kind, message, title, leaving: false, key }];
      timers.set(id, [setTimeout(() => dismiss(id), TOAST_ANIMATION_MS + TOAST_VISIBLE_MS)]);
      emit();
      return id;
    },
  };
}
export const toastStore = createToastStore();
export const toast = {
  success: (message: string) => toastStore.push("success", message),
  error: (message: string) => toastStore.push("error", message),
  info: (message: string, title?: string, key?: string) => toastStore.push("info", message, title, key),
};
