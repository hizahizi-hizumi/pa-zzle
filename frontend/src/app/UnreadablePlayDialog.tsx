import { useSyncExternalStore } from "react";
import { unreadablePlayNotice } from "@/app/game-integration/unreadable-play-notice";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function UnreadablePlayDialog() {
  const shown = useSyncExternalStore(
    unreadablePlayNotice.subscribe,
    unreadablePlayNotice.isShown,
  );

  return (
    <Dialog
      open={shown}
      onOpenChange={(open) => {
        if (!open) unreadablePlayNotice.dismiss();
      }}
    >
      <DialogContent size="compact" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>途中の盤面を引き継げませんでした</DialogTitle>
          <DialogDescription>クリアした記録は残っています。</DialogDescription>
        </DialogHeader>
        <Button type="button" onClick={unreadablePlayNotice.dismiss}>
          最初から遊ぶ
        </Button>
      </DialogContent>
    </Dialog>
  );
}
