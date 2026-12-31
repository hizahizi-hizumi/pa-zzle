import type { SolitaireCard } from "@/games/solitaire/puzzle/card";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import {
  findSolitaireRunStart,
  getSolitaireFoundationTop,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import {
  getSolitaireColumnCardPosition,
  getSolitairePileTopPosition,
  type SolitaireBoardGeometry,
} from "@/games/solitaire/ui/board/board-geometry";

export type SolitaireCardMotionKey = `card-${SolitaireCard}` | "stock";

export function getSolitaireCardMotionKey(
  card: SolitaireCard,
): SolitaireCardMotionKey {
  return `card-${card}`;
}

/** `source` を選ぶと持ち上がる札。 */
export function listSolitaireHeldCardKeys(
  state: SolitaireState,
  source: SolitaireSource,
): SolitaireCardMotionKey[] {
  if (source.pile === "column") {
    const column = state.columns[source.columnIndex] ?? [];
    return column
      .slice(findSolitaireRunStart(column))
      .map(getSolitaireCardMotionKey);
  }
  const card =
    source.pile === "waste"
      ? state.waste.at(-1)
      : getSolitaireFoundationTop(state.foundations, source.suit);
  return card === undefined || card === null
    ? []
    : [getSolitaireCardMotionKey(card)];
}

export type SolitaireBump = {
  /** 選んだ並びのすぐ奥にあり、並びが離れると全体が見える札。 */
  uncoveredKey: SolitaireCardMotionKey | null;
  /** 選んだ並びから置き先への向き（長さ 1）。 */
  direction: { x: number; y: number };
};

export function getSolitaireBump(
  state: SolitaireState,
  geometry: SolitaireBoardGeometry,
  source: SolitaireSource,
  target: SolitairePile,
): SolitaireBump | null {
  const column =
    source.pile === "column" ? (state.columns[source.columnIndex] ?? []) : [];
  const runStart = findSolitaireRunStart(column);
  const from =
    source.pile === "column"
      ? getSolitaireColumnCardPosition(geometry, source.columnIndex, runStart)
      : getSolitairePileTopPosition(geometry, state, source);
  const to = getSolitairePileTopPosition(geometry, state, target);
  const x = to.left - from.left;
  const y = to.top - from.top;
  const distance = Math.hypot(x, y);
  if (distance === 0) {
    return null;
  }
  const uncoveredCard = column[runStart - 1];
  return {
    uncoveredKey:
      uncoveredCard === undefined
        ? null
        : getSolitaireCardMotionKey(uncoveredCard),
    direction: { x: x / distance, y: y / distance },
  };
}
