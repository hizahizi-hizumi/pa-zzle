import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { useSyncExternalStore } from "react";
import { usePlayRecords } from "@/features/records/hooks/use-play-records";
import { getPlayHistoryImportCount } from "@/features/records/sync/play-history-import";
import {
  isAwaitingPlayHistoryReply,
  subscribeRecordSyncStatus,
} from "@/features/records/sync/record-sync-status";

export type ArrivingPlayRecords = {
  records: readonly PlayRecord[];
  /** 端末に無い記録がまもなく届くかもしれない間だけ真。真の間は、記録が無いと言い切れない。 */
  isArriving: boolean;
};

export function useArrivingPlayRecords(): ArrivingPlayRecords {
  const { records, importCount } = usePlayRecords();
  const isAwaitingReply = useSyncExternalStore(
    subscribeRecordSyncStatus,
    isAwaitingPlayHistoryReply,
  );
  // 取り込んだ記録は、返事を待ち終えた後に遅れて `records` へ入る。
  const isPublishing = importCount !== getPlayHistoryImportCount();
  return { records, isArriving: isAwaitingReply || isPublishing };
}
