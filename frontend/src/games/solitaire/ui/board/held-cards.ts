import type { CSSProperties } from "react";

import {
  PLAY_LIFTED_SHADOW,
  playLiftedOutlineClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import {
  findSolitaireRunStart,
  type SolitaireColumn,
} from "@/games/solitaire/puzzle/state";
import {
  getSolitaireCardLayout,
  getSolitaireCardRadius,
} from "@/games/solitaire/ui/board/card-layout";
import { cn } from "@/lib/utils";

export const SOLITAIRE_CARD_LIFT_RATIO = 5 / 47;
const rankCapHeightRatio = 0.73;
const uncoveredRankMarginRatio = 2 / 47;

/** 列の札は、すぐ奥の札の数と印を覆わない所まで持ち上げる。 */
export function getSolitaireHeldCardLift(
  cardWidth: number,
  columnOffset: number | null,
): number {
  const lift = cardWidth * SOLITAIRE_CARD_LIFT_RATIO;
  if (columnOffset === null) {
    return lift;
  }
  const { rankSize } = getSolitaireCardLayout(cardWidth, columnOffset);
  const roomBelowRank = (columnOffset - rankSize * rankCapHeightRatio) / 2;
  return Math.max(
    0,
    Math.min(lift, roomBelowRank - cardWidth * uncoveredRankMarginRatio),
  );
}

/** 札はもともと同じ色の輪郭を持つので、選んだ並びの範囲が分かるよう、囲む線を太くする。 */
export const solitaireHeldCardsUnderlayClassName = cn(
  playPartStyles.touch,
  playLiftedOutlineClassNames.onLightFace,
  "[&:not(svg_*)]:outline-(length:--border-width-play-barrier)",
);

export function getSolitaireHeldCardsUnderlayStyle(
  cardWidth: number,
): CSSProperties {
  return {
    width: cardWidth,
    borderRadius: getSolitaireCardRadius(cardWidth),
    filter: PLAY_LIFTED_SHADOW,
  };
}

export function getSolitaireHeldRunBox({
  column,
  offset,
  cardHeight,
}: {
  column: SolitaireColumn;
  offset: number;
  cardHeight: number;
}): { runStart: number; top: number; height: number } {
  const runStart = findSolitaireRunStart(column);
  return {
    runStart,
    top: runStart * offset,
    height: (column.length - 1 - runStart) * offset + cardHeight,
  };
}
