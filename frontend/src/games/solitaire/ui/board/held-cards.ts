import type { CSSProperties } from "react";

import {
  findSolitaireRunStart,
  type SolitaireColumn,
} from "@/games/solitaire/puzzle/state";
import {
  getSolitaireCardLayout,
  getSolitaireCardRadius,
} from "@/games/solitaire/ui/board/card-layout";
import { solitaireTone } from "@/games/solitaire/ui/solitaire-tone";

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

export function getSolitaireHeldCardsShadowStyle(
  cardWidth: number,
): CSSProperties {
  return {
    width: cardWidth,
    borderRadius: getSolitaireCardRadius(cardWidth),
    boxShadow: `0 6px 10px ${solitaireTone.heldCardShadow}`,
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
