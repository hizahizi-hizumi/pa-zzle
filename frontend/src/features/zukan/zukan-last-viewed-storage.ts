import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
import type {
  ZukanViewedStatus,
  ZukanViewedStatuses,
} from "@/features/zukan/zukan-last-viewed";
import {
  type DifficultyLevel,
  difficultyLevels,
  parseDifficultyLevel,
} from "@/games/difficulty";
import { gameResultLevelsAscending } from "@/games/result";
import {
  getDefaultStorage,
  type BrowserStorage as PlayRecordStorage,
  parseStoredJson,
} from "@/lib/browser-storage";

/**
 * ゲームと難易度ごとのキーに分ける前の、全ゲームを並べた値。読むだけにし、書き換えない。
 * 挑戦中の問題を残す前の保存は解いた問題の評価段階だけを持ち、同じ形のまま挑戦中の問題が無いものとして読める。
 */
const LISTED_ZUKAN_LAST_VIEWED_KEY = "pa-zzle.zukan-last-viewed.v1";

// 近い時刻にほかのタブが保存した状態を消さないよう、ゲームと難易度ごとに別のキーへ書く。
function toZukanLastViewedKey(
  gameId: string,
  difficulty: DifficultyLevel,
): string {
  return `${LISTED_ZUKAN_LAST_VIEWED_KEY}:${gameId}:${difficulty}`;
}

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

function readListedGame(
  storage: PlayRecordStorage,
  gameId: string,
): ZukanViewedStatuses | null {
  const stored = storage.getItem(LISTED_ZUKAN_LAST_VIEWED_KEY);
  const games = stored === null ? null : parseStoredJson(stored);
  return isRecordObject(games) && Object.hasOwn(games, gameId)
    ? parseViewedStatuses(games[gameId])
    : null;
}

function readSeparateSections(
  storage: PlayRecordStorage,
  gameId: string,
): ZukanViewedStatuses {
  const statuses: ZukanViewedStatuses = {};
  for (const { id: difficulty } of difficultyLevels) {
    const stored = storage.getItem(toZukanLastViewedKey(gameId, difficulty));
    const section =
      stored === null ? null : parseViewedSection(parseStoredJson(stored));
    if (section !== null) {
      statuses[difficulty] = section;
    }
  }
  return statuses;
}

export function readZukanLastViewed(
  gameId: string,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): ZukanViewedStatuses | null {
  if (!storage) {
    return null;
  }
  try {
    const listed = readListedGame(storage, gameId);
    const separate = readSeparateSections(storage, gameId);
    return listed === null && Object.keys(separate).length === 0
      ? null
      : { ...listed, ...separate };
  } catch {
    return null;
  }
}

export function writeZukanLastViewed(
  gameId: string,
  statuses: ZukanViewedStatuses,
  storage: PlayRecordStorage | null = getDefaultStorage(),
): void {
  if (!storage) {
    return;
  }
  // 保存できなくても図鑑を見るのを妨げないよう、失敗は無視する。
  try {
    for (const { id: difficulty } of difficultyLevels) {
      const section = statuses[difficulty];
      if (section !== undefined) {
        storage.setItem(
          toZukanLastViewedKey(gameId, difficulty),
          JSON.stringify(section),
        );
      }
    }
  } catch {
    return;
  }
}
