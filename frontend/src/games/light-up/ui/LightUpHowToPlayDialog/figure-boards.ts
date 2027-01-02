import {
  type LightUpBoard,
  type LightUpPlacement,
  type LightUpPlacements,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";
import type { PressButton } from "@/games/press-button";

export type LightUpHowToPlayBoard = {
  /** 盤面の記法（`.` 床・`#` 壁・`0`〜`4` 数字の壁）に、カメラ `*` と置かない印 `x` を足して書く。 */
  rows: readonly string[];
  pressedCell?: number;
};

export type LightUpFigureState = {
  board: LightUpBoard;
  placements: LightUpPlacements;
};

function parsePlacement(notation: string): LightUpPlacement {
  if (notation === "*") {
    return "bulb";
  }
  return notation === "x" ? "mark" : null;
}

export function parseLightUpFigure(
  rows: readonly string[],
): LightUpFigureState {
  const placements = rows.flatMap((row) => Array.from(row, parsePlacement));
  const floorRows = rows.map((row) => row.replace(/[*x]/g, "."));
  // 床1つだけの盤面は、`parseLightUpBoard` が一辺2マス以上しか読まないので、じかに作る。
  const board: LightUpBoard =
    floorRows.length === 1 && floorRows[0] === "."
      ? { size: 1, squares: [{ kind: "white" }] }
      : parseLightUpBoard(floorRows);
  return { board, placements };
}

export type LightUpFigureCells = {
  size: number;
  cells: readonly LightUpCellView[];
};

export function createLightUpFigureCells(
  rows: readonly string[],
): LightUpFigureCells {
  const { board, placements } = parseLightUpFigure(rows);
  return { size: board.size, cells: createLightUpCellViews(board, placements) };
}

/** 出題で見る前に答えを見せないよう、問題集のどの盤面（一辺6マス以上）とも重ならない一辺5マスにする。 */
export const goalRows = ["...*.", "*2*..", "#021*", "*2*..", "...*."] as const;

export const goalBulbCells = goalRows
  .join("")
  .split("")
  .flatMap((notation, cellIndex) => (notation === "*" ? [cellIndex] : []));

export function createGoalFigure(count: number): LightUpFigureState {
  const placed = new Set(goalBulbCells.slice(0, count));
  const { board } = parseLightUpFigure(goalRows);
  return {
    board,
    placements: board.squares.map((_, cellIndex) =>
      placed.has(cellIndex) ? "bulb" : null,
    ),
  };
}

export const lightingExample: LightUpHowToPlayBoard = {
  rows: [".#..", "....", ".*.#", "...."],
  pressedCell: 3,
};

export const coverageExamples = [
  { rows: ["*..", ".#*", ".*."], pressedCell: 7 },
  { rows: ["*..", ".#*", "..."], pressedCell: 7 },
] as const satisfies readonly LightUpHowToPlayBoard[];

export const conflictExamples = [
  { rows: ["*#*", "...", "..."], pressedCell: 6 },
  { rows: ["*.*", ".#.", "..."], pressedCell: 2 },
] as const satisfies readonly LightUpHowToPlayBoard[];

export const clueExamples = [
  { rows: [".*.", "*2.", "..."], pressedCell: 5 },
  { rows: [".*.", "*1.", "..."], pressedCell: 1 },
] as const satisfies readonly LightUpHowToPlayBoard[];

export type LightUpAlternationFigure = {
  button: PressButton;
  placements: readonly [LightUpPlacement, LightUpPlacement];
};

export const alternationFigure: LightUpAlternationFigure = {
  button: "primary",
  placements: [null, "bulb"],
};

export const secondaryAlternationFigure: LightUpAlternationFigure = {
  button: "secondary",
  placements: [null, "mark"],
};

export const alternationExample = {
  rows: ["."],
  pressedCell: 0,
} as const satisfies LightUpHowToPlayBoard;

export function createAlternationFrame(
  placement: LightUpPlacement,
): LightUpFigureState {
  const { board } = parseLightUpFigure(alternationExample.rows);
  return { board, placements: [placement] };
}

/** 0 の隣の空白の床に置かない印を付けると、0 の隣が全部印になる盤面。 */
export const markExample = {
  rows: [".x.", "x0x", "..."],
  pressedCell: 7,
} as const satisfies LightUpHowToPlayBoard;

export const removalCountRows = ["#.", ".#"] as const;

const upperRightFloor = 1;
const lowerLeftFloor = 2;

export type LightUpRemovalCountMove =
  | { type: "press"; cellIndex: number }
  | { type: "undo"; count: number }
  | { type: "restart" };

export type LightUpRemovalCountFlow = {
  moves: readonly LightUpRemovalCountMove[];
  /** 最後のコマから、1つ前のコマと同じ姿へ戻す手。 */
  returnMove?: LightUpRemovalCountMove;
  caption: string;
};

/** 2つの床の両方にカメラを置くと解けて流れが止まるので、左下の床には置かない印を付けておく。 */
export const removalCountOpening = {
  markedCell: lowerLeftFloor,
  bulbCell: upperRightFloor,
} as const;

export const removalCountFlows = [
  {
    moves: [{ type: "press", cellIndex: upperRightFloor }],
    caption: "置いてすぐ/同じ床を/押して消す",
  },
  {
    moves: [
      { type: "press", cellIndex: lowerLeftFloor },
      { type: "press", cellIndex: upperRightFloor },
    ],
    caption: "ほかの床を/押してから/戻って/押して消す",
  },
  {
    moves: [
      { type: "press", cellIndex: lowerLeftFloor },
      { type: "press", cellIndex: upperRightFloor },
    ],
    returnMove: { type: "press", cellIndex: upperRightFloor },
    caption: "戻って/押して消してから/続けて押して/カメラに戻す",
  },
  {
    moves: [
      { type: "press", cellIndex: lowerLeftFloor },
      { type: "undo", count: 2 },
    ],
    caption: "ほかの床を/押してから/「待った」で消す",
  },
  {
    moves: [{ type: "undo", count: 1 }],
    caption: "置いてすぐ/「待った」",
  },
  {
    moves: [{ type: "restart" }],
    caption: "置いてすぐ/「盤面を戻す」",
  },
] as const satisfies readonly LightUpRemovalCountFlow[];
