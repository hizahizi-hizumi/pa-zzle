const listeners = new Set<(error: unknown) => void>();

export function announcePlayRecordSaveFailed(error: unknown): void {
  for (const listener of listeners) {
    listener(error);
  }
}

export function subscribePlayRecordSaveFailed(
  listener: (error: unknown) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
