import { useSyncExternalStore } from "react";

import {
  readRecordOwnerId,
  subscribeRecordSyncStatus,
} from "@/features/records/sync/record-sync-status";

export function useRecordOwnerId(): string | null {
  return useSyncExternalStore(subscribeRecordSyncStatus, readRecordOwnerId);
}
