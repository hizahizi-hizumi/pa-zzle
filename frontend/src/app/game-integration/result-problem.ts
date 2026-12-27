import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { findRecordProblemPlayDestination } from "@/app/game-integration/game-catalog";
import { readUnsavedRecord } from "@/app/navigation/record-result-location-state";
import { readPlayRecords } from "@/features/records/read-play-history";

export function findResultProblemId(
  gameId: string,
  recordId: string,
  locationState: unknown,
): ProblemId | null {
  const record =
    readPlayRecords().find(({ id }) => id === recordId) ??
    readUnsavedRecord(locationState, gameId, recordId);
  return record
    ? (findRecordProblemPlayDestination(record)?.problemId ?? null)
    : null;
}
