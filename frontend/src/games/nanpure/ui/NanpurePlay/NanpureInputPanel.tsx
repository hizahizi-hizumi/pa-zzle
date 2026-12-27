import { EraseTrial, M, MemoTrial, UndoTrial } from "@/components/MemoTrial";
import { PlayToolButton } from "@/components/PlayToolButton";
import { UndoButton } from "@/components/UndoButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import { NANPURE_INPUT_LABELS } from "@/games/nanpure/ui/play/input-labels";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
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
      {M === "now" ? (
      <div className="flex h-12 items-center gap-play-groups">
        <div className="mr-auto flex">
          <UndoButton
            disabled={!interactionEnabled || !canUndo}
            onUndo={onUndo}
          />
        </div>
        <div className="w-1/3">
          <PlayToolButton
            onClick={onErase}
            disabled={
              !interactionEnabled ||
              !selectedIsEditable ||
              (!selectedHasAnswer && selectedNotes.length === 0)
            }
          >
            {NANPURE_INPUT_LABELS.erase}
          </PlayToolButton>
        </div>
        <div className="w-1/3">
          <PlayToolButton
            active={notesMode}
            onClick={onToggleNotesMode}
            disabled={!interactionEnabled}
          >
            {NANPURE_INPUT_LABELS.notes}
          </PlayToolButton>
        </div>
      </div>
      ) : (
        <div className="flex min-h-12 items-center justify-between">
          <UndoTrial disabled={!interactionEnabled || !canUndo} onUndo={onUndo} />
          <EraseTrial
            disabled={!interactionEnabled || !selectedIsEditable || (!selectedHasAnswer && selectedNotes.length === 0)}
            onErase={onErase}
          />
          <MemoTrial on={notesMode} disabled={!interactionEnabled} onToggle={onToggleNotesMode} />
        </div>
      )}
    </footer>
  );
}
