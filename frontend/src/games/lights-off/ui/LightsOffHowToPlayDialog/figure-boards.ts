import {
  createEmptyLightsOffCellFlags,
  type LightsOffBoard,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  applyLightsOffPresses,
  listLightsOffAffectedCells,
} from "@/games/lights-off/puzzle/rules";
import { toggleLightsOffPress } from "@/games/lights-off/puzzle/transitions";

export type LightsOffFigureState = {
  board: LightsOffBoard;
  initialLights: LightsOffCellFlags;
  presses: LightsOffCellFlags;
};

/**
 * 全部消えた盤で `lightingRows` のマスを押した明かりから始める図。`pressedCells` は、図を見せたときにもう押してあるマス。
 */
export function createLightsOffFigure(
  lightingRows: readonly string[],
  pressedCells: readonly number[] = [],
): LightsOffFigureState {
  const { board, flags } = parseLightsOffGrid(lightingRows);
  const noPresses = createEmptyLightsOffCellFlags(board);
  return pressedCells.reduce(pressLightsOffFigure, {
    board,
    initialLights: applyLightsOffPresses(board, noPresses, flags),
    presses: noPresses,
  });
}

export function pressLightsOffFigure(
  figure: LightsOffFigureState,
  cellIndex: number,
): LightsOffFigureState {
  const presses = toggleLightsOffPress(figure.board, figure.presses, cellIndex);
  return presses === figure.presses ? figure : { ...figure, presses };
}

export function getLightsOffFigureLights({
  board,
  initialLights,
  presses,
}: LightsOffFigureState): LightsOffCellFlags {
  return applyLightsOffPresses(board, initialLights, presses);
}

/** `pressedCells` のマスを順に押したときに、`cellIndex` のマスが変わる回数。 */
export function countLightsOffChanges(
  board: LightsOffBoard,
  pressedCells: readonly number[],
  cellIndex: number,
): number {
  return pressedCells.filter((pressedCellIndex) =>
    listLightsOffAffectedCells(board, pressedCellIndex).includes(cellIndex),
  ).length;
}

/** `pressedCells` のマスを順に押したときに、2回以上の偶数回変わって元に戻るマスの数。 */
export function countLightsOffReturnedLights(
  board: LightsOffBoard,
  pressedCells: readonly number[],
): number {
  return createEmptyLightsOffCellFlags(board).filter((_, cellIndex) => {
    const changeCount = countLightsOffChanges(board, pressedCells, cellIndex);
    return changeCount > 0 && changeCount % 2 === 0;
  }).length;
}

export type LightsOffHowToPlayExample = {
  figure: LightsOffFigureState;
  /** 手がかりで順に指すマス。 */
  hintCellIndices: readonly [number, ...number[]];
};

/** 左が真ん中のマス、右が角のマスを押す例。 */
export const toggleRuleExamples = [
  {
    figure: createLightsOffFigure(["---", "-#-", "-#-"]),
    hintCellIndices: [4],
  },
  {
    figure: createLightsOffFigure(["---", "-#-", "-#-"]),
    hintCellIndices: [0],
  },
] as const satisfies readonly LightsOffHowToPlayExample[];

/** 左は全部のマスがある盤面、右は真ん中のマスが無い盤面で、同じマスを押す例。 */
export const holeRuleExamples = [
  {
    figure: createLightsOffFigure(["-#-", "---", "---"]),
    hintCellIndices: [1],
  },
  {
    figure: createLightsOffFigure(["-#-", "-.-", "---"]),
    hintCellIndices: [1],
  },
] as const satisfies readonly LightsOffHowToPlayExample[];

/** あと1マス押すと全部消える例。 */
export const solvedRuleExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["---", "-#-", "#--"], [6]),
  hintCellIndices: [4],
};

/** 全部消えた盤面から、隣り合う2マスを押す例。 */
export const overlapReadingExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["----", "----", "----", "----"]),
  hintCellIndices: [5, 6],
};

export type LightsOffCountedExample = LightsOffHowToPlayExample & {
  /** 画面の上に出る、いちばん少なくて何マスで消せるかの数。 */
  minimumPressCount: number;
};

/** 点いた十字が見えるのに、その真ん中を押さずに全部消える例。 */
export const misleadingCrossExample = {
  figure: createLightsOffFigure(["###-", "----", "----", "-#--"]),
  crossCenterCellIndex: 5,
  hintCellIndices: [13, 0, 1, 2],
} as const satisfies LightsOffHowToPlayExample & {
  crossCenterCellIndex: number;
};

/** 全部消えた盤面から、左上の角の隣の2マスを押す例。 */
export const cornerReadingExample = {
  figure: createLightsOffFigure(["----", "----", "----", "----"]),
  cornerCellIndex: 0,
  hintCellIndices: [1, 4],
} as const satisfies LightsOffHowToPlayExample & { cornerCellIndex: number };

/** 同じマスを2回続けて押す例。 */
export const pressOperationExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["#--", "---", "--#"]),
  hintCellIndices: [4, 4],
};

export const headerCountExample: LightsOffCountedExample = {
  figure: createLightsOffFigure(["#--", "---", "--#"]),
  hintCellIndices: [0, 8],
  minimumPressCount: 2,
};

export const goalFigure = createLightsOffFigure([
  "-----",
  "--#--",
  "--#--",
  "-----",
  "#----",
]);

export const goalPressedCells = [7, 12, 20] as const;
