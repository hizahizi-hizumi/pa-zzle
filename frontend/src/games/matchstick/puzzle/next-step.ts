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

/** 棒を持っていなければ次に持つ棒、持っていれば置く場所。答えの並びになっていれば `null`。 */
export function findNextMatchstickTarget(
  puzzle: MatchstickPuzzle,
  answerBoard: MatchstickBoard,
  board: MatchstickBoard,
  liftedStick: MatchstickPlace | null,
): MatchstickPlace | null {
  if (hasSameMatchsticks(board, answerBoard)) {
    return liftedStick;
  }
  if (liftedStick === null) {
    const liftableSticks = listMatchstickSticks(board).filter((stick) =>
      canLiftMatchstick(puzzle, board, stick),
    );
    return (
      liftableSticks.find((stick) => !hasMatchstickAt(answerBoard, stick)) ??
      // 動かさなくてよい棒で本数を使い切ると、答えに無い棒は持てない。動かした棒を元へ戻せば、また動かせる。
      liftableSticks.find(
        (stick) => !hasMatchstickAt(puzzle.startBoard, stick),
      ) ??
      null
    );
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
