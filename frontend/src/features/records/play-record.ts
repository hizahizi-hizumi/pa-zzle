import {
  isFiniteNumber,
  isNonEmptyString,
  isPositiveInteger,
  isRecordObject,
} from "@/lib/type-guards";

/** 端末ごとの時計のずれとして、今より先の時刻の記録を受け入れる幅。 */
export const CLOCK_SKEW_ALLOWANCE_MS = 24 * 60 * 60 * 1000;

export type PlayContext = {
  clientId: string | null;
  appRevision: string | null;
  awayMs: number | null;
  howToPlayMs: number | null;
};

export type PlayRecord = {
  id: string;
  gameId: string;
  startedAt: number;
  completedAt: number;
  payloadVersion: number;
  payload: unknown;
  /** 読めない形でも記録を失わないよう確かめずに通すので、使う側が型を確かめる。 */
  context?: unknown;
};

export function createPlayRecordId(
  parts: readonly (string | number)[],
): string {
  return parts.map(String).join(":");
}

export function isPlayRecord(value: unknown): value is PlayRecord {
  return (
    isRecordObject(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.gameId) &&
    isFiniteNumber(value.startedAt) &&
    isFiniteNumber(value.completedAt) &&
    value.completedAt >= value.startedAt &&
    isPositiveInteger(value.payloadVersion) &&
    Object.hasOwn(value, "payload")
  );
}
