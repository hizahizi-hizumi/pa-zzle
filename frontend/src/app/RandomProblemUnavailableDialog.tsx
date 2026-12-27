import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { randomProblemUnavailable } from "@/features/random-play/random-problem-unavailable";
import { SettingsDialog } from "@/features/settings/SettingsDialog";

export function RandomProblemUnavailableDialog() {
  const notice = useSyncExternalStore(
    randomProblemUnavailable.subscribe,
    randomProblemUnavailable.getSnapshot,
    randomProblemUnavailable.getSnapshot,
  );
  // 閉じる動きの間に、文と操作を変えない。
  const [shownNotice, setShownNotice] = useState(notice);
  if (notice !== null && notice !== shownNotice) setShownNotice(notice);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsGameId, setSettingsGameId] = useState<string | undefined>();

  function playAny() {
    // 閉じる動きの間に押されても、二重に始めない。
    if (notice === null) return;
    randomProblemUnavailable.dismiss();
    notice.onPlayAny?.();
  }

  function changeTargets() {
    if (notice === null) return;
    randomProblemUnavailable.dismiss();
    if (notice.openTargetsScreen) {
      notice.openTargetsScreen();
      return;
    }
    // 盤面から離れないよう、プレイ中は重ねて開く。
    setSettingsGameId(notice.gameId);
    setSettingsOpen(true);
  }

  return (
    <>
      <Dialog
        open={notice !== null}
        onOpenChange={(open) => {
          if (!open) randomProblemUnavailable.dismiss();
        }}
      >
        <DialogContent size="compact" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>
              {shownNotice?.avoidsCurrentProblem
                ? "条件に合う別の問題がありません"
                : "条件に合う問題がありません"}
            </DialogTitle>
          </DialogHeader>
          {shownNotice?.onPlayAny && (
            <Button type="button" onClick={playAny}>
              今回だけ全問から遊ぶ
            </Button>
          )}
          <Button
            type="button"
            variant={shownNotice?.onPlayAny ? "outline" : "default"}
            onClick={changeTargets}
          >
            出題対象を変更
          </Button>
        </DialogContent>
      </Dialog>
      <SettingsDialog
        key={settingsGameId ?? "global"}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialGameId={settingsGameId}
      />
    </>
  );
}
