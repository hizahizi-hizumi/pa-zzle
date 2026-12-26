import { playPartStyles } from "@/components/play-part-styles";
import {
  getSolitaireCardSuit,
  type SolitaireCard,
} from "@/games/solitaire/puzzle/card";
import { formatSolitaireRank } from "@/games/solitaire/puzzle/card-text";
import {
  SOLITAIRE_BAND_MARK_ATTRIBUTE,
  SOLITAIRE_CORNER_MARK_ATTRIBUTE,
} from "@/games/solitaire/ui/board/board-attributes";
import { SOLITAIRE_CARD_ASPECT_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import {
  getSolitaireCardLayout,
  getSolitaireCardRadius,
  SOLITAIRE_CARD_LINE_SHADOW,
} from "@/games/solitaire/ui/board/card-layout";
import { SolitaireSuitMark } from "@/games/solitaire/ui/board/SolitaireSuitMark";
import { getSolitaireSuitColor } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

type SolitaireCardFaceProps = {
  card: SolitaireCard;
  width: number;
  /** 手前の札に覆われずに見える、上の帯の高さ。札の全部が見えるときは `null`。 */
  stripHeight?: number | null;
  held?: boolean;
};

export function SolitaireCardFace({
  card,
  width,
  stripHeight = null,
  held = false,
}: SolitaireCardFaceProps) {
  const suit = getSolitaireCardSuit(card);
  const rank = formatSolitaireRank(card);
  const layout = getSolitaireCardLayout(width, stripHeight);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block overflow-hidden font-sans font-semibold leading-none",
        held ? playPartStyles.selectedFace : "bg-play-touch",
      )}
      style={{
        width,
        height: width * SOLITAIRE_CARD_ASPECT_RATIO,
        borderRadius: getSolitaireCardRadius(width),
        boxShadow: SOLITAIRE_CARD_LINE_SHADOW,
        color: getSolitaireSuitColor(suit),
      }}
    >
      <span
        className="absolute inset-x-0 top-0 flex items-center justify-between whitespace-nowrap"
        style={{
          height: layout.bandHeight,
          paddingInline: layout.contentInset,
          fontSize: layout.rankSize,
        }}
      >
        <span
          className={cn(rank.length > 1 && "-ml-[0.05em] tracking-[-0.07em]")}
        >
          {rank}
        </span>
        {layout.bandMarkSize === null ? null : (
          <span className="flex" {...{ [SOLITAIRE_BAND_MARK_ATTRIBUTE]: "" }}>
            <SolitaireSuitMark suit={suit} size={layout.bandMarkSize} />
          </span>
        )}
      </span>
      <span
        {...{ [SOLITAIRE_CORNER_MARK_ATTRIBUTE]: "" }}
        className={cn("absolute flex", stripHeight !== null && "invisible")}
        style={{ right: layout.contentInset, bottom: layout.cornerMarkBottom }}
      >
        <SolitaireSuitMark suit={suit} size={layout.cornerMarkSize} />
      </span>
    </span>
  );
}
