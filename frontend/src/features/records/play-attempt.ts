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

export type PlayAttempt = {
  gameId: string;
  startedAt: number;
  start: PlayAttemptStart;
  abandonment: PlayAttemptAbandonment | null;
};

export type AbandonedPlayAttempt = PlayAttempt & {
  abandonment: PlayAttemptAbandonment;
};

type PlayStartKey = Pick<PlayAttempt, "gameId" | "startedAt">;

export function isSamePlayStart(left: PlayStartKey, right: PlayStartKey) {
  return left.gameId === right.gameId && left.startedAt === right.startedAt;
}

export function isPlayAttemptCleared(
  attempt: PlayAttempt,
  records: readonly PlayRecord[],
): boolean {
  return records.some((record) => isSamePlayStart(record, attempt));
}

function toPlayStartKey({ gameId, startedAt }: PlayStartKey): string {
  return `${startedAt}:${gameId}`;
}

export function getAbandonedPlayAttempts(
  attempts: readonly PlayAttempt[],
  records: readonly PlayRecord[],
): AbandonedPlayAttempt[] {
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
      isPlayAttemptAbandonment(value.abandonment, value.startedAt))
  );
}
