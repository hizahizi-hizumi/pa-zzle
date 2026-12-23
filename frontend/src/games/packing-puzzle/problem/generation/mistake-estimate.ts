import {
  createInitialReadingPosition,
  findNarrowestCell,
  isFilledPosition,
  leavesUnfillableGap,
  listCandidatesOnCell,
  type PackingPuzzleReadingBoard,
  type PackingPuzzleReadingPosition,
  placeOnPosition,
} from "@/games/packing-puzzle/problem/generation/reading-board";

/** 数える局面の打ち切り。計算を止めるための値で、人の能力を表さない。 */
const POSITION_LIMIT = 20_000;

/** 行き詰まるまで全部試すときに置く数と、数えた局面の数。 */
type DeadEndSize = { placeCount: number; positionCount: number };

/**
 * 先を読まずに、入る置き方が最も少ない所からでたらめな順に置く人が、正しくない置き方を置く数の期待値。
 * 正しくない置き方が正しい置き方より先に試されるのは半分なので、答えの道筋の上の、正しくない置き方それぞれの下の
 * 置き方の数を足して半分にする。広さの合わない空きが残る置き方は、見て分かるので置かない。
 * 局面が {@link POSITION_LIMIT} を超えたら `null`。
 */
export function estimatePackingPuzzleMistakes(
  board: PackingPuzzleReadingBoard,
): number | null {
  const sizes = new Map<string, DeadEndSize>();

  function measureDeadEnd(position: PackingPuzzleReadingPosition): DeadEndSize {
    const key = `${position.low},${position.high},${position.remaining}`;
    const known = sizes.get(key);
    if (known) {
      return known;
    }
    const size = { placeCount: 0, positionCount: 1 };
    const cell = findNarrowestCell(board, position);
    if (cell !== null) {
      for (const placement of listCandidatesOnCell(
        board,
        position.candidates,
        cell,
      )) {
        if (leavesUnfillableGap(board, position, placement)) {
          continue;
        }
        const next = measureDeadEnd(
          placeOnPosition(board, position, placement),
        );
        size.placeCount += 1 + next.placeCount;
        size.positionCount += next.positionCount;
        if (size.positionCount > POSITION_LIMIT) {
          break;
        }
      }
    }
    sizes.set(key, size);
    return size;
  }

  let position = createInitialReadingPosition(board);
  let placeCount = 0;
  let positionCount = 0;
  while (!isFilledPosition(position)) {
    const cell = findNarrowestCell(board, position)!;
    let answer: number | null = null;
    for (const placement of listCandidatesOnCell(
      board,
      position.candidates,
      cell,
    )) {
      if (
        board.answerPlacements[board.placementPieces[placement]!] === placement
      ) {
        answer = placement;
        continue;
      }
      if (leavesUnfillableGap(board, position, placement)) {
        continue;
      }
      const deadEnd = measureDeadEnd(
        placeOnPosition(board, position, placement),
      );
      placeCount += 1 + deadEnd.placeCount;
      positionCount += deadEnd.positionCount;
      if (positionCount > POSITION_LIMIT) {
        return null;
      }
    }
    position = placeOnPosition(board, position, answer!);
  }
  return placeCount / 2;
}
