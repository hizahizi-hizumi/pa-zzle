import {
  getSurfaceY,
  TUBE_MOUTH_Y,
  type TubeGeometry,
  type TubePoint,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type Polygon = readonly TubePoint[];

const BOTTOM_ARC_SEGMENTS = 16;
const SEARCH_STEPS = 30;

const interiorByGeometry = new WeakMap<TubeGeometry, Polygon>();

/** 口の縁から底までの、液が入る所の形。 */
function getTubeInterior(geometry: TubeGeometry): Polygon {
  const known = interiorByGeometry.get(geometry);
  if (known) {
    return known;
  }
  const { left, right } = geometry.inner;
  const radius = (right - left) / 2;
  const arc = Array.from(
    { length: BOTTOM_ARC_SEGMENTS + 1 },
    (_, index): TubePoint => {
      const angle = (Math.PI * index) / BOTTOM_ARC_SEGMENTS;
      return [
        left + radius + radius * Math.cos(angle),
        geometry.bottomArcTop + radius * Math.sin(angle),
      ];
    },
  );
  const interior = [
    [left, TUBE_MOUTH_Y] as const,
    [right, TUBE_MOUTH_Y] as const,
    ...arc,
  ];
  interiorByGeometry.set(geometry, interior);
  return interior;
}

function getDown(tiltDeg: number): TubePoint {
  const radian = (tiltDeg * Math.PI) / 180;
  return [Math.sin(radian), Math.cos(radian)];
}

function depthOf([x, y]: TubePoint, down: TubePoint): number {
  return x * down[0] + y * down[1];
}

function clipByLevel(
  polygon: Polygon,
  down: TubePoint,
  level: number,
  keepDeeper: boolean,
): Polygon {
  const result: TubePoint[] = [];
  polygon.forEach((current, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? current;
    const currentDepth = depthOf(current, down) - level;
    const nextDepth = depthOf(next, down) - level;
    const currentInside = keepDeeper ? currentDepth >= 0 : currentDepth <= 0;
    const nextInside = keepDeeper ? nextDepth >= 0 : nextDepth <= 0;
    if (currentInside) {
      result.push(current);
    }
    if (currentInside !== nextInside) {
      const ratio = currentDepth / (currentDepth - nextDepth);
      result.push([
        current[0] + (next[0] - current[0]) * ratio,
        current[1] + (next[1] - current[1]) * ratio,
      ]);
    }
  });
  return result;
}

function areaOf(polygon: Polygon): number {
  let sum = 0;
  polygon.forEach((current, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? current;
    sum += current[0] * next[1] - next[0] * current[1];
  });
  return Math.abs(sum) / 2;
}

const UPRIGHT_DOWN: TubePoint = [0, 1];

function getVolume(geometry: TubeGeometry, slots: number): number {
  return areaOf(
    clipByLevel(
      getTubeInterior(geometry),
      UPRIGHT_DOWN,
      getSurfaceY(geometry, slots),
      true,
    ),
  );
}

function getLevel(
  geometry: TubeGeometry,
  down: TubePoint,
  slots: number,
): number {
  const interior = getTubeInterior(geometry);
  const target = getVolume(geometry, slots);
  const depths = interior.map((point) => depthOf(point, down));
  let shallow = Math.min(...depths);
  let deep = Math.max(...depths);
  for (let step = 0; step < SEARCH_STEPS; step += 1) {
    const middle = (shallow + deep) / 2;
    if (areaOf(clipByLevel(interior, down, middle, true)) > target) {
      shallow = middle;
    } else {
      deep = middle;
    }
  }
  return (shallow + deep) / 2;
}

/** 傾けた試験管の液面の、横の位置 `x` での高さ。 */
export function getTiltedSurfaceY(
  geometry: TubeGeometry,
  slots: number,
  tiltDeg: number,
  x: number,
): number {
  const [downX, downY] = getDown(tiltDeg);
  return (getLevel(geometry, [downX, downY], slots) - x * downX) / downY;
}

export type TiltedLiquidRun = {
  colorIndex: number;
  fromSlot: number;
  toSlot: number;
};

export type TiltedLiquidLayer = {
  colorIndex: number;
  points: Polygon;
};

/** 試験管のローカル座標で、回転は CSS の rotate と同じ。 */
export function getTiltedLiquid(
  geometry: TubeGeometry,
  runs: readonly TiltedLiquidRun[],
  amount: number,
  tiltDeg: number,
  /** 下の層を、上の層の裏へ重ねる深さ。上の層を後から描く。 */
  layerOverlap = 0,
): readonly TiltedLiquidLayer[] {
  const interior = getTubeInterior(geometry);
  const down = getDown(tiltDeg);
  const levelCache = new Map<number, number>();
  function levelOf(slots: number): number {
    const cached = levelCache.get(slots);
    if (cached !== undefined) {
      return cached;
    }
    const level = getLevel(geometry, down, slots);
    levelCache.set(slots, level);
    return level;
  }

  const layers: TiltedLiquidLayer[] = [];
  for (const run of runs) {
    const toSlot = Math.min(run.toSlot, amount);
    // 描画側が runs の添字で参照するので、空になった層も残す。
    if (toSlot <= run.fromSlot) {
      layers.push({ colorIndex: run.colorIndex, points: [] });
      continue;
    }
    const shallowLevel =
      toSlot >= amount
        ? levelOf(amount)
        : Math.max(levelOf(amount), levelOf(toSlot) - layerOverlap);
    const points = clipByLevel(
      clipByLevel(interior, down, shallowLevel, true),
      down,
      levelOf(run.fromSlot),
      false,
    );
    layers.push({ colorIndex: run.colorIndex, points });
  }

  return layers;
}

function getCentroid(polygon: Polygon): TubePoint {
  let doubledArea = 0;
  let sumX = 0;
  let sumY = 0;
  polygon.forEach((current, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? current;
    const cross = current[0] * next[1] - next[0] * current[1];
    doubledArea += cross;
    sumX += (current[0] + next[0]) * cross;
    sumY += (current[1] + next[1]) * cross;
  });
  return [sumX / (3 * doubledArea), sumY / (3 * doubledArea)];
}

/** 傾けた試験管の、段ごとの液の真ん中。 */
export function getTiltedMarkCenters(
  geometry: TubeGeometry,
  slotCount: number,
  tiltDeg: number,
): readonly TubePoint[] {
  const slots = Array.from({ length: slotCount }, (_, slot) => ({
    colorIndex: slot,
    fromSlot: slot,
    toSlot: slot + 1,
  }));
  return getTiltedLiquid(geometry, slots, slotCount, tiltDeg).map(
    ({ points }) => getCentroid(points),
  );
}

export function getTiltedLiquidRuns(
  contents: readonly number[],
): TiltedLiquidRun[] {
  const runs: TiltedLiquidRun[] = [];
  contents.forEach((colorIndex, slotIndex) => {
    const last = runs[runs.length - 1];
    if (last && last.colorIndex === colorIndex) {
      last.toSlot = slotIndex + 1;
      return;
    }
    runs.push({ colorIndex, fromSlot: slotIndex, toSlot: slotIndex + 1 });
  });
  return runs;
}

export const _private = { getVolume, areaOf };
