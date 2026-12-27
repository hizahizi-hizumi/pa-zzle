import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import {
  BODY_WIDTH,
  type BoardPoint,
  getBoardUnit,
  getShapeCellCenter,
} from "@/games/number-snake/ui/board/board-geometry";

/** 胴どうしが斜めに交わり、大きい数字の側が上を通る所。 */
export type SnakeCrossing = {
  /** 上を通る胴の、小さい方の数字。 */
  number: number;
  /** 下の胴との間を切り分ける縁の道。 */
  outlinePath: string;
  outlineWidth: number;
  /** 縁の上に描き直す、上を通る胴の道。 */
  facePath: string;
};

/** 1から最後の数字までつながった、1匹の蛇の胴。 */
export type CompletedSnake = {
  path: string;
  /** しっぽから数字の所までの、胴に沿った長さ。1から順に並ぶ。 */
  distances: readonly number[];
  /** 曲がり角で胴のまん中に数字を置く所の、マスの中心からのずれ。1から順に並ぶ。 */
  numberOffsets: readonly BoardPoint[];
  /** 描く順に並ぶ。 */
  crossings: readonly SnakeCrossing[];
};

/** 曲がり始めの、中心どうしの間に対する割合。 */
const BEND_START = 0.25;
const CROSSING_OUTLINE_UNITS = 1.5;
/**
 * 上を通る胴を描き直す範囲の、中心どうしの間に対する割合。
 * すぐ手前の胴は、下の胴から折り返してきて縁が掛かることがあるので、掛かる所まで描き直す。
 */
export const CROSSING_FACE_REACH = { before: 0.6, after: 0.75 } as const;
const CURVE_SAMPLE_COUNT = 8;

function mix(from: BoardPoint, to: BoardPoint, ratio: number): BoardPoint {
  return {
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio,
  };
}

function format({ x, y }: BoardPoint): string {
  return `${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`;
}

function getDistance(from: BoardPoint, to: BoardPoint): number {
  return Math.hypot(to.x - from.x, to.y - from.y);
}

type Bend = {
  start: BoardPoint;
  center: BoardPoint;
  end: BoardPoint;
  middle: BoardPoint;
};

function createBend(
  before: BoardPoint,
  center: BoardPoint,
  after: BoardPoint,
): Bend {
  const start = mix(center, before, BEND_START);
  const end = mix(center, after, BEND_START);
  return { start, center, end, middle: mix(mix(start, end, 0.5), center, 0.5) };
}

function describeBend({ start, center, end }: Bend): string {
  return `L${format(start)}Q${format(center)} ${format(end)}`;
}

function getCurvePoint({ start, center, end }: Bend, ratio: number) {
  return mix(mix(start, center, ratio), mix(center, end, ratio), ratio);
}

/** 曲がり始めからまん中までの長さ。まん中から曲がり終わりまでは `from` を 0.5 にする。 */
function getHalfBendLength(bend: Bend, from: 0 | 0.5): number {
  let length = 0;
  for (let index = 0; index < CURVE_SAMPLE_COUNT; index += 1) {
    const [start, end] = [index, index + 1].map((sample) =>
      getCurvePoint(bend, from + sample / CURVE_SAMPLE_COUNT / 2),
    ) as [BoardPoint, BoardPoint];
    length += getDistance(start, end);
  }
  return length;
}

function listCrossings(
  centers: readonly BoardPoint[],
  bends: ReadonlyMap<number, Bend>,
  outlineWidth: number,
): SnakeCrossing[] {
  const passedMiddles = new Set<string>();
  return centers.slice(0, -1).flatMap((from, index): SnakeCrossing[] => {
    const to = centers[index + 1];
    if (to === undefined || from.x === to.x || from.y === to.y) {
      return [];
    }
    const middle = format(mix(from, to, 0.5));
    const before = centers[index - 1];
    const bend = bends.get(index);
    // 先に通った胴と交わるのは3以上の数字なので、いつも手前の数字と曲がり角がある。
    if (!passedMiddles.has(middle) || before === undefined || !bend) {
      passedMiddles.add(middle);
      return [];
    }
    const outlineReach =
      (BODY_WIDTH / 2 + outlineWidth) / getDistance(from, to);
    return [
      {
        number: index + 1,
        outlinePath: `M${format(mix(from, to, 0.5 - outlineReach))}L${format(mix(from, to, 0.5 + outlineReach))}`,
        outlineWidth: BODY_WIDTH + outlineWidth * 2,
        facePath: `M${format(mix(from, before, CROSSING_FACE_REACH.before))}${describeBend(bend)}L${format(mix(from, to, CROSSING_FACE_REACH.after))}`,
      },
    ];
  });
}

/** `numbers` は、1から最後の数字までつながった盤面。 */
export function createCompletedSnake(
  size: number,
  numbers: NumberSnakeNumbers,
): CompletedSnake {
  const centers = numbers.map((_, index) =>
    getShapeCellCenter(size, numbers.indexOf(index + 1)),
  );
  const bends = new Map<number, Bend>();
  for (const [index, center] of centers.entries()) {
    const [before, after] = [centers[index - 1], centers[index + 1]];
    if (before && after) {
      bends.set(index, createBend(before, center, after));
    }
  }

  let path = "";
  let distance = 0;
  let previous = centers[0];
  const distances: number[] = [];
  for (const [index, center] of centers.entries()) {
    const bend = bends.get(index);
    distance += getDistance(previous ?? center, bend?.start ?? center);
    if (bend) {
      distance += getHalfBendLength(bend, 0);
      path += describeBend(bend);
    } else {
      path += `${index === 0 ? "M" : "L"}${format(center)}`;
    }
    distances.push(distance);
    if (bend) {
      distance += getHalfBendLength(bend, 0.5);
    }
    previous = bend?.end ?? center;
  }

  return {
    path,
    distances,
    numberOffsets: centers.map((center, index) => {
      const middle = bends.get(index)?.middle ?? center;
      return { x: middle.x - center.x, y: middle.y - center.y };
    }),
    crossings: listCrossings(
      centers,
      bends,
      getBoardUnit(size) * CROSSING_OUTLINE_UNITS,
    ),
  };
}
