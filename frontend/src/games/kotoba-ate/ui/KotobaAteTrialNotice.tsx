import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type KotobaAteTrialNoticeProps = {
  open: boolean;
  title: string;
  onClose: () => void;
};

/** 試作では開けない説明の代わりに出す知らせ。 */
export function KotobaAteTrialNotice({
  open,
  title,
  onClose,
}: KotobaAteTrialNoticeProps) {
  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      onClose();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false}>
        <DialogHeader className="text-left">
          <div className="flex items-center justify-between gap-4">
            <DialogTitle>{title}</DialogTitle>
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="閉じる"
              >
                <X />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription>試作では準備中</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
