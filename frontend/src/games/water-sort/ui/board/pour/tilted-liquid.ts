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

function getRetainedVolume(geometry: TubeGeometry, tiltDeg: number): number {
  const down = getDown(tiltDeg);
  const lip: TubePoint = [geometry.inner.right, TUBE_MOUTH_Y];
  return areaOf(
    clipByLevel(getTubeInterior(geometry), down, depthOf(lip, down), true),
  );
}

export function getLipReachingTiltDeg(
  geometry: TubeGeometry,
  slots: number,
): number {
  const target = getVolume(geometry, slots);
  let low = 0;
  let high = 90;
  if (getRetainedVolume(geometry, low) <= target) {
    return low;
  }
  for (let step = 0; step < SEARCH_STEPS; step += 1) {
    const middle = (low + high) / 2;
    if (getRetainedVolume(geometry, middle) > target) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return (low + high) / 2;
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
  /** 薄くなった液面の層の色を口元まで保つために、下の層の描画面積を借りる深さ。 */
  outflowDepth = 0,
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

  const surfaceLevel = amount > 0 ? levelOf(amount) : null;
  function boundaryLevelOf(slots: number): number {
    const level = levelOf(slots);
    return surfaceLevel === null || slots <= 0
      ? level
      : Math.max(level, surfaceLevel + outflowDepth);
  }

  const layers: TiltedLiquidLayer[] = [];
  for (const run of runs) {
    const toSlot = Math.min(run.toSlot, amount);
    // 描画側が runs の添字で参照するので、空になった層も残す。
    if (toSlot <= run.fromSlot) {
      layers.push({ colorIndex: run.colorIndex, points: [] });
      continue;
    }
    const deepLevel = boundaryLevelOf(run.fromSlot);
    const shallowLevel =
      toSlot >= amount
        ? levelOf(amount)
        : Math.max(levelOf(amount), boundaryLevelOf(toSlot) - layerOverlap);
    if (shallowLevel >= deepLevel) {
      layers.push({ colorIndex: run.colorIndex, points: [] });
      continue;
    }
    const points = clipByLevel(
      clipByLevel(interior, down, shallowLevel, true),
      down,
      deepLevel,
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

/** 1段の量に対するこの割合から、印を元の大きさで見せる。 */
const FULL_SIZE_MARK_RATIO = 0.5;

/** 液の量に合わせた、印の大きさの倍率。液が減るときと増えるときに、印を切らずに小さくする。 */
export function getMarkScale(filledRatio: number): number {
  return Math.min(1, Math.max(0, filledRatio) / FULL_SIZE_MARK_RATIO);
}

/** 傾けるほど薄くなる液の帯から印がはみ出さないようにしつつ、形が読める大きさを残す。 */
const MIN_TILTED_MARK_SCALE = 0.72;
const TILTED_MARK_SCALE_PER_THICKNESS = 1.8;

function getTiltedMarkScale(tiltDeg: number): number {
  const thicknessRatio = Math.cos((tiltDeg * Math.PI) / 180);
  return Math.min(
    1,
    Math.max(
      MIN_TILTED_MARK_SCALE,
      thicknessRatio * TILTED_MARK_SCALE_PER_THICKNESS,
    ),
  );
}

export type TiltedMark = { center: TubePoint; scale: number };

/** 傾けた試験管の、段ごとの液の真ん中に置く印。注ぎ終えた段は null。 */
export function getTiltedMarks(
  geometry: TubeGeometry,
  slotCount: number,
  amount: number,
  tiltDeg: number,
): readonly (TiltedMark | null)[] {
  const slots = Array.from({ length: slotCount }, (_, slot) => ({
    colorIndex: slot,
    fromSlot: slot,
    toSlot: slot + 1,
  }));
  return getTiltedLiquid(geometry, slots, amount, tiltDeg).map(
    ({ points }, slot) =>
      points.length < 3 || areaOf(points) === 0
        ? null
        : {
            center: getCentroid(points),
            scale: getMarkScale(amount - slot) * getTiltedMarkScale(tiltDeg),
          },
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
