import {
  hasMatchstickAt,
  hasSameMatchsticks,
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

function listSticksToMove(
  puzzle: MatchstickPuzzle,
  answerBoard: MatchstickBoard,
  board: MatchstickBoard,
): MatchstickPlace[] {
  const liftableSticks = listMatchstickSticks(board).filter((stick) =>
    canLiftMatchstick(puzzle, board, stick),
  );
  const misplacedSticks = liftableSticks.filter(
    (stick) => !hasMatchstickAt(answerBoard, stick),
  );
  // 動かさなくてよい棒で本数を使い切ると、答えに無い棒は持てない。動かした棒を元へ戻せば、また動かせる。
  return misplacedSticks.length > 0
    ? misplacedSticks
    : liftableSticks.filter(
        (stick) => !hasMatchstickAt(puzzle.startBoard, stick),
      );
}

/**
 * 棒を持っていなければ次に持つ棒、持っていれば置く場所。答えの並びになっていれば `null`。
 * 動かさなくてよい棒を持っていれば、その棒の元の場所。
 */
export function findNextMatchstickTarget(
  puzzle: MatchstickPuzzle,
  answerBoard: MatchstickBoard,
  board: MatchstickBoard,
  liftedStick: MatchstickPlace | null,
): MatchstickPlace | null {
  if (hasSameMatchsticks(board, answerBoard)) {
    return liftedStick;
  }
  const sticksToMove = listSticksToMove(puzzle, answerBoard, board);
  if (liftedStick === null || sticksToMove.length === 0) {
    return sticksToMove[0] ?? null;
  }
  if (
    !sticksToMove.some((stick) => isSameMatchstickPlace(stick, liftedStick))
  ) {
    return liftedStick;
  }
  const answerPlaces = listMatchstickDestinations(board, liftedStick).filter(
    (place) => hasMatchstickAt(answerBoard, place),
  );
  return (
    answerPlaces.find((place) => !hasMatchstickAt(board, place)) ??
    answerPlaces.find((place) => isSameMatchstickPlace(place, liftedStick)) ??
    null
  );
}
