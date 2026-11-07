import {
  isPlayAttempt,
  isPlayAttemptCleared,
  isSamePlayStart,
  type PlayAttempt,
  type PlayAttemptAbandonment,
} from "@/features/records/play-attempt";
import { readPlayRecords } from "@/features/records/storage";
import {
  getDefaultStorage,
  type BrowserStorage as PlayRecordStorage,
} from "@/lib/browser-storage";

const PLAY_ATTEMPTS_STORAGE_KEY = "pa-zzle.play-attempts.v1";

const listeners = new Set<() => void>();
let snapshot: { stored: string | null; attempts: PlayAttempt[] } | null = null;

function readStoredPlayAttempts(
  storage: PlayRecordStorage | null,
): string | null {
  try {
    return storage?.getItem(PLAY_ATTEMPTS_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function parsePlayAttempts(stored: string | null): PlayAttempt[] {
  try {
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter(isPlayAttempt) : [];
  } catch {
    return [];
  }
}

function readPlayAttemptsForUpdate(
  storage: PlayRecordStorage,
): PlayAttempt[] | null {
  try {
    const stored = storage.getItem(PLAY_ATTEMPTS_STORAGE_KEY);
    if (stored === null) {
      return [];
    }
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) && parsed.every(isPlayAttempt) ? parsed : null;
  } catch {
    return null;
  }
}

export function readPlayAttempts(
  storage: PlayRecordStorage | null = getDefaultStorage(),
): PlayAttempt[] {
  return parsePlayAttempts(readStoredPlayAttempts(storage));
}

export function readPlayAttemptsSnapshot(): readonly PlayAttempt[] {
  const stored = readStoredPlayAttempts(getDefaultStorage());
  if (snapshot?.stored !== stored) {
    snapshot = { stored, attempts: parsePlayAttempts(stored) };
  }
  return snapshot.attempts;
}

export function subscribePlayAttempts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function updatePlayAttempts(
  storage: PlayRecordStorage | null,
  update: (
    attempts: PlayAttempt[],
    storage: PlayRecordStorage,
  ) => PlayAttempt[] | null,
): void {
  if (!storage) {
    return;
  }

  const attempts = readPlayAttemptsForUpdate(storage);
  if (attempts === null) {
    return;
  }
  const updated = update(attempts, storage);
  if (!updated) {
    return;
  }

  try {
    storage.setItem(PLAY_ATTEMPTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // 保存できなくてもプレイを妨げないよう、失敗は無視する。
    return;
  }
  for (const listener of listeners) {
    listener();
  }
}

export function startPlayAttempt(
  attempt: PlayAttempt,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  updatePlayAttempts(storage, (attempts) => {
    const existing = attempts.find((entry) => isSamePlayStart(entry, attempt));
    if (!existing) return [...attempts, attempt];
    return existing.abandonment === null
      ? null
      : attempts.map((entry) =>
          entry === existing ? { ...entry, abandonment: null } : entry,
        );
  });
}

export function abandonPlayAttempt(
  play: Pick<PlayAttempt, "gameId" | "startedAt">,
  abandonment: PlayAttemptAbandonment,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  updatePlayAttempts(storage, (attempts, available) => {
    const attempt = attempts.find((existing) =>
      isSamePlayStart(existing, play),
    );
    if (
      !attempt ||
      attempt.abandonment ||
      abandonment.abandonedAt < attempt.startedAt ||
      isPlayAttemptCleared(attempt, readPlayRecords(available))
    ) {
      return null;
    }

    return attempts.map((existing) =>
      existing === attempt ? { ...existing, abandonment } : existing,
    );
  });
}

/** クリアした試行は完了記録から導出できるので、重複して保持しない。 */
export function removeClearedPlayAttempts(
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  updatePlayAttempts(storage, (attempts, available) => {
    const records = readPlayRecords(available);
    const remaining = attempts.filter(
      (attempt) => !isPlayAttemptCleared(attempt, records),
    );
    return remaining.length === attempts.length ? null : remaining;
  });
}
