import { PlayToolButton } from "@/components/PlayToolButton";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import { PIPE_PUZZLE_INPUT_MODE_LABELS } from "@/games/pipe-puzzle/ui/input-labels";

type PipePuzzleInputModeToggleProps = {
  inputMode: PipePuzzleInputMode;
  disabled: boolean;
  onChange: (inputMode: PipePuzzleInputMode) => void;
};

const inputModes = Object.keys(
  PIPE_PUZZLE_INPUT_MODE_LABELS,
) as PipePuzzleInputMode[];

export function PipePuzzleInputModeToggle({
  inputMode,
  disabled,
  onChange,
}: PipePuzzleInputModeToggleProps) {
  return (
    <div className="grid w-full grid-cols-2">
      {inputModes.map((mode) => (
        <PlayToolButton
          key={mode}
          active={mode === inputMode}
          disabled={disabled}
          onClick={() => onChange(mode)}
        >
          {PIPE_PUZZLE_INPUT_MODE_LABELS[mode]}
        </PlayToolButton>
      ))}
    </div>
  );
}
