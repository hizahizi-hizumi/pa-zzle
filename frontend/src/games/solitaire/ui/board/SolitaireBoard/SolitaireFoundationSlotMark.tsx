import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";
import { getSolitaireCardLayout } from "@/games/solitaire/ui/board/card-layout";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";
import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type SolitaireFoundationSlotMarkProps = {
  suit: SolitaireSuit;
  cardWidth: number;
};

export function SolitaireFoundationSlotMark({
  suit,
  cardWidth,
}: SolitaireFoundationSlotMarkProps) {
  const { contentInset, cornerMarkSize, cornerMarkBottom } =
    getSolitaireCardLayout(cardWidth, null);
  return (
    <span
      className={cn("absolute flex", solitaireToneClassNames.slotSuitMark)}
      style={{ right: contentInset, bottom: cornerMarkBottom }}
    >
      <SolitaireSuitMark suit={suit} size={cornerMarkSize} />
    </span>
  );
}
