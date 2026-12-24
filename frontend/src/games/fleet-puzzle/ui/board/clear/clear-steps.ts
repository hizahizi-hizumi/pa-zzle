const MAXIMUM_CLEAR_STEP_COUNT = 4;

const MIST_SPREAD_MS_PER_CELL = 55;
const FIRST_SHIP_STEP_MS = 420;
const SHIP_STEP_INTERVAL_MS = 200;
const SUNLIGHT_DELAY_AFTER_LAST_STEP_MS = 260;

/** 船は最大11隻になるので、1隻ずつではなく数段にまとめて揺らす。 */
export function getClearStepCount(shipCount: number): number {
  return Math.min(MAXIMUM_CLEAR_STEP_COUNT, shipCount);
}

export function getShipClearStep(order: number, shipCount: number): number {
  return Math.floor((order * getClearStepCount(shipCount)) / shipCount);
}

export function getClearStepOffsetMs(step: number): number {
  return FIRST_SHIP_STEP_MS + step * SHIP_STEP_INTERVAL_MS;
}

/** 最後の船が波に持ち上がり切った後、朝日が海を渡る仕上げを始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return (
    getClearStepOffsetMs(Math.max(0, stepCount - 1)) +
    SUNLIGHT_DELAY_AFTER_LAST_STEP_MS
  );
}

/** 最後に手を入れたマスから、霧が輪になって晴れていく。 */
export function getMistClearOffsetMs(
  size: number,
  originCellIndex: number,
  cellIndex: number,
): number {
  const rowDistance =
    Math.floor(cellIndex / size) - Math.floor(originCellIndex / size);
  const columnDistance = (cellIndex % size) - (originCellIndex % size);
  return Math.round(
    Math.hypot(rowDistance, columnDistance) * MIST_SPREAD_MS_PER_CELL,
  );
}
