import type { PlayRecord } from "@/features/records/play-record";
import type { ProblemIdentity } from "@/games/problem-id";
import {
  isFiniteNumber,
  isNonNegativeFiniteNumber,
  isRecordObject,
} from "@/lib/type-guards";

export type PlayAttemptStart = {
  difficulty: string;
  problemIdentity: ProblemIdentity;
};

export type PlayAttemptProgress = Readonly<Record<string, number>>;

export type PlayAttemptAbandonment = {
  abandonedAt: number;
  progress: PlayAttemptProgress;
};

/** 完了したかどうかは、同じゲームで同じ時刻に始めた完了記録から導出し、重複して持たない。 */
export type PlayAttempt = {
  gameId: string;
  startedAt: number;
  start: PlayAttemptStart;
  abandonment: PlayAttemptAbandonment | null;
  updatedAt?: number;
  /** 読めない形でも試行を失わないよう確かめずに通すので、使う側が型を確かめる。 */
  context?: unknown;
};

export type AbandonedPlayAttempt = PlayAttempt & {
  abandonment: PlayAttemptAbandonment;
};

export type PlayStartKey = Pick<PlayAttempt, "gameId" | "startedAt">;

export function isSamePlayStart(left: PlayStartKey, right: PlayStartKey) {
  return left.gameId === right.gameId && left.startedAt === right.startedAt;
}

export function getPlayAttemptUpdatedAt({
  startedAt,
  abandonment,
  updatedAt,
}: PlayAttempt): number {
  return Math.max(startedAt, abandonment?.abandonedAt ?? 0, updatedAt ?? 0);
}

export function isPlayAttemptCleared(
  attempt: PlayAttempt,
  records: readonly PlayRecord[],
): boolean {
  return records.some((record) => isSamePlayStart(record, attempt));
}

export function toPlayStartKey({ gameId, startedAt }: PlayStartKey): string {
  return `${startedAt}:${gameId}`;
}

export function getAbandonedPlayAttempts(
  attempts: readonly PlayAttempt[],
  records: readonly PlayRecord[],
): AbandonedPlayAttempt[] {
  // 記録が数千件あっても試行ごとに全記録を探さないよう、完了したプレイの開始を先にまとめる。
  const clearedStarts = new Set(records.map(toPlayStartKey));
  return attempts.filter(
    (attempt): attempt is AbandonedPlayAttempt =>
      attempt.abandonment !== null &&
      !clearedStarts.has(toPlayStartKey(attempt)),
  );
}

function isPlayAttemptStart(value: unknown): value is PlayAttemptStart {
  return (
    isRecordObject(value) &&
    typeof value.difficulty === "string" &&
    isRecordObject(value.problemIdentity)
  );
}

function isPlayAttemptAbandonment(
  value: unknown,
  startedAt: number,
): value is PlayAttemptAbandonment {
  return (
    isRecordObject(value) &&
    isFiniteNumber(value.abandonedAt) &&
    value.abandonedAt >= startedAt &&
    isRecordObject(value.progress) &&
    Object.values(value.progress).every(isNonNegativeFiniteNumber)
  );
}

export function isPlayAttempt(value: unknown): value is PlayAttempt {
  return (
    isRecordObject(value) &&
    typeof value.gameId === "string" &&
    value.gameId.length > 0 &&
    isFiniteNumber(value.startedAt) &&
    isPlayAttemptStart(value.start) &&
    (value.abandonment === null ||
      isPlayAttemptAbandonment(value.abandonment, value.startedAt)) &&
    (value.updatedAt === undefined || isFiniteNumber(value.updatedAt))
  );
}
