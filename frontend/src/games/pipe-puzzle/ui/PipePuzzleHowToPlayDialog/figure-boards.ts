import type { PipePuzzleInputMode } from "@/games/pipe-puzzle/play/input-mode";
import {
  createUnlockedPipePuzzleState,
  type PipePuzzleBoard,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  togglePipePuzzleLock,
  turnPipePuzzlePipe,
} from "@/games/pipe-puzzle/puzzle/transitions";

export type PipePuzzleFigureState = {
  board: PipePuzzleBoard;
  boardState: PipePuzzleBoardState;
};

function createFigure(rows: readonly string[]): PipePuzzleFigureState {
  const { board, turns } = parsePipePuzzleGrid(rows);
  return { board, boardState: createUnlockedPipePuzzleState(turns) };
}

export function pressPipePuzzleFigure(
  { board, boardState }: PipePuzzleFigureState,
  cellIndex: number,
  inputMode: PipePuzzleInputMode = "turn",
): PipePuzzleFigureState {
  const press =
    inputMode === "lock" ? togglePipePuzzleLock : turnPipePuzzlePipe;
  return { board, boardState: press(board, boardState, cellIndex) };
}

export type PipePuzzleHowToPlayExample = {
  figure: PipePuzzleFigureState;
  /** 手がかりで順に指すマス。同じマスを続けて回すときは、回す数だけ並べる。 */
  hintCellIndices: readonly number[];
  inputMode: PipePuzzleInputMode;
};

/** 右の行き止まりを1回回すと、真ん中から水が届く例。 */
export const flowRuleExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶─╷"]),
  hintCellIndices: [2],
  inputMode: "turn",
};

export const solvedRuleExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["┌┬╷", "╴└╴"]),
  hintCellIndices: [2, 3],
  inputMode: "turn",
};

/** 左上の角の曲がりが、盤面の外を向いている例。 */
export const edgeReadingExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["└┬╴", "╵└╴"]),
  hintCellIndices: [0],
  inputMode: "turn",
};

/** 上の左2つの行き止まりが向き合って、ほかとつながらなくなっている例。 */
export const closedShapeExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶╴╷", "└┴┘"]),
  hintCellIndices: [0, 1, 1, 1],
  inputMode: "turn",
};

/** 固定を付けて、もう一度押して外す例。 */
export const lockOperationExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶─╴"]),
  hintCellIndices: [0, 0],
  inputMode: "lock",
};

export const goalFigure = createFigure(["╶└╴", "├┤╶", "╴└┘"]);

export const goalPressedCells = [1, 0, 6, 5] as const;
