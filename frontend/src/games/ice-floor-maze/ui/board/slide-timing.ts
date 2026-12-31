const SLIDE_BASE_MS = 180;
const SLIDE_PER_CELL_MS = 40;
const SLIDE_MAX_MS = 640;

/** 氷の上をほぼ同じ速さで滑り、滑り出しと止まり際だけをゆるめる。始めと終わりのゆるめ方は同じにする。 */
const SLIDE_CURVE = { x: 0.35, y: 0.1 } as const;
export const ICE_FLOOR_MAZE_SLIDE_EASING = `cubic-bezier(${SLIDE_CURVE.x}, ${SLIDE_CURVE.y}, ${1 - SLIDE_CURVE.x}, ${1 - SLIDE_CURVE.y})`;

function getSlideCurveCoordinate(first: number, t: number): number {
  return (
    3 * (1 - t) ** 2 * t * first + 3 * (1 - t) * t ** 2 * (1 - first) + t ** 3
  );
}

export function getIceFloorMazeSlideDurationMs(distance: number): number {
  return Math.min(SLIDE_MAX_MS, SLIDE_BASE_MS + SLIDE_PER_CELL_MS * distance);
}

/** `distance` マスの滑りで、`cells` マス進んだ時刻。 */
export function getIceFloorMazeSlideProgressMs(
  distance: number,
  cells: number,
): number {
  const target = cells / distance;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 20; step += 1) {
    const middle = (low + high) / 2;
    if (getSlideCurveCoordinate(SLIDE_CURVE.y, middle) < target) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return Math.round(
    getIceFloorMazeSlideDurationMs(distance) *
      getSlideCurveCoordinate(SLIDE_CURVE.x, (low + high) / 2),
  );
}

export function getIceFloorMazeSnowPushDelayMs({
  path,
}: {
  path: readonly number[];
}): number {
  return getIceFloorMazeSlideProgressMs(path.length, path.length - 1);
}
