import {
  type ArrowKeyDirection,
  findArrowKeyDirection,
} from "@/games/arrow-key-direction";
import {
  findPegSolitaireHole,
  type PegSolitaireBoard,
} from "@/games/peg-solitaire/puzzle/board";

const offsets = {
  up: { row: -1, column: 0 },
  right: { row: 0, column: 1 },
  down: { row: 1, column: 0 },
  left: { row: 0, column: -1 },
} as const satisfies Record<ArrowKeyDirection, unknown>;

/** 矢印キーで移る先の穴。その先に穴が無ければ動かない。矢印キーでなければ null。 */
export function findHoleByArrowKey(
  board: PegSolitaireBoard,
  holeIndex: number,
  key: string,
): number | null {
  const direction = findArrowKeyDirection(key);
  const position = board.holes[holeIndex];
  if (direction === null || position === undefined) {
    return null;
  }
  const offset = offsets[direction];
  return (
    findPegSolitaireHole(board, {
      row: position.row + offset.row,
      column: position.column + offset.column,
    }) ?? holeIndex
  );
}
