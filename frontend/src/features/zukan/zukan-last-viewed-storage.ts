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

/**
 * 挑戦中の問題を残す前の保存は解いた問題の評価段階だけを持ち、同じ形のまま挑戦中の問題が無いものとして読める。
 */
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

function isWritableViewedStatuses(
  value: unknown,
): value is ZukanViewedStatuses {
  if (!isRecordObject(value)) {
    return false;
  }
  return Object.entries(value).every(
    ([difficulty, section]) =>
      parseDifficultyLevel(difficulty) !== undefined &&
      isRecordObject(section) &&
      Object.values(section).every(isZukanViewedStatus),
  );
}

function readStoredGames(
  storage: PlayRecordStorage,
): Record<string, unknown> | null {
  try {
    const stored = storage.getItem(ZUKAN_LAST_VIEWED_STORAGE_KEY);
    const parsed: unknown = stored === null ? {} : JSON.parse(stored);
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
  const games = readStoredGames(storage);
  if (games === null) {
    return;
  }
  const previousGame = Object.hasOwn(games, gameId) ? games[gameId] : {};
  if (!isWritableViewedStatuses(previousGame)) {
    return;
  }
  const game = { ...previousGame, ...statuses };
  // 保存できなくても図鑑を見るのを妨げないよう、失敗は無視する。
  try {
    storage.setItem(
      ZUKAN_LAST_VIEWED_STORAGE_KEY,
      JSON.stringify({ ...games, [gameId]: game }),
    );
  } catch {
    return;
  }
}
