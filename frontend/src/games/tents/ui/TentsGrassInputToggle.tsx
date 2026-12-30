import type { ReactNode } from "react";
import { PlayRoundButton } from "@/components/PlayRoundButton";
import { PlayMarkDot } from "@/components/play-mark-dot";
import type { TentsInputMode } from "@/games/tents/puzzle/transitions";
import { TENTS_GRASS_INPUT_LABEL } from "@/games/tents/ui/input-labels";

type TentsGrassInputToggleProps = {
  inputMode: TentsInputMode;
  disabled?: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function TentsGrassInputToggle({
  inputMode,
  disabled = false,
  overlay,
  onToggle,
}: TentsGrassInputToggleProps) {
  return (
    <PlayRoundButton
      icon={PlayMarkDot}
      accessibleName={TENTS_GRASS_INPUT_LABEL}
      active={inputMode === "grass"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    />
  );
}
