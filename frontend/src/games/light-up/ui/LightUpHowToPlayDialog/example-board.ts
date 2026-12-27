import {
  isLightUpWhiteCell,
  type LightUpPlacement,
} from "@/games/light-up/puzzle/board";
import {
  findLightUpRuleViolations,
  getLightUpClueState,
  listLightUpLitCells,
} from "@/games/light-up/puzzle/rules";
import {
  getNextLightUpPlacement,
  type LightUpCycleDirection,
  placeLightUpPlacement,
} from "@/games/light-up/puzzle/transitions";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";
import {
  type LightUpFigureState,
  type LightUpHowToPlayBoard,
  parseLightUpFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";

export type LightUpExampleBoard = LightUpFigureState;

export function createLightUpExampleBoard({
  rows,
}: LightUpHowToPlayBoard): LightUpExampleBoard {
  return parseLightUpFigure(rows);
}

function listLightUpExampleCellViews({
  board,
  placements,
}: LightUpExampleBoard): LightUpCellView[] {
  return createLightUpCellViews(board, placements);
}

export type LightUpExampleChange = {
  example: LightUpExampleBoard;
  placement: LightUpPlacement;
  changed: boolean;
};

export function placeLightUpExampleCell(
  example: LightUpExampleBoard,
  cellIndex: number,
  placement: LightUpPlacement,
): LightUpExampleChange {
  const placements = placeLightUpPlacement(
    example.board,
    example.placements,
    cellIndex,
    placement,
  );
  const changed = placements !== example.placements;
  return {
    example: changed ? { ...example, placements } : example,
    placement: placements[cellIndex] ?? null,
    changed,
  };
}

export function tapLightUpExampleCell(
  example: LightUpExampleBoard,
  cellIndex: number,
  direction: LightUpCycleDirection,
): LightUpExampleChange {
  return placeLightUpExampleCell(
    example,
    cellIndex,
    getNextLightUpPlacement(example.placements[cellIndex] ?? null, direction),
  );
}

export type LightUpExampleRule = "coverage" | "conflict" | "clue";

/** 死角が残る姿と、数字の壁の隣のカメラがまだ足りない姿は、違反ではないので `incomplete` とする。 */
export type LightUpExampleVerdict = "allowed" | "disallowed" | "incomplete";

function hasDarkFloor({ board, placements }: LightUpExampleBoard): boolean {
  const lit = listLightUpLitCells(board, placements);
  return board.squares.some(
    (square, cellIndex) => square.kind === "white" && !lit[cellIndex],
  );
}

function listClueStates({ board, placements }: LightUpExampleBoard) {
  return board.squares.flatMap((_, cellIndex) => {
    const state = getLightUpClueState(board, placements, cellIndex);
    return state === null ? [] : [state];
  });
}

export function judgeLightUpExample(
  example: LightUpExampleBoard,
  rule: LightUpExampleRule,
): LightUpExampleVerdict {
  switch (rule) {
    case "coverage":
      return hasDarkFloor(example) ? "incomplete" : "allowed";
    case "conflict":
      return findLightUpRuleViolations(example.board, example.placements)
        .conflictingBulbIndices.length > 0
        ? "disallowed"
        : "allowed";
    case "clue": {
      const states = listClueStates(example);
      if (states.includes("over")) {
        return "disallowed";
      }
      return states.every((state) => state === "exact")
        ? "allowed"
        : "incomplete";
    }
  }
}

export function listLightUpExampleOtherViolations(
  example: LightUpExampleBoard,
  rule?: LightUpExampleRule,
): ("conflict" | "clue")[] {
  const { conflictingBulbIndices, overfilledClueIndices } =
    findLightUpRuleViolations(example.board, example.placements);
  return [
    ...(rule !== "conflict" && conflictingBulbIndices.length > 0
      ? (["conflict"] as const)
      : []),
    ...(rule !== "clue" && overfilledClueIndices.length > 0
      ? (["clue"] as const)
      : []),
  ];
}

function readMarks(view: LightUpCellView | undefined) {
  return {
    violated: view?.conflicting === true || view?.clueState === "over",
    exact: view?.clueState === "exact",
  };
}

export function hasLightUpExampleDelayedMarkAppeared(
  previous: LightUpExampleBoard,
  next: LightUpExampleBoard,
): boolean {
  const previousViews = listLightUpExampleCellViews(previous);
  return listLightUpExampleCellViews(next).some((view, cellIndex) => {
    const now = readMarks(view);
    const was = readMarks(previousViews[cellIndex]);
    return (now.violated && !was.violated) || (now.exact && !was.exact);
  });
}

export function differsFromInitialLightUpExample(
  figure: LightUpHowToPlayBoard,
  example: LightUpExampleBoard,
): boolean {
  const initial = createLightUpExampleBoard(figure);
  return initial.placements.some(
    (placement, cellIndex) => placement !== example.placements[cellIndex],
  );
}

export function findLightUpExampleHintCell(
  figure: LightUpHowToPlayBoard,
  example: LightUpExampleBoard,
): number | null {
  if (
    figure.pressedCell === undefined ||
    !isLightUpWhiteCell(example.board, figure.pressedCell) ||
    differsFromInitialLightUpExample(figure, example)
  ) {
    return null;
  }
  return figure.pressedCell;
}

export function parseCycleStep(rows: readonly string[]): LightUpPlacement {
  return parseLightUpFigure(rows).placements[0] ?? null;
}
