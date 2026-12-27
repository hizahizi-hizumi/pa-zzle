import type { ReactNode } from "react";

import { PlayToolButton } from "@/components/PlayToolButton";
import type { PearlLoopInputMode } from "@/games/pearl-loop/puzzle/transitions";
import { PEARL_LOOP_CROSS_INPUT_LABEL } from "@/games/pearl-loop/ui/input-labels";

type PearlLoopCrossInputToggleProps = {
  inputMode: PearlLoopInputMode;
  disabled?: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function PearlLoopCrossInputToggle({
  inputMode,
  disabled = false,
  overlay,
  onToggle,
}: PearlLoopCrossInputToggleProps) {
  return (
    <PlayToolButton
      active={inputMode === "cross"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    >
      {PEARL_LOOP_CROSS_INPUT_LABEL}
    </PlayToolButton>
  );
}
