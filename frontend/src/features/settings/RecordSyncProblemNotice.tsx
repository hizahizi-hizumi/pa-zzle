import { useSyncExternalStore } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  getRecordSyncProblem,
  subscribeRecordSyncStatus,
} from "@/features/records/read-record-sync-status";

// Cloudflare Access がこのアプリのドメインで受け付ける、ログアウトの入口。
function createSwitchLoginUrl(): string {
  const returnTo = new URL("/", window.location.origin).href;
  return `/cdn-cgi/access/logout?returnTo=${encodeURIComponent(returnTo)}`;
}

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
          <>
            <p className="text-pretty text-foreground">
              この端末の記録は別のログインのものなので、送れません。
            </p>
            <Button asChild className="mt-2">
              <a href={createSwitchLoginUrl()}>ログインを替える</a>
            </Button>
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
