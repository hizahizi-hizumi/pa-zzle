import { X } from "lucide-react";
import type { ReactNode } from "react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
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
    <PlayRoundButton
      icon={X}
      accessibleName={LOOP_PUZZLE_CROSS_INPUT_LABEL}
      active={inputMode === "cross"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    />
  );
}
