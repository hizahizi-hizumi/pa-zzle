import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import type { TrialLoop } from "@/games/pearl-loop/ui/trial/trial-world";

const SAMPLE_COUNT = 360;

type OutlineSample = { point: BoardPoint; distance: number };

/** 輪を整える先の形。いちばん上から時計回りに、沿った長さで位置を引ける。 */
export type RingOutline = {
  length: number;
  getPoint: (distance: number) => BoardPoint;
};

/** `getOutlinePoint` は、いちばん上を 0 とする時計回りの角から点を返す。 */
export function createRingOutline(
  getOutlinePoint: (angle: number) => BoardPoint,
): RingOutline {
  const samples: OutlineSample[] = [];
  for (let index = 0; index <= SAMPLE_COUNT; index += 1) {
    const point = getOutlinePoint((index / SAMPLE_COUNT) * Math.PI * 2);
    const previous = samples.at(-1);
    samples.push({
      point,
      distance: previous
        ? previous.distance +
          Math.hypot(point.x - previous.point.x, point.y - previous.point.y)
        : 0,
    });
  }
  const length = samples.at(-1)?.distance ?? 0;

  function getPoint(distance: number): BoardPoint {
    const wrapped = ((distance % length) + length) % length;
    const nextIndex = samples.findIndex((sample) => sample.distance > wrapped);
    const next = samples[nextIndex];
    const previous = samples[nextIndex - 1];
    if (next === undefined || previous === undefined) {
      return samples[0]?.point ?? { x: 0, y: 0 };
    }
    const ratio =
      (wrapped - previous.distance) / (next.distance - previous.distance);
    return {
      x: previous.point.x + (next.point.x - previous.point.x) * ratio,
      y: previous.point.y + (next.point.y - previous.point.y) * ratio,
    };
  }

  return { length, getPoint };
}

function getTurningSign(points: readonly BoardPoint[]): 1 | -1 {
  const doubledArea = points.reduce(function addCross(sum, { x, y }, index) {
    const next = points[(index + 1) % points.length] ?? { x, y };
    return sum + x * next.y - next.x * y;
  }, 0);
  return doubledArea >= 0 ? 1 : -1;
}

/**
 * 真珠を同じ間隔に並べたときの、輪のマスごとの沿った長さ。`gap` は、いちばん上に真珠を置かずに空ける長さ。
 * どの真珠から並べ始めるかは、盤面からの動きがいちばん小さくなるように選ぶ。
 */
export function fitLoopToRing(
  { board, cells, points }: TrialLoop,
  outline: RingOutline,
  gap: number,
): number[] {
  const count = cells.length;
  const sign = getTurningSign(points);
  const pearlOrders = cells.flatMap((cell, order) =>
    board.pearls[cell] === null ? [] : [order],
  );
  const pearlCount = pearlOrders.length;
  const spacing = (outline.length - gap) / pearlCount;

  function arrangeFrom(first: number): number[] {
    const distances = new Array<number>(count).fill(0);
    for (let step = 0; step < pearlCount; step += 1) {
      const order = pearlOrders[(first + step) % pearlCount] ?? 0;
      const nextOrder = pearlOrders[(first + step + 1) % pearlCount] ?? 0;
      const cellCount = (nextOrder - order + count) % count || count;
      const start = (gap + spacing) / 2 + spacing * step;
      const reach = spacing + (step === pearlCount - 1 ? gap : 0);
      for (let offset = 0; offset < cellCount; offset += 1) {
        distances[(order + offset) % count] =
          sign * (start + (reach * offset) / cellCount);
      }
    }
    return distances;
  }

  function measureMove(distances: readonly number[]): number {
    return distances.reduce(function addMove(sum, distance, order) {
      const to = outline.getPoint(distance);
      const from = points[order] ?? to;
      return sum + (to.x - from.x) ** 2 + (to.y - from.y) ** 2;
    }, 0);
  }

  return pearlOrders
    .map((_, first) => arrangeFrom(first))
    .map((distances) => ({ distances, move: measureMove(distances) }))
    .reduce((nearest, candidate) =>
      candidate.move < nearest.move ? candidate : nearest,
    ).distances;
}

export function easeInOut(ratio: number): number {
  const clamped = Math.min(1, Math.max(0, ratio));
  return clamped * clamped * (3 - 2 * clamped);
}

