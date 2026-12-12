import {
  type LightUpBoard,
  type LightUpPlacement,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";

/** 遊び方の図の1枚。盤面の記法に、電球 `*` と印 `x` を足した行で書く。 */
export type LightUpFigure = {
  size: number;
  cells: readonly LightUpCellView[];
};

function parsePlacement(notation: string): LightUpPlacement {
  if (notation === "*") {
    return "bulb";
  }
  return notation === "x" ? "mark" : null;
}

export function createLightUpFigure(rows: readonly string[]): LightUpFigure {
  const board: LightUpBoard = parseLightUpBoard(
    rows.map((row) => row.replace(/[*x]/g, ".")),
  );
  const placements = rows.flatMap((row) => Array.from(row, parsePlacement));
  return { size: board.size, cells: createLightUpCellViews(board, placements) };
}

/**
 * ゴールの盤面と、その答え。電球を上の行から順に置いていく。
 * 出題で見る前に答えを見せないよう、問題集のどの盤面（一辺6マス以上）とも重ならない一辺5マスにする。
 */
export const goalRows = ["...*.", "*2*..", "#021*", "*2*..", "...*."] as const;

/** 電球を `count` 個まで置いた、ゴールの盤面の途中の姿。 */
export function createGoalFigure(count: number): LightUpFigure {
  let placed = 0;
  return createLightUpFigure(
    goalRows.map((row) =>
      row.replace(/\*/g, () => {
        placed += 1;
        return placed <= count ? "*" : ".";
      }),
    ),
  );
}

export const goalBulbCount = goalRows.join("").split("*").length - 1;

export const lightingFigure = createLightUpFigure([
  "..#.",
  ".*..",
  "....",
  "#...",
]);

export const coverageFigures = {
  solved: createLightUpFigure(["*..", ".#*", ".*."]),
  conflicting: createLightUpFigure(["*.*", ".#.", "*.."]),
} as const;

export const clueFigures = {
  exact: createLightUpFigure([".*.", "*2.", "..."]),
  over: createLightUpFigure([".*.", "*1.", "..."]),
} as const;

const cycleStates = {
  empty: { label: "空白", figure: createLightUpFigure([".#", "##"]) },
  bulb: { label: "電球", figure: createLightUpFigure(["*#", "##"]) },
  mark: { label: "印", figure: createLightUpFigure(["x#", "##"]) },
} as const;

/** 床のマスを押すたびに変わる順。 */
export const cycleFigures = [
  cycleStates.empty,
  cycleStates.bulb,
  cycleStates.mark,
] as const;

/** 右クリックで変わる順。 */
export const backwardCycleFigures = [
  cycleStates.empty,
  cycleStates.mark,
  cycleStates.bulb,
] as const;
