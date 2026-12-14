import {
  getSolitaireCardSuit,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import { formatSolitaireRank } from "@/games/solitaire/puzzle/card-text";
import { SOLITAIRE_CARD_ASPECT_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";
import {
  getSolitaireSuitColor,
  solitaireTone,
} from "@/games/solitaire/ui/solitaire-tone";

type SolitaireCardFaceProps = {
  card: SolitaireCard;
  width: number;
};

// 手前の札が奥の札の下を覆っても数とマークを読めるよう、上の帯に置く。
export function SolitaireCardFace({ card, width }: SolitaireCardFaceProps) {
  const suit = getSolitaireCardSuit(card);
  return (
    <span
      aria-hidden="true"
      className="relative block overflow-hidden font-sans font-bold leading-none"
      style={{
        width,
        height: width * SOLITAIRE_CARD_ASPECT_RATIO,
        borderRadius: width * 0.1,
        backgroundColor: solitaireTone.cardFace,
        boxShadow: `inset 0 0 0 1px ${solitaireTone.cardEdge}`,
        color: getSolitaireSuitColor(suit),
      }}
    >
      <span
        className="absolute flex items-center whitespace-nowrap tracking-tight"
        style={{
          left: width * 0.08,
          top: width * 0.06,
          gap: width * 0.02,
          fontSize: width * 0.3,
        }}
      >
        {formatSolitaireRank(card)}
        <SolitaireSuitMark suit={suit} size={width * 0.22} />
      </span>
      <span
        className="absolute flex"
        style={{
          right: width * 0.1,
          bottom: width * 0.1,
        }}
      >
        <SolitaireSuitMark suit={suit} size={width * 0.42} />
      </span>
    </span>
  );
}
