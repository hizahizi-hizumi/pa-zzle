import type { LightUpCellView } from "@/games/light-up/session/session";

/** 直前の1手で物が替わったマスと、替わる前の盤。 */
export type LightUpBoardChange = {
  /** 手ごとに変える。 */
  id: number;
  cellIndex: number;
  previousCells: readonly LightUpCellView[];
};

export type ShownLightUpCells = {
  cells: readonly LightUpCellView[];
  changeCount: number;
  change: LightUpBoardChange | null;
};

/** 描いている盤を次の盤へ進め、替わったマスを残す。別の問題・最初からのやり直しのように2つ以上のマスが替わるときは、1手ではないので残さない。 */
export function advanceShownLightUpCells(
  shown: ShownLightUpCells,
  cells: readonly LightUpCellView[],
): ShownLightUpCells {
  if (shown.cells === cells) {
    return shown;
  }
  const sameProblem =
    shown.cells.length === cells.length &&
    cells.every(
      ({ square }, cellIndex) =>
        square.kind === shown.cells[cellIndex]?.square.kind,
    );
  const changedCells = cells.flatMap(({ placement }, cellIndex) =>
    placement === shown.cells[cellIndex]?.placement ? [] : [cellIndex],
  );
  if (sameProblem && changedCells.length === 0) {
    return shown;
  }
  const changeCount = shown.changeCount + 1;
  const [cellIndex] = changedCells;
  return {
    cells,
    changeCount,
    change:
      sameProblem && cellIndex !== undefined && changedCells.length === 1
        ? { id: changeCount, cellIndex, previousCells: shown.cells }
        : null,
  };
}
