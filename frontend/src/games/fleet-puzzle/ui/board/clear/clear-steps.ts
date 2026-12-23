import {
  type BoardPoint,
  getCellCenter,
} from "@/games/fleet-puzzle/ui/board/board-geometry";

const MAXIMUM_CLEAR_STEP_COUNT = 4;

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

/** `offsetMs` に、霧の切れ間の縁が中心から `radius` マス離れた所へ届く。 */
export type MistOpeningFrame = { offsetMs: number; radius: number };

export type ClearPlan = {
  /** 船の並びと同じ順の、揺らす段。 */
  shipSteps: readonly number[];
  openingFrames: readonly MistOpeningFrame[];
};

function getDistance(left: BoardPoint, right: BoardPoint): number {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

/**
 * 最後に手を入れたマスから霧の切れ間を広げ、近い船から段ごとに揺らす時間割り。
 * 切れ間はほぼ同じ速さで広げ、どの船も、縁が通り過ぎてから揺れるようにする。
 */
export function planClear(
  size: number,
  originCellIndex: number,
  ships: readonly (readonly number[])[],
): ClearPlan {
  const origin = getCellCenter(size, originCellIndex);
  const reaches = ships.map(
    (cellIndices) =>
      Math.max(
        ...cellIndices.map((cellIndex) =>
          getDistance(origin, getCellCenter(size, cellIndex)),
        ),
      ) + 0.5,
  );
  const nearestFirst = reaches
    .map((reach, shipIndex) => ({ reach, shipIndex }))
    .sort((left, right) => left.reach - right.reach);
  const shipSteps = reaches.map((_, shipIndex) =>
    getShipClearStep(
      nearestFirst.findIndex((ship) => ship.shipIndex === shipIndex),
      ships.length,
    ),
  );

  const finalRadius = Math.max(
    ...[0, size].flatMap((x) =>
      [0, size].map((y) => getDistance(origin, { x, y })),
    ),
  );
  const lastStep = getClearStepCount(ships.length) - 1;
  const lastOffsetMs = getClearStepOffsetMs(lastStep);
  const stepFrames = Array.from({ length: lastStep + 1 }, (_, step) => {
    const offsetMs = getClearStepOffsetMs(step);
    const passedReaches = reaches.filter(
      (_, shipIndex) => (shipSteps[shipIndex] ?? 0) <= step,
    );
    return {
      offsetMs,
      radius: Math.max(
        (finalRadius * offsetMs) / lastOffsetMs,
        ...passedReaches,
      ),
    };
  });
  return {
    shipSteps,
    openingFrames: [{ offsetMs: 0, radius: 0 }, ...stepFrames],
  };
}

/** 霧の切れ間の縁が、そのマスを通り過ぎる時刻。 */
export function getMistPassingMs(
  size: number,
  originCellIndex: number,
  frames: readonly MistOpeningFrame[],
  cellIndex: number,
): number {
  const distance = getDistance(
    getCellCenter(size, originCellIndex),
    getCellCenter(size, cellIndex),
  );
  const nextIndex = frames.findIndex(({ radius }) => radius >= distance);
  const next = frames[nextIndex];
  const previous = frames[nextIndex - 1];
  if (!next || !previous) {
    return next?.offsetMs ?? frames.at(-1)?.offsetMs ?? 0;
  }
  const ratio = (distance - previous.radius) / (next.radius - previous.radius);
  return Math.round(
    previous.offsetMs + ratio * (next.offsetMs - previous.offsetMs),
  );
}
