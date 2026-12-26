import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { PlayToolButton } from "@/components/PlayToolButton";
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
  pickedDigits: readonly NanpureDigit[];
  hint: NanpureExamplePress | null;
  onInputDigit: (digit: NanpureDigit) => void;
  onErase: () => void;
  onToggleNotesMode: () => void;
};

/** 単独の消す・メモのボタンは片側に浮いて見えないように中央に置く。 */
const toolPlacementClassName = "mx-auto w-[calc(2*var(--nanpure-figure-cell))]";

export function InputControls({
  controls,
  availability,
  notesMode,
  pickedDigits,
  hint,
  onInputDigit,
  onErase,
  onToggleNotesMode,
}: InputControlsProps) {
  return (
    <div className="grid w-[calc(9*var(--nanpure-figure-cell))] gap-4">
      {controls.includes("digits") ? (
        <NanpureDigitPad
          notesMode={notesMode}
          canEnterDigit={availability.canEnterDigit}
          completedDigits={availability.completedDigits}
          pickedDigits={pickedDigits}
          size="compact"
          renderDigitOverlay={(digit) =>
            hint?.kind === "digit" && hint.digit === digit ? (
              <HowToPlayPressHint {...nanpurePressHintPlacement} />
            ) : null
          }
          onInputDigit={onInputDigit}
        />
      ) : null}
      {controls.includes("erase") ? (
        <div className={toolPlacementClassName}>
          <PlayToolButton
            disabled={!availability.canErase}
            overlay={
              hint?.kind === "erase" ? (
                <HowToPlayPressHint {...nanpurePressHintPlacement} />
              ) : null
            }
            onClick={onErase}
          >
            {NANPURE_INPUT_LABELS.erase}
          </PlayToolButton>
        </div>
      ) : null}
      {controls.includes("notes") ? (
        <div className={toolPlacementClassName}>
          <PlayToolButton
            active={notesMode}
            overlay={
              hint?.kind === "notes" ? (
                <HowToPlayPressHint {...nanpurePressHintPlacement} />
              ) : null
            }
            onClick={onToggleNotesMode}
          >
            {NANPURE_INPUT_LABELS.notes}
          </PlayToolButton>
        </div>
      ) : null}
    </div>
  );
}
