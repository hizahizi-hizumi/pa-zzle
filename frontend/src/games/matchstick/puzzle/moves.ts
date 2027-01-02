import {
  countMissingMatchsticks,
  isSameMatchstickPlace,
  listMatchstickOpenPlaces,
  listMatchstickSticks,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";

export const matchstickMoveLimits = [1, 2] as const;

/** 動かす棒の本数。 */
export type MatchstickMoveLimit = (typeof matchstickMoveLimits)[number];

export type MatchstickPuzzle = {
  startBoard: MatchstickBoard;
  moveLimit: MatchstickMoveLimit;
};

/**
 * 動かした棒の本数。どの棒を動かしたかではなく、始めの形から棒が無くなった場所の数で数える。
 * 動かした後の空きを別の棒で埋めると、その分は動かしていないことになる。
 */
export function countMovedMatchsticks(
  { startBoard }: MatchstickPuzzle,
  board: MatchstickBoard,
): number {
  return countMissingMatchsticks(startBoard, board);
}

export function countRemainingMatchstickMoves(
  puzzle: MatchstickPuzzle,
  board: MatchstickBoard,
): number {
  return puzzle.moveLimit - countMovedMatchsticks(puzzle, board);
}

function togglePlace(
  board: MatchstickBoard,
  { cellIndex, slot }: MatchstickPlace,
): MatchstickBoard {
  return board.map((cell, index) =>
    index === cellIndex ? { ...cell, sticks: cell.sticks ^ (1 << slot) } : cell,
  );
}

/** 棒を持ち上げた後の盤面。 */
export function liftMatchstick(
  board: MatchstickBoard,
  stick: MatchstickPlace,
): MatchstickBoard {
  return togglePlace(board, stick);
}

/** 持ち上げて別の場所に置いても、動かした本数が決められた本数を超えない棒か。 */
export function canLiftMatchstick(
  puzzle: MatchstickPuzzle,
  board: MatchstickBoard,
  stick: MatchstickPlace,
): boolean {
  return (
    listMatchstickSticks(board).some((place) =>
      isSameMatchstickPlace(place, stick),
    ) &&
    countMovedMatchsticks(puzzle, liftMatchstick(board, stick)) <=
      puzzle.moveLimit
  );
}

/** 持ち上げた棒を置ける場所。持ち上げる前の場所も含む。 */
export function listMatchstickDestinations(
  board: MatchstickBoard,
  stick: MatchstickPlace,
): MatchstickPlace[] {
  return listMatchstickOpenPlaces(liftMatchstick(board, stick));
}

/** 動かせない棒か、置けない場所か、持ち上げる前の場所なら、受け取った盤面をそのまま返す。 */
export function moveMatchstick(
  puzzle: MatchstickPuzzle,
  board: MatchstickBoard,
  stick: MatchstickPlace,
  destination: MatchstickPlace,
): MatchstickBoard {
  return !isSameMatchstickPlace(stick, destination) &&
    canLiftMatchstick(puzzle, board, stick) &&
    listMatchstickDestinations(board, stick).some((place) =>
      isSameMatchstickPlace(place, destination),
    )
    ? togglePlace(liftMatchstick(board, stick), destination)
    : board;
}
