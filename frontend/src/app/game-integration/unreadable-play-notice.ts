let shown = false;
const listeners = new Set<() => void>();

function setShown(next: boolean): void {
  shown = next;
  for (const listener of listeners) listener();
}

export const unreadablePlayNotice = {
  isShown(): boolean {
    return shown;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  show(): void {
    setShown(true);
  },
  dismiss(): void {
    setShown(false);
  },
};
