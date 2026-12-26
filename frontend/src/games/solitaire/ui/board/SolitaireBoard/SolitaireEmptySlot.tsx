import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { SOLITAIRE_EMPTY_SLOT_ATTRIBUTE } from "@/games/solitaire/ui/board/board-attributes";
import { SOLITAIRE_CARD_ASPECT_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import { getSolitaireCardRadius } from "@/games/solitaire/ui/board/card-layout";
import { cn } from "@/lib/utils";

type SolitaireEmptySlotProps = {
  width: number;
  children?: ReactNode;
  // 遊び方の手がかりの破線と跡のへこみの縁が二重にならないようにする。
  recessed?: boolean;
};

export function SolitaireEmptySlot({
  width,
  children,
  recessed = true,
}: SolitaireEmptySlotProps) {
  return (
    <span
      aria-hidden="true"
      {...{ [SOLITAIRE_EMPTY_SLOT_ATTRIBUTE]: "" }}
      className={cn(
        "relative flex items-center justify-center",
        recessed ? playPartStyles.slot : "bg-play-recess",
      )}
      style={{
        width,
        height: width * SOLITAIRE_CARD_ASPECT_RATIO,
        borderRadius: getSolitaireCardRadius(width),
      }}
    >
      {children}
    </span>
  );
}
