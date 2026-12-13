import type { ReactNode } from "react";

import { SOLITAIRE_CARD_ASPECT_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type SolitaireEmptySlotProps = {
  width: number;
  children?: ReactNode;
  /** 細い縁を描くか。遊び方で押す所の手がかりの破線を跡の縁に重ねるときは描かず、線を二重にしない。 */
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
