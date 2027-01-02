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
  /** 手がかりで順に指すマス。同じマスを続けて押すときは、押す数だけ並べる。 */
  hintCellIndices: readonly number[];
  /** 手がかりのマスを押したときにすること。 */
  hintInputMode: PipePuzzleInputMode;
};

/** 右の行き止まりを1回回すと、真ん中から水が届く例。 */
export const flowRuleExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶─╷"]),
  hintCellIndices: [2],
  hintInputMode: "turn",
};

export const solvedRuleExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["┌┬╷", "╴└╴"]),
  hintCellIndices: [2, 3],
  hintInputMode: "turn",
};

/** 左上の角のパイプが、水は届いているのに盤面の外を向いている例。 */
export const edgeReadingExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["└┬╴", "╵└╴"]),
  hintCellIndices: [0],
  hintInputMode: "turn",
};

/** 上の左2つの行き止まりが向き合って、ほかとつながらなくなっている例。 */
export const facingEndsExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶╴╷", "└┴┘"]),
  hintCellIndices: [0, 1, 1, 1],
  hintInputMode: "turn",
};

/** 真ん中の4本が輪になり、両端の4本へ水が出ていかない例。 */
export const loopExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["┌┌┐┐", "╵└┘╵"]),
  hintCellIndices: [1, 2, 2, 2],
  hintInputMode: "turn",
};

/** 4回押すと、1周して始めの向きに戻る例。 */
export const turnOperationExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶┬╴"]),
  hintCellIndices: [1, 1, 1, 1],
  hintInputMode: "turn",
};

/** 固定を付けて、もう一度押して外す例。 */
export const lockOperationExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶─╷"]),
  hintCellIndices: [0, 0],
  hintInputMode: "lock",
};

export const goalFigure = createFigure(["╶└╴", "├┤╶", "╴└┘"]);

export const goalPressedCells = [1, 0, 6, 5] as const;