export function mixPoints(
  from: readonly BoardPoint[],
  to: readonly BoardPoint[],
  ratio: number,
): BoardPoint[] {
  return from.map(function mixPoint(start, order) {
    const end = to[order] ?? start;
    return {
      x: start.x + (end.x - start.x) * ratio,
      y: start.y + (end.y - start.y) * ratio,
    };
  });
}

const STEP_MS = 1_000 / 60;
const PEARL_GAP = 0.76;
const SEPARATION_ROUNDS = 10;
const HOMING = 0.14;

/**
 * 真珠どうしが重ならないように、互いに押しのけながら `getTargets` を追う動き。
 * 真珠の無いマスは、輪をたどった前後の真珠の押された分に合わせてずらす。
 */
export function createCrowdMotion(
  { board, cells, points }: TrialLoop,
  getTargets: (elapsedMs: number) => readonly BoardPoint[],
  durationMs: number,
): (elapsedMs: number) => readonly BoardPoint[] {
  const pearlOrders = cells.flatMap((cell, order) =>
    board.pearls[cell] === null ? [] : [order],
  );
  const pearlCount = pearlOrders.length;

  function shiftBetweenPearls(
    targets: readonly BoardPoint[],
    pearls: readonly BoardPoint[],
  ): BoardPoint[] {
    const shifted = [...targets];
    for (const [index, order] of pearlOrders.entries()) {
      const nextIndex = (index + 1) % pearlCount;
      const nextOrder = pearlOrders[nextIndex] ?? order;
      const span = (nextOrder - order + cells.length) % cells.length || 1;
      const shift = getShift(targets, pearls, index);
      const nextShift = getShift(targets, pearls, nextIndex);
      for (let offset = 0; offset < span; offset += 1) {
        const at = (order + offset) % cells.length;
        const target = targets[at] ?? { x: 0, y: 0 };
        const ratio = offset / span;
        shifted[at] = {
          x: target.x + shift.x + (nextShift.x - shift.x) * ratio,
          y: target.y + shift.y + (nextShift.y - shift.y) * ratio,
        };
      }
    }
    return shifted;
  }

  function getShift(
    targets: readonly BoardPoint[],
    pearls: readonly BoardPoint[],
    index: number,
  ): BoardPoint {
    const target = targets[pearlOrders[index] ?? 0] ?? { x: 0, y: 0 };
    const pearl = pearls[index] ?? target;
    return { x: pearl.x - target.x, y: pearl.y - target.y };
  }

  function separate(pearls: BoardPoint[]) {
    for (let round = 0; round < SEPARATION_ROUNDS; round += 1) {
      for (const [index, one] of pearls.entries()) {
        for (const other of pearls.slice(index + 1)) {
          const x = other.x - one.x;
          const y = other.y - one.y;
          const distance = Math.hypot(x, y) || 0.001;
          const push = Math.max(0, PEARL_GAP - distance) / 2 / distance;
          one.x -= x * push;
          one.y -= y * push;
          other.x += x * push;
          other.y += y * push;
        }
      }
    }
  }

  const frames: BoardPoint[][] = [];
  const pearls = pearlOrders.map((order) => ({
    ...(points[order] ?? { x: 0, y: 0 }),
  }));
  let previous: readonly BoardPoint[] = points;
  for (let elapsed = 0; elapsed <= durationMs; elapsed += STEP_MS) {
    const targets = getTargets(elapsed);
    for (const [index, pearl] of pearls.entries()) {
      const order = pearlOrders[index] ?? 0;
      const to = targets[order] ?? pearl;
      const from = previous[order] ?? to;
      pearl.x += to.x - from.x;
      pearl.y += to.y - from.y;
      pearl.x += (to.x - pearl.x) * HOMING;
      pearl.y += (to.y - pearl.y) * HOMING;
    }
    separate(pearls);
    frames.push(shiftBetweenPearls(targets, pearls));
    previous = targets;
  }

  return function getPoints(elapsedMs) {
    const position = Math.min(frames.length - 1, elapsedMs / STEP_MS);
    const from = frames[Math.floor(position)] ?? points;
    const to = frames[Math.ceil(position)] ?? from;
    return mixPoints(from, to, position - Math.floor(position));
  };
}
