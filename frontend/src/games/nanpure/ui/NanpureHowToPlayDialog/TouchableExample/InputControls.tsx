import { Eraser, Pencil } from "lucide-react";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { PlayActionButton } from "@/components/PlayActionButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import type { NanpureExampleInputAvailability } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import type { NanpureExamplePress } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";
import type { NanpureExampleControl } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { nanpurePressHintPlacement } from "@/games/nanpure/ui/NanpureHowToPlayDialog/press-hint-placement";
import { NANPURE_INPUT_LABELS } from "@/games/nanpure/ui/play/input-labels";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";

type InputControlsProps = {
  controls: readonly NanpureExampleControl[];
  availability: NanpureExampleInputAvailability;
  notesMode: boolean;
  hint: NanpureExamplePress | null;
  onInputDigit: (digit: NanpureDigit) => void;
  onErase: () => void;
  onToggleNotesMode: () => void;
};

/** 単独の消す・メモのボタンは片側に浮いて見えないように中央に置く。 */
export function InputControls({
  controls,
  availability,
  notesMode,
  hint,
  onInputDigit,
  onErase,
  onToggleNotesMode,
}: InputControlsProps) {
  const showsErase = controls.includes("erase");
  const showsNotes = controls.includes("notes");
  return (
    <div className="grid w-[calc(9*var(--nanpure-figure-cell)+4px)] gap-2">
      {showsErase || showsNotes ? (
        <div className="grid grid-cols-3">
          {showsErase ? (
            <span className="col-start-2 grid">
              <PlayActionButton
                icon={<Eraser />}
                label={NANPURE_INPUT_LABELS.erase}
                disabled={!availability.canErase}
                overlay={
                  hint?.kind === "erase" ? (
                    <HowToPlayPressHint {...nanpurePressHintPlacement} />
                  ) : null
                }
                onClick={onErase}
              />
            </span>
          ) : null}
          {showsNotes ? (
            <span className="col-start-2 grid">
              <PlayActionButton
                icon={<Pencil />}
                label={NANPURE_INPUT_LABELS.notes}
                active={notesMode}
                overlay={
                  hint?.kind === "notes" ? (
                    <HowToPlayPressHint {...nanpurePressHintPlacement} />
                  ) : null
                }
                onClick={onToggleNotesMode}
              />
            </span>
          ) : null}
        </div>
      ) : null}
      {controls.includes("digits") ? (
        <NanpureDigitPad
          notesMode={notesMode}
          canEnterDigit={availability.canEnterDigit}
          completedDigits={availability.completedDigits}
          size="compact"
          renderDigitOverlay={(digit) =>
            hint?.kind === "digit" && hint.digit === digit ? (
              <HowToPlayPressHint {...nanpurePressHintPlacement} />
            ) : null
          }
          onInputDigit={onInputDigit}
        />
      ) : null}
    </div>
  );
}
