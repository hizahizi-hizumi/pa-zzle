import {
  isSameMatchstickPlace,
  listMatchstickSticks,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import {
  canLiftMatchstick,
  listMatchstickDestinations,
  type MatchstickPuzzle,
} from "@/games/matchstick/puzzle/moves";

function hasStickAt(
  board: MatchstickBoard,
  { cellIndex, slot }: MatchstickPlace,
): boolean {
  return ((board[cellIndex]?.sticks ?? 0) & (1 << slot)) !== 0;
}

/** 棒を持っていなければ次に持つ棒、持っていれば置く場所。答えの並びになっていれば `null`。 */
export function findNextMatchstickTarget(
  puzzle: MatchstickPuzzle,
  answerBoard: MatchstickBoard,
  board: MatchstickBoard,
  liftedStick: MatchstickPlace | null,
): MatchstickPlace | null {
  if (liftedStick === null) {
    return (
      listMatchstickSticks(board).find(
        (stick) =>
          !hasStickAt(answerBoard, stick) &&
          canLiftMatchstick(puzzle, board, stick),
      ) ?? null
    );
  }
  return (
    listMatchstickDestinations(board, liftedStick).find(
      (place) =>
        hasStickAt(answerBoard, place) &&
        (!hasStickAt(board, place) ||
          isSameMatchstickPlace(place, liftedStick)),
    ) ?? null
  );
}
