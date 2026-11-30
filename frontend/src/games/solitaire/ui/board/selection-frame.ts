import type { CSSProperties } from "react";

import {
  findSolitaireRunStart,
  type SolitaireColumn,
} from "@/games/solitaire/puzzle/state";
import { solitaireTone } from "@/games/solitaire/ui/solitaire-tone";

/**
 * 置き元に選んだ山の、動かせる札を囲む枠。札を持ち上げずに、札の外側へ縁を付ける。
 * 金の線の内と外を札の黒で挟む。金は卓の緑と明るさが近く、札の黒は札の面と暗い卓の上で沈むので、
 * 卓（明るい・暗い）と札の面のどの上でも、どちらかの色が 3:1 以上の差で見分けられるようにする。
 */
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

/** 列を置き元に選んだときに枠で囲む、手前から続く並びの、列の中での上端と高さ（px）。 */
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
