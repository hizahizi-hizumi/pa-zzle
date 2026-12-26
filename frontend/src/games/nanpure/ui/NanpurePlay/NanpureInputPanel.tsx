import { Eraser, Pencil, Undo2 } from "lucide-react";
import { PlayActionButton } from "@/components/PlayActionButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import { NANPURE_INPUT_LABELS } from "@/games/nanpure/ui/play/input-labels";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type NanpureInputPanelProps = {
  notesMode: boolean;
  interactionEnabled: boolean;
  selectedIsEditable: boolean;
  selectedHasAnswer: boolean;
  selectedHasNotes: boolean;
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
  selectedHasNotes,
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
    <footer className="shrink-0 px-3 pb-3 pt-2">
      <div className="mx-auto grid w-full max-w-xl gap-3">
        <div className="grid grid-cols-3">
          <PlayActionButton
            onGround
            icon={<Undo2 />}
            label={PLAY_OPERATION_LABELS.undo}
            onClick={onUndo}
            disabled={!interactionEnabled || !canUndo}
          />
          <PlayActionButton
            onGround
            icon={<Eraser />}
            label={NANPURE_INPUT_LABELS.erase}
            onClick={onErase}
            disabled={
              !interactionEnabled ||
              !selectedIsEditable ||
              (!selectedHasAnswer && !selectedHasNotes)
            }
          />
          <PlayActionButton
            onGround
            icon={<Pencil />}
            label={NANPURE_INPUT_LABELS.notes}
            active={notesMode}
            onClick={onToggleNotesMode}
            disabled={!interactionEnabled}
          />
        </div>
        <NanpureDigitPad
          notesMode={notesMode}
          canEnterDigit={canEnterDigit}
          completedDigits={completedDigits}
          onInputDigit={onInputDigit}
        />
      </div>
    </footer>
  );
}
