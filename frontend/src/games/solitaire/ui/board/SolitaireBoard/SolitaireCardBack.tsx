import { SOLITAIRE_CARD_ASPECT_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import {
  getSolitaireCardRadius,
  SOLITAIRE_CARD_LINE_SHADOW,
} from "@/games/solitaire/ui/board/card-layout";
import { solitaireTone } from "@/games/solitaire/ui/solitaire-tone";

type SolitaireCardBackProps = {
  width: number;
};

export function SolitaireCardBack({ width }: SolitaireCardBackProps) {
  return (
    <span
      aria-hidden="true"
      className="block bg-play-touch"
      style={{
        width,
        height: width * SOLITAIRE_CARD_ASPECT_RATIO,
        padding: (width * 4) / 47,
        borderRadius: getSolitaireCardRadius(width),
        boxShadow: SOLITAIRE_CARD_LINE_SHADOW,
      }}
    >
      <span
        className="block size-full rounded-[1px]"
        style={{ backgroundColor: solitaireTone.cardBack }}
      />
    </span>
  );
}
