import { MemoButton } from "@/components/MemoButton";
import { UndoButton } from "@/components/UndoButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
import { NanpureEraseButton } from "@/games/nanpure/ui/play/NanpureEraseButton";
import { listNanpurePickedDigits } from "@/games/nanpure/ui/play/picked-digits";

type NanpureInputPanelProps = {
  notesMode: boolean;
  interactionEnabled: boolean;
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
  interactionEnabled,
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
    interactionEnabled &&
    selectedIsEditable &&
    (!notesMode || !selectedHasAnswer);

  return (
    <footer className="grid gap-play-groups sm:pt-4.5">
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
          disabled={!interactionEnabled || !canUndo}
          onUndo={onUndo}
        />
        <NanpureEraseButton
          disabled={
            !interactionEnabled ||
            !selectedIsEditable ||
            (!selectedHasAnswer && selectedNotes.length === 0)
          }
          onErase={onErase}
        />
        <MemoButton
          active={notesMode}
          disabled={!interactionEnabled}
          onToggle={onToggleNotesMode}
        />
      </div>
    </footer>
  );
}
