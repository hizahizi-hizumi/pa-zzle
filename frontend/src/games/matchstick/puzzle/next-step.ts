import {
  hasMatchstickAt,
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
          !hasMatchstickAt(answerBoard, stick) &&
          canLiftMatchstick(puzzle, board, stick),
      ) ?? null
    );
  }
  return (
    listMatchstickDestinations(board, liftedStick).find(
      (place) =>
        hasMatchstickAt(answerBoard, place) &&
        (!hasMatchstickAt(board, place) ||
          isSameMatchstickPlace(place, liftedStick)),
    ) ?? null
  );
}
