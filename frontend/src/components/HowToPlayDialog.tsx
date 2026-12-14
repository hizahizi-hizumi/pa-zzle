import { X } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { HowToPlayTutorialButton } from "@/components/HowToPlayTutorialButton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type HowToPlayDialogControl = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

type HowToPlayDialogProps = {
  open: boolean;
  description: ReactNode;
  children: ReactNode;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

export function HowToPlayDialog({
  open,
  description,
  children,
  onClose,
  onOpenTutorial,
}: HowToPlayDialogProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  // 開いた直後に閉じるボタンへフォーカスを入れると、その枠が右上に大きく出るので、見出しへ置く。
  // 見出しは操作する所ではないので、開いた直後のフォーカス輪郭を出さない。
  function handleOpenAutoFocus(event: Event) {
    event.preventDefault();
    titleRef.current?.focus();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      onClose();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        presentation="scrollable"
        onOpenAutoFocus={handleOpenAutoFocus}
      >
        {/* 箱を作らずに、見出しと項目を層の格子に並べたまま、行頭の括弧の空きを詰める。 */}
        <div className="contents [text-spacing-trim:trim-start]">
          <DialogHeader className="text-left">
            <div className="flex items-center justify-between gap-4">
              <DialogTitle ref={titleRef} tabIndex={-1}>
                遊び方
              </DialogTitle>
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
            <DialogDescription>{description}</DialogDescription>
            {onOpenTutorial ? (
              <div className="pt-2">
                <HowToPlayTutorialButton onOpenTutorial={onOpenTutorial} />
              </div>
            ) : null}
          </DialogHeader>

          <ol className="space-y-5 text-supporting">{children}</ol>
        </div>
      </DialogContent>
    </Dialog>
  );
}
