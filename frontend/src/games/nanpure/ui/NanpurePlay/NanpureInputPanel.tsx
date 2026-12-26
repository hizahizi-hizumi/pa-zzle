import { PlayToolButton } from "@/components/PlayToolButton";
import { UndoButton } from "@/components/UndoButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import { NANPURE_INPUT_LABELS } from "@/games/nanpure/ui/play/input-labels";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";

type NanpureInputPanelProps = {
  notesMode: boolean;
  interactionEnabled: boolean;
  selectedIsEditable: boolean;
  selectedHasAnswer: boolean;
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
  selectedHasAnswer,
  selectedNotes,
  completedDigits,
  canUndo,
  onUndo,
  onErase,
  onToggleNotesMode,
  onInputDigit,
}: NanpureInputPanelProps) {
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
        notedDigits={notesMode ? selectedNotes : undefined}
        onInputDigit={onInputDigit}
      />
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
    </footer>
  );
}
