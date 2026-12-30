import type {
  LightsOffBoard,
  LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { createEmptyLightsOffCellFlags } from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";
import { pressLightsOffCell } from "@/games/lights-off/puzzle/transitions";

export type LightsOffFigureState = {
  board: LightsOffBoard;
  lights: LightsOffCellFlags;
};

/** 全部消えた盤で `lightingRows` のマスを押した明かりから始める図。 */
function createLightsOffFigure(
  lightingRows: readonly string[],
): LightsOffFigureState {
  const { board, flags } = parseLightsOffGrid(lightingRows);
  const noLights = createEmptyLightsOffCellFlags(board);
  return { board, lights: applyLightsOffPresses(board, noLights, flags) };
}

export function pressLightsOffFigure(
  { board, lights }: LightsOffFigureState,
  cellIndex: number,
): LightsOffFigureState {
  return { board, lights: pressLightsOffCell(board, lights, cellIndex) };
}

export type LightsOffHowToPlayExample = {
  figure: LightsOffFigureState;
  /** 手がかりで順に指すマス。 */
  hintCellIndices: readonly number[];
};

export const toggleRuleExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["---", "-#-", "-#-"]),
  hintCellIndices: [4],
};

/** 1マス押すと全部消える例。 */
export const solvedRuleExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["---", "-#-", "---"]),
  hintCellIndices: [4],
};

/** 全部消えた盤面から、隣り合う2マスを押す例。 */
export const overlapReadingExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["----", "----", "----", "----"]),
  hintCellIndices: [5, 6],
};

/** 点いた十字が見えるのに、その真ん中を押さずに全部消える例。 */
export const misleadingCrossExample = {
  figure: createLightsOffFigure(["###-", "----", "----", "-#--"]),
  crossCenterCellIndex: 5,
  hintCellIndices: [13, 0, 1, 2],
} as const satisfies LightsOffHowToPlayExample & {
  crossCenterCellIndex: number;
};

/** 同じマスを2回続けて押す例。 */
export const pressOperationExample: LightsOffHowToPlayExample = {
  figure: createLightsOffFigure(["#--", "---", "--#"]),
  hintCellIndices: [4, 4],
};

export const goalFigure = createLightsOffFigure([
  "-----",
  "--#--",
  "--#--",
  "-----",
  "#----",
]);

export const goalPressedCells = [7, 12, 20] as const;
