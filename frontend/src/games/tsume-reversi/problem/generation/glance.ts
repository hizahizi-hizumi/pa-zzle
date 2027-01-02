import type {
  TsumeReversiReadingMove,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";
import { isTsumeReversiCorner } from "@/games/tsume-reversi/puzzle/board";
import { countTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";

/** 盤を読み進めずに、黒の1手の良さを見比べる数。大きいほど良く見える。前の項目から順に比べる。 */
export type TsumeReversiMoveScore = readonly number[];

export type TsumeReversiMoveScorer = (
  move: TsumeReversiReadingMove,
) => TsumeReversiMoveScore;

export function countFlips({ move }: TsumeReversiReadingMove): number {
  return countTsumeReversiCells(move.flipped);
}

/**
 * 一目の手。打った直後に白が残って終わる手、白が角へ打てる手を避け、白の打てる所が少ない手、多く返す手の順に選ぶ。
 * `comparesFlips` が false なら、返す数は見ない。
 */
export function createGlanceScorer(
  tree: TsumeReversiReadingTree,
  { comparesFlips }: { comparesFlips: boolean },
): TsumeReversiMoveScorer {
  return (reading) => {
    const { next } = reading;
    if (next.isAllBlack) return [1, 0, 0];
    const whiteMoves = tree.listMoves(next, "white");
    if (whiteMoves.length === 0 && !tree.canMove(next, "black")) {
      return [-2, 0, 0];
    }
    const letsWhiteTakeCorner = whiteMoves.some(({ move }) =>
      isTsumeReversiCorner(move.cellIndex),
    );
    return [
      letsWhiteTakeCorner ? -1 : 0,
      -whiteMoves.length,
      comparesFlips ? countFlips(reading) : 0,
    ];
  };
}

function compareScores(
  left: TsumeReversiMoveScore,
  right: TsumeReversiMoveScore,
): number {
  for (const [index, value] of left.entries()) {
    const difference = value - right[index]!;
    if (difference !== 0) return difference;
  }
  return 0;
}

/** いちばん良く見える手。同じ良さの手は全部返す。 */
export function pickBestLookingMoves<Move extends TsumeReversiReadingMove>(
  moves: readonly Move[],
  scoreMove: TsumeReversiMoveScorer,
): Move[] {
  let best: { score: TsumeReversiMoveScore; moves: Move[] } | null = null;
  for (const move of moves) {
    const score = scoreMove(move);
    const order = best === null ? 1 : compareScores(score, best.score);
    if (order > 0) best = { score, moves: [move] };
    else if (order === 0) best?.moves.push(move);
  }
  return best?.moves ?? [];
}

/** 良く見える順。同じ良さの手は、受け取った順のまま。 */
export function sortByLooks<Move extends TsumeReversiReadingMove>(
  moves: readonly Move[],
  scoreMove: TsumeReversiMoveScorer,
): Move[] {
  return moves
    .map((move) => ({ move, score: scoreMove(move) }))
    .sort((left, right) => compareScores(right.score, left.score))
    .map(({ move }) => move);
}
