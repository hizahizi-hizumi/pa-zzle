import {
  createInitialReadingPosition,
  findNook,
  isFilledPosition,
  type PackingPuzzleReadingBoard,
  type PackingPuzzleReadingPosition,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";

/** 数える局面の打ち切り。計算を止めるための値で、人の能力を表さない。 */
const POSITION_LIMIT = 20_000;

/**
 * 先を読まずに、くぼみから順にでたらめに置いて戻す人が、正しくない置き方を置く数の期待値。
 * 正しくない置き方が正しい置き方より先に試されるのは半分なので、答えの道筋の上の、正しくない置き方それぞれの下の
 * 置き方の数を足して半分にする。広さの合わない空きが残る置き方は、見て分かるので置かない。
 * 調べた局面が `positionLimit` を超えたら `null`。
 */
export function estimatePackingPuzzleMistakes(
  board: PackingPuzzleReadingBoard,
  positionLimit = POSITION_LIMIT,
): number | null {
  const placeCountsToDeadEnd = new Map<string, number>();
  let positionCount = 0;

  /** 行き詰まるまで全部試すときに置く数。打ち切った後は、結果を使わないので 0 を返す。 */
  function countPlacesToDeadEnd(
    position: PackingPuzzleReadingPosition,
  ): number {
    const key = `${position.low},${position.high},${position.remaining}`;
    const known = placeCountsToDeadEnd.get(key);
    if (known !== undefined) {
      return known;
    }
    positionCount += 1;
    if (positionCount > positionLimit) {
      return 0;
    }
    let placeCount = 0;
    for (const placement of findNook(board, position).placements) {
      placeCount +=
        1 + countPlacesToDeadEnd(placeOnPosition(board, position, placement));
    }
    placeCountsToDeadEnd.set(key, placeCount);
    return placeCount;
  }

  let position = createInitialReadingPosition(board);
  let placeCount = 0;
  while (!isFilledPosition(position)) {
    const { cell, placements } = findNook(board, position);
    const answer = placements.find(
      (placement) =>
        board.answerPlacements[board.placementPieces[placement]!] === placement,
    );
    if (answer === undefined) {
      throw new Error(`No answer placement covers cell ${cell}`);
    }
    for (const placement of placements) {
      if (placement === answer) {
        continue;
      }
      placeCount +=
        1 + countPlacesToDeadEnd(placeOnPosition(board, position, placement));
      if (positionCount > positionLimit) {
        return null;
      }
    }
    position = placeOnPosition(board, position, answer);
  }
  return placeCount / 2;
}
