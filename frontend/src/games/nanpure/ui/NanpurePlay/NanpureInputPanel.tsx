import { MemoButton } from "@/components/MemoButton";
import { UndoButton } from "@/components/UndoButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
import { NanpureEraseButton } from "@/games/nanpure/ui/play/NanpureEraseButton";
import { listNanpurePickedDigits } from "@/games/nanpure/ui/play/picked-digits";
import { cn } from "@/lib/utils";

type NanpureInputPanelProps = {
  notesMode: boolean;
  playing: boolean;
  /** 解き終えて、操作を消した姿で見せるか。 */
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
  playing,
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
      inert={!playing}
      className={cn("grid gap-play-groups sm:pt-4.5", cleared && "invisible")}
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
          // 解き終えてからは、境目が通るまで、押せたときの見た目のまま残す。
          disabled={playing && !canUndo}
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
