import {
  assessTsumeReversiDifficulty,
  type TsumeReversiDifficulty,
} from "@/games/tsume-reversi/difficulty";
import {
  analyzeTsumeReversiDifficulty,
  type TsumeReversiDifficultyFeatures,
} from "@/games/tsume-reversi/problem/difficulty-analysis";
import { playTsumeReversiGame } from "@/games/tsume-reversi/problem/generation/self-play";
import {
  getTsumeReversiOccupiedCells,
  hasTsumeReversiCornerStone,
  TSUME_REVERSI_CELL_COUNT,
  type TsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board";
import { countTsumeReversiCells } from "@/games/tsume-reversi/puzzle/cell-set";

/** これより空きが多い盤は、全部黒にできるかを読む量が増え、どのレベルの範囲にも入らない。 */
const MAXIMUM_EMPTY_CELL_COUNT = 10;

export type TsumeReversiCandidate = {
  board: TsumeReversiBoard;
} & (
  | {
      status: "accepted";
      difficulty: TsumeReversiDifficulty;
      features: TsumeReversiDifficultyFeatures;
    }
  | {
      status: "rejected";
      reason:
        | "invalid"
        | "unsupported"
        | "no-wrong-move"
        | "unlisted-combination";
    }
);

function evaluateBoard(board: TsumeReversiBoard): TsumeReversiCandidate {
  const assessment = assessTsumeReversiDifficulty(
    analyzeTsumeReversiDifficulty({ initialBoard: board }),
  );
  switch (assessment.status) {
    case "classified":
      return {
        board,
        status: "accepted",
        difficulty: assessment.difficulty,
        features: assessment.features,
      };
    case "out-of-range":
      return { board, status: "rejected", reason: assessment.reason };
    default:
      return { board, status: "rejected", reason: assessment.status };
  }
}

/** `gameIndex` 番の対局の終盤の、黒番の盤を、終わりに近い順に調べた結果。白が角を取った盤は、全部黒にできないので除く。 */
export function listTsumeReversiCandidates(
  gameIndex: number,
): TsumeReversiCandidate[] {
  return playTsumeReversiGame(gameIndex)
    .filter(
      (board) =>
        TSUME_REVERSI_CELL_COUNT -
          countTsumeReversiCells(getTsumeReversiOccupiedCells(board)) <=
          MAXIMUM_EMPTY_CELL_COUNT &&
        !hasTsumeReversiCornerStone(board, "white"),
    )
    .reverse()
    .map(evaluateBoard);
}
