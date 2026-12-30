import type { ReactNode } from "react";
import { PlayRoundButton } from "@/components/PlayRoundButton";
import { PlayMarkDot } from "@/components/play-mark-dot";
import type { NurikabeInputMode } from "@/games/nurikabe/puzzle/transitions";
import { NURIKABE_ISLAND_INPUT_LABEL } from "@/games/nurikabe/ui/input-labels";

type NurikabeIslandInputToggleProps = {
  inputMode: NurikabeInputMode;
  disabled?: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function NurikabeIslandInputToggle({
  inputMode,
  disabled = false,
  overlay,
  onToggle,
}: NurikabeIslandInputToggleProps) {
  return (
    <PlayRoundButton
      icon={PlayMarkDot}
      accessibleName={NURIKABE_ISLAND_INPUT_LABEL}
      active={inputMode === "island"}
      disabled={disabled}
      overlay={overlay}
      onClick={onToggle}
    />
  );
}
