import { X } from "lucide-react";
import type { ReactNode } from "react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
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
    <PlayRoundButton
      icon={X}
      accessibleName={PEARL_LOOP_CROSS_INPUT_LABEL}
      active={inputMode === "cross"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    />
  );
}
