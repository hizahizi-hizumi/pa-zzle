type RandomProblemUnavailable = {
  gameId: string;
  avoidsCurrentProblem: boolean;
  onPlayAny?: () => void;
  openTargetsScreen?: () => void;
};

let notice: RandomProblemUnavailable | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export const randomProblemUnavailable = {
  getSnapshot(): RandomProblemUnavailable | null {
    return notice;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  show(unavailable: RandomProblemUnavailable): void {
    notice = unavailable;
    notify();
  },
  dismiss(): void {
    notice = null;
    notify();
  },
};
