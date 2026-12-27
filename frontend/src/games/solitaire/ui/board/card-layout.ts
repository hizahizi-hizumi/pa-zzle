import {
  SOLITAIRE_CARD_ASPECT_RATIO,
  SOLITAIRE_CARD_OFFSET_RATIO,
} from "@/games/solitaire/ui/board/board-geometry";

const contentInsetRatio = 5 / 47;
const rankSizeRatio = 22 / 47;
const rankSizeInStripRatio = 0.88;
const stripMarkSizeInRankRatio = 0.76;
const stripMarkMaximumSizeRatio = 14.5 / 47;
const cornerMarkSizeRatio = 30 / 47;
const cornerMarkBottomRatio = 6 / 47;

/** 札の縁をまたいで、内と外へ半分ずつ引く線。札は何枚も重なって並ぶので、`PUZZLE-DESIGN.md` の輪郭より細くする。 */
export const SOLITAIRE_CARD_LINE_SHADOW =
  "0 0 0 calc(var(--border-width-play-rule) / 2) var(--play-line-color), inset 0 0 0 calc(var(--border-width-play-rule) / 2) var(--play-line-color)";

export function getSolitaireCardRadius(cardWidth: number): number {
  return (cardWidth * 2) / 47;
}

function getRankSize(cardWidth: number, stripHeight: number): number {
  return Math.min(
    cardWidth * rankSizeRatio,
    stripHeight * rankSizeInStripRatio,
  );
}

type SolitaireCardLayout = {
  contentInset: number;
  bandHeight: number;
  rankSize: number;
  bandMarkSize: number | null;
  cornerMarkSize: number;
  cornerMarkBottom: number;
};

export function getSolitaireCardLayout(
  cardWidth: number,
  stripHeight: number | null,
): SolitaireCardLayout {
  const cardHeight = cardWidth * SOLITAIRE_CARD_ASPECT_RATIO;
  const bandHeight = stripHeight ?? cardHeight * SOLITAIRE_CARD_OFFSET_RATIO;
  const rankSize = getRankSize(cardWidth, bandHeight);
  return {
    contentInset: cardWidth * contentInsetRatio,
    bandHeight,
    rankSize,
    bandMarkSize:
      stripHeight === null
        ? null
        : Math.min(
            cardWidth * stripMarkMaximumSizeRatio,
            rankSize * stripMarkSizeInRankRatio,
          ),
    cornerMarkSize: cardWidth * cornerMarkSizeRatio,
    cornerMarkBottom: cardWidth * cornerMarkBottomRatio,
  };
}
