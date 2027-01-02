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

export type PipePuzzleExamplePress = {
  cellIndex: number;
  inputMode: PipePuzzleInputMode;
};

export function pressPipePuzzleFigure(
  { board, boardState }: PipePuzzleFigureState,
  { cellIndex, inputMode }: PipePuzzleExamplePress,
): PipePuzzleFigureState {
  const press =
    inputMode === "lock" ? togglePipePuzzleLock : turnPipePuzzlePipe;
  return { board, boardState: press(board, boardState, cellIndex) };
}

export type PipePuzzleHowToPlayExample = {
  figure: PipePuzzleFigureState;
  /** 手がかりで順に示す押し方。 */
  hintedPresses: readonly PipePuzzleExamplePress[];
};

function turnCells(
  ...cellIndices: readonly number[]
): readonly PipePuzzleExamplePress[] {
  return cellIndices.map((cellIndex) => ({ cellIndex, inputMode: "turn" }));
}

/** 右の行き止まりを1回回すと、真ん中から水が届く例。 */
export const flowRuleExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶─╷"]),
  hintedPresses: turnCells(2),
};

export const solvedRuleExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶┬┐", "╵┘╴"]),
  hintedPresses: turnCells(3, 5),
};

/** 角の曲がりと端のまっすぐが、盤面の外を向いている例。 */
export const edgeFirstExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["└│┐", "╵╶┘"]),
  hintedPresses: turnCells(0, 1),
};

/** 上の真ん中の曲がりが、水は届いているのに、左を向いた口の無い右のパイプを向いている例。 */
export const settledNeighborExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["┌┌╷", "╵└┘"]),
  hintedPresses: turnCells(1),
};

/** 左上の角のパイプが、水は届いているのに盤面の外を向いている例。 */
export const wateredEdgeExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["└┬╴", "╵└╴"]),
  hintedPresses: turnCells(0),
};

/** しずくのマスと左の行き止まりが向き合って、ほかとつながらなくなっている例。 */
export const facingEndsExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶┬┐", "╶╴│", "└─┘"]),
  hintedPresses: turnCells(3, 4),
};

/** 上の真ん中の4本が輪になり、左右の4本へ水が出ていかない例。 */
export const loopExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╷┌┐╷", "└├┘┘", "╶┴─╴"]),
  hintedPresses: turnCells(5, 5, 6),
};

/** 合う向きを1回通り過ぎた行き止まりを、3回押して合う向きに戻す例。 */
export const turnOperationExample: PipePuzzleHowToPlayExample = {
  figure: createFigure(["╶─╵"]),
  hintedPresses: turnCells(2, 2, 2),
};

const lockFigure = createFigure(["╶─╷"]);

/** 固定し、押しても回らないことを確かめてから、固定を外す例。 */
export const lockOperationExample: PipePuzzleHowToPlayExample = {
  figure: lockFigure,
  hintedPresses: [
    { cellIndex: 0, inputMode: "lock" },
    { cellIndex: 0, inputMode: "turn" },
    { cellIndex: 0, inputMode: "lock" },
  ],
};

/** 右クリックで、固定を付けて外す例。 */
export const secondaryLockExample: PipePuzzleHowToPlayExample = {
  figure: lockFigure,
  hintedPresses: [
    { cellIndex: 0, inputMode: "lock" },
    { cellIndex: 0, inputMode: "lock" },
  ],
};

export const goalFigure = createFigure(["╶└╴", "├┤╶", "╴└┘"]);

export const goalPresses = turnCells(1, 0, 6, 5);
