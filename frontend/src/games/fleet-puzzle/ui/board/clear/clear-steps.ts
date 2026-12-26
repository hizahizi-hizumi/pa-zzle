import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";

const MAXIMUM_CLEAR_STEP_COUNT = 4;

const BLANK_SPREAD_MS_PER_CELL = 55;
const FIRST_SHIP_STEP_MS = 420;
const SHIP_STEP_INTERVAL_MS = 200;
const SHINE_DELAY_AFTER_LAST_STEP_MS = 260;

/** 船は最大11隻になるので、1隻ずつではなく数段にまとめて動かす。 */
export function getClearStepCount(shipCount: number): number {
  return Math.min(MAXIMUM_CLEAR_STEP_COUNT, shipCount);
}

function getShipClearStep(order: number, shipCount: number): number {
  return Math.floor((order * getClearStepCount(shipCount)) / shipCount);
}

export function getClearStepOffsetMs(step: number): number {
  return FIRST_SHIP_STEP_MS + step * SHIP_STEP_INTERVAL_MS;
}

/** 最後の船がふくらみ切った後、白い光が海を渡る仕上げを始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return (
    getClearStepOffsetMs(Math.max(0, stepCount - 1)) +
    SHINE_DELAY_AFTER_LAST_STEP_MS
  );
}

function getCellDistance(size: number, left: number, right: number): number {
  const leftCenter = getCellCenter(size, left);
  const rightCenter = getCellCenter(size, right);
  return Math.hypot(leftCenter.x - rightCenter.x, leftCenter.y - rightCenter.y);
}

/** 最後に手を入れたマスに近い空白から、海に変わっていく。 */
export function getBlankClearOffsetMs(
  size: number,
  originCellIndex: number,
  cellIndex: number,
): number {
  return Math.round(
    getCellDistance(size, originCellIndex, cellIndex) *
      BLANK_SPREAD_MS_PER_CELL,
  );
}

/** 船の並びと同じ順の、動かす段。船のまわりの空白が先に海に変わる船から動かす。 */
export function getShipClearSteps(
  size: number,
  originCellIndex: number,
  ships: readonly (readonly number[])[],
): number[] {
  const nearestFirst = ships
    .map((cellIndices, shipIndex) => ({
      shipIndex,
      distance: Math.max(
        ...cellIndices.map((cellIndex) =>
          getCellDistance(size, originCellIndex, cellIndex),
        ),
      ),
    }))
    .sort((left, right) => left.distance - right.distance);
  return ships.map((_, shipIndex) =>
    getShipClearStep(
      nearestFirst.findIndex((ship) => ship.shipIndex === shipIndex),
      ships.length,
    ),
  );
}
