import {
  type LightUpBoard,
  type LightUpPlacement,
  parseLightUpBoard,
} from "@/games/light-up/puzzle/board";
import {
  findLightUpRuleViolations,
  getLightUpClueState,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import type { LightUpCellView } from "@/games/light-up/session/session";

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

/** 本番の判定で、照らされたマス・照らし合う電球・数字の比べを求めて、本番の盤面と同じ見え方にする。 */
export function createLightUpFigure(rows: readonly string[]): LightUpFigure {
  const board: LightUpBoard = parseLightUpBoard(
    rows.map((row) => row.replace(/[*x]/g, ".")),
  );
  const placements = rows.flatMap((row) => Array.from(row, parsePlacement));
  const lit = listLightUpLitCells(board, placements);
  const conflicting = new Set(
    findLightUpRuleViolations(board, placements).conflictingBulbIndices,
  );
  return {
    size: board.size,
    cells: board.squares.map((square, cellIndex) => ({
      square,
      placement: placements[cellIndex] ?? null,
      lit: lit[cellIndex] ?? false,
      conflicting: conflicting.has(cellIndex),
      clueState: getLightUpClueState(board, placements, cellIndex),
    })),
  };
}

/** ゴールの盤面。L1 の固定問題の答えで、電球を上の行から順に置いていく。 */
export const goalRows = [
  ".*2*..",
  "*.#..0",
  "..*2..",
  "..3*..",
  "1.*#*.",
  "*..0.*",
] as const;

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

/** 白いマスを押すたびに変わる順。 */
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
