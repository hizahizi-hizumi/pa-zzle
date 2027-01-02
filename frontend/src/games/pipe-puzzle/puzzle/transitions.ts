import type {
  PipePuzzleBoard,
  PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { getNextPipeTurn } from "@/games/pipe-puzzle/puzzle/pipe";

/** 右に90度回す。固定したパイプと盤の外では、渡された `state` をそのまま返す。 */
export function turnPipePuzzlePipe(
  { pipes }: PipePuzzleBoard,
  state: PipePuzzleBoardState,
  cellIndex: number,
): PipePuzzleBoardState {
  const kind = pipes[cellIndex];
  return kind === undefined || state.locks[cellIndex]
    ? state
    : {
        ...state,
        turns: state.turns.map((turn, index) =>
          index === cellIndex ? getNextPipeTurn(kind, turn) : turn,
        ),
      };
}

/** 固定していなければ固定し、していれば外す。盤の外では、渡された `state` をそのまま返す。 */
export function togglePipePuzzleLock(
  { pipes }: PipePuzzleBoard,
  state: PipePuzzleBoardState,
  cellIndex: number,
): PipePuzzleBoardState {
  return pipes[cellIndex] === undefined
    ? state
    : {
        ...state,
        locks: state.locks.map((locked, index) =>
          index === cellIndex ? !locked : locked,
        ),
      };
}
