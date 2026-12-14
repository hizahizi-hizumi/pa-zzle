import type { CSSProperties } from "react";

import {
  findSolitaireRunStart,
  type SolitaireColumn,
} from "@/games/solitaire/puzzle/state";
import { solitaireTone } from "@/games/solitaire/ui/solitaire-tone";

// 明暗の卓と札の面のどこでも、金か黒の少なくとも一方が3:1以上の差になるよう二色を使う。
export function getSolitaireSelectionFrameStyle(
  cardWidth: number,
): CSSProperties {
  return {
    outline: `2px solid ${solitaireTone.selection}`,
    outlineOffset: 1,
    boxShadow: `0 0 0 4px ${solitaireTone.black}`,
    borderRadius: cardWidth * 0.1,
  };
}

export function getSolitaireColumnSelectionFrame({
  column,
  offset,
  cardHeight,
}: {
  column: SolitaireColumn;
  offset: number;
  cardHeight: number;
}): { top: number; height: number } {
  const runStart = findSolitaireRunStart(column);
  return {
    top: runStart * offset,
    height: (column.length - 1 - runStart) * offset + cardHeight,
  };
}
