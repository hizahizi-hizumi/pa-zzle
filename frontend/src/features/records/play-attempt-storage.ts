import {
  getPlayAttemptUpdatedAt,
  isPlayAttempt,
  isPlayAttemptCleared,
  isSamePlayStart,
  type PlayAttempt,
  type PlayAttemptAbandonment,
  type PlayStartKey,
  toPlayStartKey,
} from "@pa-zzle/shared/records/play-attempt";
import { announcePlayEnded } from "@/features/records/play-ended";
import { readPlayRecords } from "@/features/records/storage";
import { markUnsent } from "@/features/records/sync/unsent-marks";
import {
  getDefaultStorage,
  listStoredItems,
  type BrowserStorage as PlayRecordStorage,
  parseStoredJson,
} from "@/lib/browser-storage";

// 近い時刻にほかのタブが保存した試行を消さないよう、完了記録と同じく試行ごとに別のキーへ書く。
const PLAY_ATTEMPT_KEY_PREFIX = "pa-zzle.play-attempts.v1:";

// 試行ごとのキーに分ける前の、全試行を並べた値。読むだけにし、書き換えない。
const LISTED_PLAY_ATTEMPTS_KEY = "pa-zzle.play-attempts.v1";

type StoredPlayAttempts = {
  listed: string | null;
  separate: readonly string[];
};

const nothingStored: StoredPlayAttempts = { listed: null, separate: [] };

const listeners = new Set<() => void>();
let snapshot: { stored: StoredPlayAttempts; attempts: PlayAttempt[] } | null =
  null;

function toPlayAttemptKey(play: PlayStartKey): string {
  return `${PLAY_ATTEMPT_KEY_PREFIX}${toPlayStartKey(play)}`;
}

function readStoredPlayAttempts(
  storage: PlayRecordStorage | null,
): StoredPlayAttempts {
  if (!storage) {
    return nothingStored;
  }
  try {
    return {
      listed: storage.getItem(LISTED_PLAY_ATTEMPTS_KEY),
      separate: listStoredItems(storage, PLAY_ATTEMPT_KEY_PREFIX).map(
        ({ value }) => value,
      ),
    };
  } catch {
    return nothingStored;
  }
}

function isSameStoredPlayAttempts(
  left: StoredPlayAttempts,
  right: StoredPlayAttempts,
): boolean {
  return (
    left.listed === right.listed &&
    left.separate.length === right.separate.length &&
    left.separate.every((value, index) => value === right.separate[index])
  );
}

function parseListedPlayAttempts(listed: string | null): PlayAttempt[] {
  const parsed = listed === null ? [] : parseStoredJson(listed);
  return Array.isArray(parsed) ? parsed.filter(isPlayAttempt) : [];
}

function parsePlayAttempts({
  listed,
  separate,
}: StoredPlayAttempts): PlayAttempt[] {
  // 並べた値にある試行の離脱と復帰も別のキーへ書くので、同じプレイは別のキーの値を優先する。
  const attempts = new Map(
    [
      ...parseListedPlayAttempts(listed),
      ...separate.map(parseStoredJson).filter(isPlayAttempt),
    ].map((attempt) => [toPlayStartKey(attempt), attempt]),
  );
  return [...attempts.values()].sort(
    (left, right) => left.startedAt - right.startedAt,
  );
}

export function readPlayAttempts(
  storage: PlayRecordStorage | null = getDefaultStorage(),
): PlayAttempt[] {
  return parsePlayAttempts(readStoredPlayAttempts(storage));
}

