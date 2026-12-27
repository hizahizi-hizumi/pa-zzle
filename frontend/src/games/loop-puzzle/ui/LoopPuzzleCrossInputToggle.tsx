import type { ReactNode } from "react";

import { PlayToolButton } from "@/components/PlayToolButton";
import type { LoopPuzzleInputMode } from "@/games/loop-puzzle/puzzle/transitions";
import { LOOP_PUZZLE_CROSS_INPUT_LABEL } from "@/games/loop-puzzle/ui/input-labels";

type LoopPuzzleCrossInputToggleProps = {
  inputMode: LoopPuzzleInputMode;
  disabled?: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function LoopPuzzleCrossInputToggle({
  inputMode,
  disabled = false,
  overlay,
  onToggle,
}: LoopPuzzleCrossInputToggleProps) {
  return (
    <PlayToolButton
      active={inputMode === "cross"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    >
      {LOOP_PUZZLE_CROSS_INPUT_LABEL}
    </PlayToolButton>
  );
}
