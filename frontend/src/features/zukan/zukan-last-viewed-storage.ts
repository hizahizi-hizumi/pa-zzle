import type {
  ZukanViewedStatus,
  ZukanViewedStatuses,
} from "@/features/zukan/zukan-last-viewed";
import { parseDifficultyLevel } from "@/games/difficulty";
import type { ProblemId } from "@/games/problem-id";
import { gameResultLevelsAscending } from "@/games/result";
import {
  getDefaultStorage,
  type BrowserStorage as PlayRecordStorage,
} from "@/lib/browser-storage";
import { isRecordObject } from "@/lib/type-guards";

const ZUKAN_LAST_VIEWED_STORAGE_KEY = "pa-zzle.zukan-last-viewed.v1";

function isZukanViewedStatus(value: unknown): value is ZukanViewedStatus {
  return (
    value === "attempted" ||
    gameResultLevelsAscending.some((level) => level === value)
  );
}

function parseViewedSection(
  value: unknown,
): Record<ProblemId, ZukanViewedStatus> | null {
  if (!isRecordObject(value)) {
    return null;
  }
  const section: Record<ProblemId, ZukanViewedStatus> = {};
  for (const [problemId, status] of Object.entries(value)) {
    if (isZukanViewedStatus(status)) {
      section[problemId] = status;
    }
  }
  return section;
}

function parseViewedStatuses(value: unknown): ZukanViewedStatuses | null {
  if (!isRecordObject(value)) {
    return null;
  }
  const statuses: ZukanViewedStatuses = {};
  for (const [key, sectionValue] of Object.entries(value)) {
    const difficulty = parseDifficultyLevel(key);
    const section = parseViewedSection(sectionValue);
    if (difficulty !== undefined && section !== null) {
      statuses[difficulty] = section;
    }
  }
  return statuses;
}

function readStoredGames(
  storage: PlayRecordStorage,
): Record<string, unknown> | null {
  try {
    const stored = storage.getItem(ZUKAN_LAST_VIEWED_STORAGE_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : {};
    return isRecordObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function readStoredGame(
  games: Record<string, unknown> | null,
  gameId: string,
): ZukanViewedStatuses | null {
  return games && Object.hasOwn(games, gameId)
    ? parseViewedStatuses(games[gameId])
    : null;
}

export function readZukanLastViewed(
  gameId: string,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): ZukanViewedStatuses | null {
  return readStoredGame(storage ? readStoredGames(storage) : null, gameId);
}

export function writeZukanLastViewed(
  gameId: string,
  statuses: ZukanViewedStatuses,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  if (!storage) {
    return;
  }
  const games = readStoredGames(storage) ?? {};
  const game = { ...readStoredGame(games, gameId), ...statuses };
  try {
    storage.setItem(
      ZUKAN_LAST_VIEWED_STORAGE_KEY,
      JSON.stringify({ ...games, [gameId]: game }),
    );
  } catch {
    return;
  }
}
