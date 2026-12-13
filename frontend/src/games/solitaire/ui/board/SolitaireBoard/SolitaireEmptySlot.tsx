import type { ReactNode } from "react";

import { SOLITAIRE_CARD_ASPECT_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type SolitaireEmptySlotProps = {
  width: number;
  children?: ReactNode;
  edge?: boolean;
};

export function SolitaireEmptySlot({
  width,
  children,
  edge = true,
}: SolitaireEmptySlotProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center",
        solitaireToneClassNames.emptySlot,
        edge && solitaireToneClassNames.emptySlotEdge,
      )}
      style={{
        width,
        height: width * SOLITAIRE_CARD_ASPECT_RATIO,
        borderRadius: width * 0.1,
      }}
    >
      {children}
    </span>
  );
}
