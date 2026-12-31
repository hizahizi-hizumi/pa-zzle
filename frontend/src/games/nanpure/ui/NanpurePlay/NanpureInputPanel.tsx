import { MemoButton } from "@/components/MemoButton";
import { UndoButton } from "@/components/UndoButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import {
  clearedAwayClassName,
  clearedAwayProps,
} from "@/games/nanpure/ui/board/clear-animation";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
import { NanpureEraseButton } from "@/games/nanpure/ui/play/NanpureEraseButton";
import { listNanpurePickedDigits } from "@/games/nanpure/ui/play/picked-digits";
import { cn } from "@/lib/utils";

type NanpureInputPanelProps = {
  notesMode: boolean;
  cleared: boolean;
  selectedIsEditable: boolean;
  /** 選んだマスに遊ぶ人が入れた数字。 */
  selectedAnswer: NanpureDigit | null;
  selectedNotes: readonly NanpureDigit[];
  completedDigits: readonly NanpureDigit[];
  canUndo: boolean;
  onUndo: () => void;
  onErase: () => void;
  onToggleNotesMode: () => void;
  onInputDigit: (digit: NanpureDigit) => void;
};

export function NanpureInputPanel({
  notesMode,
  cleared,
  selectedIsEditable,
  selectedAnswer,
  selectedNotes,
  completedDigits,
  canUndo,
  onUndo,
  onErase,
  onToggleNotesMode,
  onInputDigit,
}: NanpureInputPanelProps) {
  const selectedHasAnswer = selectedAnswer !== null;
  const canEnterDigit =
    selectedIsEditable && (!notesMode || !selectedHasAnswer);

  return (
    <footer
      {...clearedAwayProps}
      inert={cleared}
      className={cn("grid gap-play-groups sm:pt-4.5", clearedAwayClassName)}
    >
      <NanpureDigitPad
        notesMode={notesMode}
        canEnterDigit={canEnterDigit}
        completedDigits={completedDigits}
        pickedDigits={listNanpurePickedDigits({
          notesMode,
          answer: selectedAnswer,
          notes: selectedNotes,
        })}
        onInputDigit={onInputDigit}
      />
      <div className="flex items-center justify-between">
        <UndoButton
          // 解き終えてからは、消え切るまで、押せたときの見た目のまま薄くする。
          disabled={!cleared && !canUndo}
          onUndo={onUndo}
        />
        <NanpureEraseButton
          disabled={
            !selectedIsEditable ||
            (!selectedHasAnswer && selectedNotes.length === 0)
          }
          onErase={onErase}
        />
        <MemoButton active={notesMode} onToggle={onToggleNotesMode} />
      </div>
    </footer>
  );
}
