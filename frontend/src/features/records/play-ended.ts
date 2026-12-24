const listeners = new Set<() => void>();

/** クリアか離脱を保存した後に呼ぶ。 */
export function announcePlayEnded(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribePlayEnded(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
