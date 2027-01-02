import type { NurikabeCellView } from "@/games/nurikabe/session/session";

/** 直前の1手で替わったマスと、替わる前の盤。 */
export type GardenChange = {
  /** 手ごとに変える。 */
  id: number;
  changedCells: readonly number[];
  previousCells: readonly NurikabeCellView[];
};

/** 完成の姿に替わる前の盤。 */
export type GardenBeforeClear = {
  closedIslandCells: ReadonlySet<number>;
};

export type ShownGarden = {
  width: number;
  cells: readonly NurikabeCellView[];
  closedIslandCells: ReadonlySet<number>;
  solved: boolean;
  changeCount: number;
  change: GardenChange | null;
  beforeClear: GardenBeforeClear | null;
};

type NextGarden = Pick<
  ShownGarden,
  "width" | "cells" | "closedIslandCells" | "solved"
>;

export function createShownGarden(garden: NextGarden): ShownGarden {
  return { ...garden, changeCount: 0, change: null, beforeClear: null };
}

function isSameView(
  left: NurikabeCellView,
  right: NurikabeCellView | undefined,
): boolean {
  return (
    left.cell === right?.cell &&
    left.clue === right.clue &&
    left.violating === right.violating &&
    left.closesIsland === right.closesIsland
  );
}

function isSameProblem(shown: ShownGarden, next: NextGarden): boolean {
  return (
    shown.width === next.width &&
    shown.cells.length === next.cells.length &&
    next.cells.every(
      ({ clue }, cellIndex) => clue === shown.cells[cellIndex]?.clue,
    )
  );
}

/** 描いている盤を次の盤へ進め、替わったマスを残す。見た目が同じなら、同じ値を返す。 */
export function advanceShownGarden(
  shown: ShownGarden,
  next: NextGarden,
): ShownGarden {
  const sameSolved = shown.solved === next.solved;
  if (!isSameProblem(shown, next) || (shown.solved && !next.solved)) {
    return {
      ...createShownGarden(next),
      changeCount: shown.changeCount + 1,
    };
  }
  if (
    sameSolved &&
    next.cells.every((view, cellIndex) =>
      isSameView(view, shown.cells[cellIndex]),
    )
  ) {
    return shown;
  }
  const changedCells = next.cells.flatMap(({ cell }, cellIndex) =>
    cell === shown.cells[cellIndex]?.cell ? [] : [cellIndex],
  );
  const changeCount = shown.changeCount + (changedCells.length > 0 ? 1 : 0);
  return {
    ...next,
    changeCount,
    change:
      changedCells.length > 0
        ? { id: changeCount, changedCells, previousCells: shown.cells }
        : shown.change,
    beforeClear: sameSolved
      ? shown.beforeClear
      : { closedIslandCells: shown.closedIslandCells },
  };
}
