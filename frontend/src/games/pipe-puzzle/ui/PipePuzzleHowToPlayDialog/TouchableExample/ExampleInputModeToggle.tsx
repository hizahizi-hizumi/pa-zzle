import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import { PipePuzzleInputModeToggle } from "@/games/pipe-puzzle/ui/PipePuzzleInputModeToggle";
import { pipePuzzleGroundDesign } from "@/games/pipe-puzzle/ui/pipe-puzzle-ground-design";

type ExampleInputModeToggleProps = {
  inputMode: PipePuzzleInputMode;
  hintedMode: PipePuzzleInputMode | null;
  onChange: (inputMode: PipePuzzleInputMode) => void;
};

export function ExampleInputModeToggle({
  inputMode,
  hintedMode,
  onChange,
}: ExampleInputModeToggleProps) {
  return (
    <div
      {...getPlaySceneAttributes(pipePuzzleGroundDesign)}
      className="w-[min(100cqw,20rem)]"
    >
      <PipePuzzleInputModeToggle
        inputMode={inputMode}
        disabled={false}
        onChange={onChange}
        renderOverlay={(mode) =>
          mode === hintedMode ? (
            <HowToPlayPressHint
              frame="outside"
              outline="slightly-rounded"
              pointer="inside-corner"
            />
          ) : null
        }
      />
    </div>
  );
}
