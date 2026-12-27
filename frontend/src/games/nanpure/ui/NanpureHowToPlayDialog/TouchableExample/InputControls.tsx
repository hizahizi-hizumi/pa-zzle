import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { MemoButton } from "@/components/MemoButton";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import type { NanpureExampleInputAvailability } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import type { NanpureExamplePress } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";
import type { NanpureExampleControl } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { nanpurePressHintPlacement } from "@/games/nanpure/ui/NanpureHowToPlayDialog/press-hint-placement";
import { NanpureDigitPad } from "@/games/nanpure/ui/play/NanpureDigitPad";
import { NanpureEraseButton } from "@/games/nanpure/ui/play/NanpureEraseButton";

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
const toolPlacementClassName = "mx-auto flex";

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
          <NanpureEraseButton
            disabled={!availability.canErase}
            overlay={
              hint?.kind === "erase" ? (
                <HowToPlayPressHint
                  {...nanpurePressHintPlacement}
                  outline="round"
                />
              ) : null
            }
            onErase={onErase}
          />
        </div>
      ) : null}
      {controls.includes("notes") ? (
        <div className={toolPlacementClassName}>
          <MemoButton
            active={notesMode}
            overlay={
              hint?.kind === "notes" ? (
                <HowToPlayPressHint
                  {...nanpurePressHintPlacement}
                  outline="round"
                />
              ) : null
            }
            onToggle={onToggleNotesMode}
          />
        </div>
      ) : null}
    </div>
  );
}
