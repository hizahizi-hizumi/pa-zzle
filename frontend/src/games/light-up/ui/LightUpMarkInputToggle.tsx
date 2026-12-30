import { X } from "lucide-react";
import type { ReactNode } from "react";

import { PlayRoundButton } from "@/components/PlayRoundButton";
import type { LightUpInputMode } from "@/games/light-up/puzzle/transitions";
import { LIGHT_UP_MARK_INPUT_LABEL } from "@/games/light-up/ui/input-labels";

type LightUpMarkInputToggleProps = {
  inputMode: LightUpInputMode;
  disabled?: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function LightUpMarkInputToggle({
  inputMode,
  disabled = false,
  overlay,
  onToggle,
}: LightUpMarkInputToggleProps) {
  return (
    <PlayRoundButton
      icon={X}
      accessibleName={LIGHT_UP_MARK_INPUT_LABEL}
      active={inputMode === "mark"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    />
  );
}
