import { RotateCw } from "lucide-react";
import type { ReactNode } from "react";

import { PlayInputToggle } from "@/components/PlayInputToggle";
import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import { PIPE_PUZZLE_INPUT_MODE_LABELS } from "@/games/pipe-puzzle/ui/input-labels";
import { LockIcon } from "@/games/pipe-puzzle/ui/PipePuzzleInputModeToggle/LockIcon";

type PipePuzzleInputModeToggleProps = {
  inputMode: PipePuzzleInputMode;
  disabled: boolean;
  onChange: (inputMode: PipePuzzleInputMode) => void;
  renderOverlay?: (inputMode: PipePuzzleInputMode) => ReactNode;
};

const options: readonly { value: PipePuzzleInputMode; content: ReactNode }[] = [
  {
    value: "turn",
    content: (
      <>
        <RotateCw aria-hidden="true" className="size-5" />
        {PIPE_PUZZLE_INPUT_MODE_LABELS.turn}
      </>
    ),
  },
  {
    value: "lock",
    content: (
      <>
        <LockIcon />
        {PIPE_PUZZLE_INPUT_MODE_LABELS.lock}
      </>
    ),
  },
];

export function PipePuzzleInputModeToggle({
  inputMode,
  disabled,
  onChange,
  renderOverlay,
}: PipePuzzleInputModeToggleProps) {
  return (
    <PlayInputToggle
      accessibleName="押したときにすること"
      options={options}
      selected={inputMode}
      disabled={disabled}
      onSelect={onChange}
      renderOverlay={renderOverlay}
    />
  );
}
