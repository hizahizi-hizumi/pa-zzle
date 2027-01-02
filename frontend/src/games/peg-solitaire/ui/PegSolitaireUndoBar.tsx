import type { ReactNode } from "react";

import { PhrasedText } from "@/components/PhrasedText";
import { UndoButton } from "@/components/UndoButton";
import { PEG_SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/peg-solitaire/ui/stuck-notice";

type PegSolitaireUndoBarProps = {
  stuckNoticeShown: boolean;
  canUndo: boolean;
  /** ボタンに重ねる、チュートリアルの印。 */
  undoOverlay?: ReactNode;
  onUndo: () => void;
};

export function PegSolitaireUndoBar({
  stuckNoticeShown,
  canUndo,
  undoOverlay,
  onUndo,
}: PegSolitaireUndoBarProps) {
  return (
    // 行き詰まった後は続けて何手も戻すので、知らせを出しても「待った」を同じ所に置いたままにする。
    <div className="grid h-12 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
      <p
        role="status"
        className="text-right text-play-context text-play-given [overflow-wrap:anywhere] [word-break:keep-all]"
      >
        {stuckNoticeShown && (
          <PhrasedText text={PEG_SOLITAIRE_STUCK_NOTICE_LABEL} />
        )}
      </p>
      <div className="relative flex">
        <UndoButton
          nameShown={stuckNoticeShown}
          disabled={!canUndo}
          onUndo={onUndo}
        />
        {undoOverlay && (
          <span
            aria-hidden="true"
            data-undo-cue=""
            className="pointer-events-none absolute inset-0 rounded-full"
          >
            {undoOverlay}
          </span>
        )}
      </div>
    </div>
  );
}
