import {
  isPlayRecord,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";
import { isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  isPlayRecordSaveOutcome,
  type PlayRecordSaveOutcome,
} from "@/features/records/save-play-record";

export type RecordResultLocationState = {
  recordSaveOutcome: PlayRecordSaveOutcome;
  unsavedRecord?: PlayRecord;
};

export function createRecordResultLocationState(
  recordSaveOutcome: PlayRecordSaveOutcome,
  record?: PlayRecord,
): RecordResultLocationState {
  return recordSaveOutcome.status === "failed" && record
    ? { recordSaveOutcome, unsavedRecord: record }
    : { recordSaveOutcome };
}

export function readRecordSaveOutcome(
  state: unknown,
): PlayRecordSaveOutcome | undefined {
  return isRecordObject(state) &&
    isPlayRecordSaveOutcome(state.recordSaveOutcome)
    ? state.recordSaveOutcome
    : undefined;
}

export function readUnsavedRecord(
  state: unknown,
  gameId: string,
  recordId: string,
): PlayRecord | null {
  if (!isRecordObject(state)) return null;
  if (
    !isPlayRecordSaveOutcome(state.recordSaveOutcome) ||
    state.recordSaveOutcome.status !== "failed" ||
    !isPlayRecord(state.unsavedRecord)
  )
    return null;
  const record = state.unsavedRecord;
  return record.gameId === gameId && record.id === recordId ? record : null;
}
