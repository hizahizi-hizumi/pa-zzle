import type { PearlLoopGrid } from "@/games/pearl-loop/puzzle/grid";
import {
  type BoardPoint,
  getCellCenter,
} from "@/games/pearl-loop/ui/board/board-geometry";

/** 盤の端から、首飾りの糸までの長さ。 */
const NECKLACE_INSET = 0.5;

/** 首にかけたように、上を狭く下を広くする割合。 */
const NECKLACE_TAPER = 0.14;

/** となり合う真珠の中心どうしを、輪が足りる限り空ける長さ。 */
const PEARL_SPACING = 0.86;

const OUTLINE_SAMPLE_COUNT = 360;
const TURN_CANDIDATE_COUNT = 90;

/** 輪郭の点と、いちばん上から時計回りに測ったそこまでの長さ。 */
type OutlineSample = { point: BoardPoint; distance: number };

function listOutlineSamples({ columns, rows }: PearlLoopGrid): OutlineSample[] {
  const samples: OutlineSample[] = [];
  for (let index = 0; index <= OUTLINE_SAMPLE_COUNT; index += 1) {
    const angle = (index / OUTLINE_SAMPLE_COUNT) * Math.PI * 2;
    const width = Math.sin(angle) * (1 - NECKLACE_TAPER * Math.cos(angle));
    const point = {
      x: columns / 2 + (columns / 2 - NECKLACE_INSET) * width,
      y: rows / 2 - (rows / 2 - NECKLACE_INSET) * Math.cos(angle),
    };
    const previous = samples.at(-1);
    samples.push({
      point,
      distance: previous
        ? previous.distance +
          Math.hypot(point.x - previous.point.x, point.y - previous.point.y)
        : 0,
    });
  }
  return samples;
}

function findOutlinePoint(
  samples: readonly OutlineSample[],
  distance: number,
): BoardPoint {
  const length = samples.at(-1)?.distance ?? 0;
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

/** 画面で時計回りにたどる輪なら 1、反時計回りなら -1。 */
function getTurningSign(points: readonly BoardPoint[]): 1 | -1 {
  const doubledArea = points.reduce(function addCross(sum, { x, y }, index) {
    const next = points[(index + 1) % points.length] ?? { x, y };
    return sum + x * next.y - next.x * y;
  }, 0);
  return doubledArea >= 0 ? 1 : -1;
}

/**
 * 輪のマスごとに、最初の真珠から輪郭に沿って測った長さ。
 * 真珠の間は `PEARL_SPACING` だけ空けた上で、残りを、間にある糸の長さに合わせて配る。
 */
function listDistancesAlongNecklace(
  isPearlByOrder: readonly boolean[],
  length: number,
): number[] {
  const firstPearl = Math.max(0, isPearlByOrder.indexOf(true));
  const cellCount = isPearlByOrder.length;
  const pearlSteps = isPearlByOrder.flatMap((_, step) =>
    step === 0 || isPearlByOrder[(firstPearl + step) % cellCount] ? [step] : [],
  );
  const spacing = Math.min(PEARL_SPACING, length / pearlSteps.length);
  const plainCellCount = cellCount - pearlSteps.length;
  const lengthPerPlainCell =
    plainCellCount === 0
      ? 0
      : (length - spacing * pearlSteps.length) / plainCellCount;

  const distances = new Array<number>(cellCount).fill(0);
  let pearlDistance = 0;
  for (const [order, pearlStep] of pearlSteps.entries()) {
    const stepCount = (pearlSteps[order + 1] ?? cellCount) - pearlStep;
    const gap = spacing + lengthPerPlainCell * (stepCount - 1);
    for (let offset = 0; offset < stepCount; offset += 1) {
      distances[(firstPearl + pearlStep + offset) % cellCount] =
        pearlDistance + (gap * offset) / stepCount;
    }
    pearlDistance += gap;
  }
  return distances;
}

/** 完成した輪を首飾りの形に整えたときの、`loopCells` のマスごとの位置。盤面からの動きがいちばん小さくなる向きに回す。 */
export function getNecklacePoints(
  grid: PearlLoopGrid,
  loopCells: readonly number[],
  isPearl: (cell: number) => boolean,
): BoardPoint[] {
  const centers = loopCells.map((cell) => getCellCenter(grid, cell));
  const samples = listOutlineSamples(grid);
  const length = samples.at(-1)?.distance ?? 0;
  const sign = getTurningSign(centers);
  const distances = listDistancesAlongNecklace(loopCells.map(isPearl), length);

  function placeAt(turn: number): BoardPoint[] {
    return distances.map((distance) =>
      findOutlinePoint(samples, turn * length + sign * distance),
    );
  }

  function measureMove(points: readonly BoardPoint[]): number {
    return points.reduce(function addMove(sum, { x, y }, order) {
      const center = centers[order] ?? { x, y };
      return sum + (x - center.x) ** 2 + (y - center.y) ** 2;
    }, 0);
  }

  return Array.from({ length: TURN_CANDIDATE_COUNT }, (_, index) =>
    placeAt(index / TURN_CANDIDATE_COUNT),
  ).reduce((nearest, points) =>
    measureMove(points) < measureMove(nearest) ? points : nearest,
  );
}
