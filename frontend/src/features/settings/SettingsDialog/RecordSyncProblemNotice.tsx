import { useSyncExternalStore } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  getRecordSyncProblem,
  subscribeRecordSyncStatus,
} from "@/features/records/read-record-sync-status";

export function RecordSyncProblemNotice() {
  const problem = useSyncExternalStore(
    subscribeRecordSyncStatus,
    getRecordSyncProblem,
  );

  if (problem === null) {
    return null;
  }
  return (
    <Alert role="status" className="mt-3">
      <AlertDescription>
        {problem === "login-required" ? (
          <>
            <p className="text-pretty text-foreground">
              ログインが切れ、記録を送れません。
            </p>
            <Button
              type="button"
              className="mt-2"
              onClick={() => window.location.reload()}
            >
              ログインし直す
            </Button>
          </>
        ) : (
          <p className="text-pretty text-foreground">
            この端末の記録は別のログインのものなので、送れません。
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}