export function readPlayAttemptsSnapshot(): readonly PlayAttempt[] {
  const stored = readStoredPlayAttempts(getDefaultStorage());
  if (!snapshot || !isSameStoredPlayAttempts(snapshot.stored, stored)) {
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

export function notifyPlayAttemptsChanged(): void {
  for (const listener of listeners) {
    listener();
  }
}

function findListedPlayAttempt(
  storage: PlayRecordStorage,
  play: PlayStartKey,
): PlayAttempt | null {
  return (
    parseListedPlayAttempts(storage.getItem(LISTED_PLAY_ATTEMPTS_KEY)).find(
      (attempt) => isSamePlayStart(attempt, play),
    ) ?? null
  );
}

export function hasStartedPlay(play: PlayStartKey): boolean {
  // クリアすると試行は消えるので、完了記録も始めた証拠にする。
  return [...readPlayAttempts(), ...readPlayRecords()].some((started) =>
    isSamePlayStart(started, play),
  );
}

function getNextUpdatedAt(current: PlayAttempt, at: number): number {
  return Math.max(at, getPlayAttemptUpdatedAt(current) + 1);
}

function updatePlayAttempt(
  play: PlayStartKey,
  storage: PlayRecordStorage | null,
  update: (
    current: PlayAttempt | null,
    storage: PlayRecordStorage,
  ) => PlayAttempt | null,
): "saved" | "unchanged" {
  if (!storage) {
    return "unchanged";
  }

  const key = toPlayAttemptKey(play);
  try {
    const stored = storage.getItem(key);
    const parsed = stored === null ? null : parseStoredJson(stored);
    if (stored !== null && !isPlayAttempt(parsed)) {
      return "unchanged";
    }
    const current = isPlayAttempt(parsed)
      ? parsed
      : findListedPlayAttempt(storage, play);
    const updated = update(current, storage);
    if (!updated) {
      return "unchanged";
    }
    storage.setItem(key, JSON.stringify(updated));
  } catch {
    // 保存できなくてもプレイを妨げないよう、失敗は無視する。
    return "unchanged";
  }
  markUnsent("attempt", toPlayStartKey(play), storage);
  notifyPlayAttemptsChanged();
  return "saved";
}

export function startPlayAttempt(
  attempt: Omit<PlayAttempt, "updatedAt">,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  const now = Date.now();
  updatePlayAttempt(attempt, storage, (current) => {
    if (!current) return { ...attempt, updatedAt: now };
    return current.abandonment === null
      ? null
      : {
          ...current,
          abandonment: null,
          updatedAt: getNextUpdatedAt(current, now),
          context: attempt.context,
        };
  });
}

export function abandonPlayAttempt(
  play: PlayStartKey & Pick<PlayAttempt, "context">,
  abandonment: PlayAttemptAbandonment,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  const outcome = updatePlayAttempt(play, storage, (current, available) => {
    if (
      !current ||
      current.abandonment ||
      abandonment.abandonedAt < current.startedAt ||
      isPlayAttemptCleared(current, readPlayRecords(available))
    ) {
      return null;
    }
    return {
      ...current,
      abandonment,
      updatedAt: getNextUpdatedAt(current, abandonment.abandonedAt),
      context: play.context,
    };
  });
  if (outcome === "saved") {
    announcePlayEnded();
  }
}

function listClearedStarts(storage: PlayRecordStorage): ReadonlySet<string> {
  return new Set(readPlayRecords(storage).map(toPlayStartKey));
}

/** クリアした試行は完了記録から導出できるので除く。全試行を並べた値の分は、書き換えずに残る。 */
export function removeClearedPlayAttempts(
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  if (!storage) {
    return;
  }

  try {
    const stored = listStoredItems(storage, PLAY_ATTEMPT_KEY_PREFIX);
    if (stored.length === 0) {
      return;
    }
    const clearedStarts = listClearedStarts(storage);
    const clearedKeys = stored
      .filter(({ value }) => {
        const attempt = parseStoredJson(value);
        return (
          isPlayAttempt(attempt) && clearedStarts.has(toPlayStartKey(attempt))
        );
      })
      .map(({ key }) => key);
    if (clearedKeys.length === 0) {
      return;
    }
    for (const key of clearedKeys) {
      storage.removeItem(key);
    }
  } catch {
    // 残っても完了記録を優先して読むので、失敗は無視する。
    return;
  }
  notifyPlayAttemptsChanged();
}

export function selectNewerPlayAttempts(
  candidates: readonly PlayAttempt[],
  storage: PlayRecordStorage,
): PlayAttempt[] {
  const saved = readPlayAttemptsByStartKey(
    candidates.map(toPlayStartKey),
    storage,
  );
  const newer = candidates.filter((candidate) => {
    const key = toPlayStartKey(candidate);
    const current = saved.get(key);
    return current
      ? getPlayAttemptUpdatedAt(current) < getPlayAttemptUpdatedAt(candidate)
      : storage.getItem(`${PLAY_ATTEMPT_KEY_PREFIX}${key}`) === null;
  });
  if (newer.length === 0) {
    return [];
  }
  const clearedStarts = listClearedStarts(storage);
  return newer.filter(
    (candidate) => !clearedStarts.has(toPlayStartKey(candidate)),
  );
}

/** 保存できなければ例外を投げる。`selectNewerPlayAttempts` で選んだ試行を渡す。 */
export function importPlayAttempt(
  attempt: PlayAttempt,
  storage: PlayRecordStorage,
): void {
  storage.setItem(toPlayAttemptKey(attempt), JSON.stringify(attempt));
}

export function listPlayAttemptStartKeys(storage: PlayRecordStorage): string[] {
  return readPlayAttempts(storage).map(toPlayStartKey);
}

export function readPlayAttemptsByStartKey(
  keys: readonly string[],
  storage: PlayRecordStorage,
): ReadonlyMap<string, PlayAttempt> {
  const found = new Map<string, PlayAttempt>();
  for (const key of keys) {
    const stored = storage.getItem(`${PLAY_ATTEMPT_KEY_PREFIX}${key}`);
    const attempt = stored === null ? null : parseStoredJson(stored);
    if (isPlayAttempt(attempt)) {
      found.set(key, attempt);
    }
  }
  if (found.size < keys.length) {
    const missing = new Set(keys.filter((key) => !found.has(key)));
    const listed = storage.getItem(LISTED_PLAY_ATTEMPTS_KEY);
    for (const attempt of parseListedPlayAttempts(listed)) {
      const key = toPlayStartKey(attempt);
      if (missing.has(key)) {
        found.set(key, attempt);
      }
    }
  }
  return found;
}
