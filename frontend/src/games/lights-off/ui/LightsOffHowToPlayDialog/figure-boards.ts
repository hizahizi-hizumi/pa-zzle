import {
  createEmptyLightsOffCellFlags,
  type LightsOffBoard,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";
import { toggleLightsOffPress } from "@/games/lights-off/puzzle/transitions";

export type LightsOffFigureState = {
  board: LightsOffBoard;
  initialLights: LightsOffCellFlags;
  presses: LightsOffCellFlags;
};

/** 押し始める前の図。始めの明かりは、消えた盤で `solutionRows` のマスを押して作る。 */
function createFigure(solutionRows: readonly string[]): LightsOffFigureState {
  const { board, flags } = parseLightsOffGrid(solutionRows);
  const presses = createEmptyLightsOffCellFlags(board);
  return {
    board,
    initialLights: applyLightsOffPresses(board, presses, flags),
    presses,
  };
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

export type LightsOffHowToPlayExample = {
  figure: LightsOffFigureState;
  hintCellIndex: number;
};

export const toggleRuleExample: LightsOffHowToPlayExample = {
  figure: createFigure(["---", "-#-", "-#-"]),
  hintCellIndex: 4,
};

export const holeRuleExample: LightsOffHowToPlayExample = {
  figure: createFigure(["-#-", "-.-", "--#"]),
  hintCellIndex: 1,
};

export const solvedRuleExample: LightsOffHowToPlayExample = {
  figure: createFigure(["---", "#--", "---"]),
  hintCellIndex: 3,
};

export const goalFigure = createFigure([
  "-----",
  "--#--",
  "--#--",
  "-----",
  "#----",
]);

export const goalPressedCells = [7, 12, 20] as const;
