import {
  type LightUpBoard,
  type LightUpPlacement,
  type LightUpPlacements,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";

/**
 * 遊び方の盤面1枚。盤面の記法（`.` 床・`#` 柱・`0`〜`4` 数字の柱）に、電球 `*` と印 `x` を足した行で書く。
 * - `pressedCell`: 触れる例で、押す所の手がかりを付けるマス（行優先の番号）。
 * - `pressDirection`: 手がかりのマスを押す向き。右クリックで逆に巡る例だけ `backward` にする。
 */
export type LightUpHowToPlayBoard = {
  rows: readonly string[];
  pressedCell?: number;
  pressDirection?: LightUpCycleDirection;
};

/** 遊び方の盤面の、盤面と置いた物。 */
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

/**
 * 遊び方の盤面を読む。床1つだけの盤面（巡る順の図と、その触れる例）は、問題の盤面の決まり（一辺2マス以上）の外なので、
 * 床1つの盤面として作る。
 */
export function parseLightUpFigure(
  rows: readonly string[],
): LightUpFigureState {
  const placements = rows.flatMap((row) => Array.from(row, parsePlacement));
  const floorRows = rows.map((row) => row.replace(/[*x]/g, "."));
  const board: LightUpBoard =
    floorRows.length === 1 && floorRows[0] === "."
      ? { size: 1, squares: [{ kind: "white" }] }
      : parseLightUpBoard(floorRows);
  return { board, placements };
}

/** 盤面の一辺と、本番の判定で求めたマスの見え方。盤面部品の見た目を確かめるテストで使う。 */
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

/**
 * ゴールの盤面と、その答え。電球を上の行から順に置いていく。
 * 出題で見る前に答えを見せないよう、問題集のどの盤面（一辺6マス以上）とも重ならない一辺5マスにする。
 */
export const goalRows = ["...*.", "*2*..", "#021*", "*2*..", "...*."] as const;

/** 電球を置く順のマス（行優先の番号）。 */
export const goalBulbCells = goalRows
  .join("")
  .split("")
  .flatMap((notation, cellIndex) => (notation === "*" ? [cellIndex] : []));

/** 電球を `count` 個まで置いた、ゴールの盤面の途中の姿。 */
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

/**
 * 光の届き方の例。下から2段目の電球の光が、上と右で柱に当たって止まる。
 * 手がかりの右上の床に置くと、その光も柱で止まり、ほかの電球と照らし合わない。
 */
export const lightingExample: LightUpHowToPlayBoard = {
  rows: [".#..", "....", ".*.#", "...."],
  pressedCell: 3,
};

/**
 * 床を全部照らすルールの例。できる形は全部照らしていて、手がかりの電球を印にすると暗い床が残る。
 * できない形は暗い床が1つ残っていて、手がかりの床に電球を置くと全部照らす。
 */
export const coverageExamples = [
  { rows: ["*..", ".#*", ".*."], pressedCell: 7 },
  { rows: ["*..", ".#*", "..."], pressedCell: 7 },
] as const satisfies readonly LightUpHowToPlayBoard[];

/**
 * 照らし合わないルールの例。できる形は柱をはさんだ2つの電球で、手がかりの床に置くと左上の電球と照らし合う。
 * できない形は同じ行に向き合う2つの電球で、手がかりの電球を印にすると照らし合わなくなる。
 */
export const conflictExamples = [
  { rows: ["*#*", "...", "..."], pressedCell: 6 },
  { rows: ["*.*", ".#.", "..."], pressedCell: 2 },
] as const satisfies readonly LightUpHowToPlayBoard[];

/**
 * 数字のルールの例。できる形は2の柱にちょうど2つの電球が接し、手がかりの床に置くと3つになる。
 * できない形は1の柱に2つの電球が接し、手がかりの電球を印にするとちょうどになる。
 */
export const clueExamples = [
  { rows: [".*.", "*2.", "..."], pressedCell: 5 },
  { rows: [".*.", "*1.", "..."], pressedCell: 1 },
] as const satisfies readonly LightUpHowToPlayBoard[];

/** 床のマスが巡る順の姿と向き。最後の姿は最初の姿に戻ったところ。 */
export type LightUpCycleFigure = {
  direction: LightUpCycleDirection;
  steps: readonly LightUpHowToPlayBoard[];
};

/** 押すたびに巡る順。印の次は空白へ戻る。 */
export const cycleFigure: LightUpCycleFigure = {
  direction: "forward",
  steps: [{ rows: ["."] }, { rows: ["*"] }, { rows: ["x"] }, { rows: ["."] }],
};

/** 右クリックで巡る順。押す順の逆。 */
export const backwardCycleFigure: LightUpCycleFigure = {
  direction: "backward",
  steps: [{ rows: ["."] }, { rows: ["x"] }, { rows: ["*"] }, { rows: ["."] }],
};

export const cycleTouchBoard: LightUpHowToPlayBoard = {
  rows: ["."],
  pressedCell: 0,
};

export const backwardCycleTouchBoard: LightUpHowToPlayBoard = {
  rows: ["."],
  pressedCell: 0,
  pressDirection: "backward",
};

/**
 * 外した電球の数え方の流れに使う盤面。右上と左下の2つの床は、柱で仕切られて照らし合わない。
 * 2つの床に電球を置くと解けて流れが止まるので、左下の床には印を置いておく。
 */
export const removalCountRows = ["#.", ".#"] as const;

const upperRightFloor = 1;
const lowerLeftFloor = 2;

/** 流れの1手。床を何回か続けて押すか、待ったを何回か押すか、盤面を戻す。 */
export type LightUpRemovalCountMove =
  | { type: "press"; cellIndex: number; count?: number }
  | { type: "undo"; count: number }
  | { type: "restart" };

/**
 * 外した電球の数え方の流れ1つ。数えた値は、本番の session でこの手を進めて求める。
 * `returnMove` は、最後のコマから1つ前のコマと同じ姿へ戻す手。
 */
export type LightUpRemovalCountFlow = {
  moves: readonly LightUpRemovalCountMove[];
  returnMove?: LightUpRemovalCountMove;
  caption: string;
};

/** どの流れも、左下の床に印を置き、右上の床に電球を置いた直後の姿から図を始める。 */
export const removalCountOpening: readonly LightUpRemovalCountMove[] = [
  { type: "press", cellIndex: lowerLeftFloor },
  { type: "press", cellIndex: lowerLeftFloor },
  { type: "press", cellIndex: upperRightFloor },
];

export const removalCountFlows = [
  {
    moves: [{ type: "press", cellIndex: upperRightFloor }],
    caption: "同じ床を/続けて押す",
  },
  {
    moves: [
      { type: "press", cellIndex: lowerLeftFloor },
      { type: "press", cellIndex: upperRightFloor },
    ],
    caption: "ほかの床を/押してから/戻って押す",
  },
  {
    moves: [
      { type: "press", cellIndex: lowerLeftFloor },
      { type: "press", cellIndex: upperRightFloor },
    ],
    returnMove: { type: "press", cellIndex: upperRightFloor, count: 2 },
    caption: "戻って押してから/続けて押して/電球に戻す",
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
