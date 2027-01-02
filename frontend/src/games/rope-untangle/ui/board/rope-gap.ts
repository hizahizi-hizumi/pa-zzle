import {
  getDirection,
  getDistance,
  getRopeCurvePoint,
  ROPE_UNTANGLE_ROPE_GAP,
  ROPE_UNTANGLE_ROPE_WIDTH,
  type RopeCurve,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";

/** 上のロープ1本が、下のロープを切り取る太さ。 */
export const ROPE_CUT_WIDTH =
  ROPE_UNTANGLE_ROPE_WIDTH + ROPE_UNTANGLE_ROPE_GAP * 2;

/** 2本の上のロープの間に見える長さがこれより短い切れ端は、汚れに見え、どちらへ続くかも読めない。 */
const SHORTEST_STRAND_LENGTH = ROPE_UNTANGLE_ROPE_WIDTH;

const LOWER_STEP_COUNT = 60;
const UPPER_SEGMENT_COUNT = 16;
/** 切り取った境目に、にじんだ縁を残さないよう、隠す所を両側へ広げる割合。長いロープでも1画素ほどになる。 */
const STRAND_MARGIN = 0.004;
/** 真ん中の線がこれより浅い点では、縁の線も上のロープに隠れない。 */
const CLEAR_DEPTH = -20;

export type UpperRope = { id: number; curve: RopeCurve };

/** 下のロープの一部。どちらも、ロープの `from` で 0、`to` で 1。 */
type RopeSection = { start: number; end: number };

/** となり合う2本の上のロープに挟まれて見える所。 */
export type RopeStrand = RopeSection & {
  /** 挟む2本が同じなら、ロープが動いても変わらない。 */
  key: string;
  /** 短くて切れ端に見える。 */
  isScrap: boolean;
};

/** 上のロープに隠れる所。下のロープの真ん中の線と、両方の縁の線で測る。 */
type RopeCover = {
  id: number;
  middle: RopeSection;
  edges: readonly (RopeSection | null)[];
};

function divideCurve(curve: RopeCurve, count: number): RopeUntanglePoint[] {
  return Array.from({ length: count + 1 }, (_, step) =>
    getRopeCurvePoint(curve, step / count),
  );
}

function shiftLine(
  points: readonly RopeUntanglePoint[],
  distance: number,
): RopeUntanglePoint[] {
  return points.map(({ x, y }, step) => {
    const along = getDirection(
      points[Math.max(0, step - 1)]!,
      points[Math.min(points.length - 1, step + 1)]!,
    );
    return { x: x - along.y * distance, y: y + along.x * distance };
  });
}

/** 上のロープの切り取る帯の縁から、どれだけ内側にあるか。見える点では負になる。 */
function measureDepth(
  { x, y }: RopeUntanglePoint,
  upper: readonly RopeUntanglePoint[],
): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let step = 0; step + 1 < upper.length; step += 1) {
    const from = upper[step]!;
    const to = upper[step + 1]!;
    const alongX = to.x - from.x;
    const alongY = to.y - from.y;
    const share = Math.min(
      1,
      Math.max(
        0,
        ((x - from.x) * alongX + (y - from.y) * alongY) /
          (alongX ** 2 + alongY ** 2 || 1),
      ),
    );
    nearest = Math.min(
      nearest,
      (x - from.x - alongX * share) ** 2 + (y - from.y - alongY * share) ** 2,
    );
  }
  return ROPE_CUT_WIDTH / 2 - Math.sqrt(nearest);
}

function findHiddenSection(depths: readonly number[]): RopeSection | null {
  const first = depths.findIndex((depth) => depth > 0);
  if (first === -1) {
    return null;
  }
  const last = depths.findLastIndex((depth) => depth > 0);
  /** 隠れる点と、その隣の見える点の間で、深さが 0 になる所。隣が無ければ、ロープの端。 */
  function locateBorder(hidden: number, visible: number): number {
    const depth = depths[hidden]!;
    const visibleDepth = depths[visible];
    const step =
      visibleDepth === undefined
        ? hidden
        : hidden + ((visible - hidden) * depth) / (depth - visibleDepth);
    return step / LOWER_STEP_COUNT;
  }
  return {
    start: locateBorder(first, first - 1),
    end: locateBorder(last, last + 1),
  };
}

function findCover(
  middleLine: readonly RopeUntanglePoint[],
  edgeLines: readonly (readonly RopeUntanglePoint[])[],
  { id, curve }: UpperRope,
): RopeCover | null {
  const upper = divideCurve(curve, UPPER_SEGMENT_COUNT);
  const middleDepths = middleLine.map((point) => measureDepth(point, upper));
  const middle = findHiddenSection(middleDepths);
  if (middle === null) {
    return null;
  }
  const edges = edgeLines.map((line) =>
    findHiddenSection(
      line.map((point, step) => {
        const middleDepth = middleDepths[step]!;
        return middleDepth < CLEAR_DEPTH
          ? middleDepth
          : measureDepth(point, upper);
      }),
    ),
  );
  return { id, middle, edges };
}

/** 2本の間で、下のロープが見える所。2本の上のロープが下のロープの上で交わると、両方の縁に分かれて見える。 */
function findStrandBetween(
  previous: RopeCover,
  next: RopeCover,
): RopeSection | null {
  const gaps = [previous.middle, ...previous.edges].flatMap((one, line) => {
    const other = [next.middle, ...next.edges][line];
    return one && other
      ? {
          start: Math.min(one.end, other.end),
          end: Math.max(one.start, other.start),
        }
      : [];
  });
  return gaps.some(({ start, end }) => start < end)
    ? {
        start: Math.min(...gaps.map(({ start }) => start)) - STRAND_MARGIN,
        end: Math.max(...gaps.map(({ end }) => end)) + STRAND_MARGIN,
      }
    : null;
}

function isScrapBetween(
  lower: RopeCurve,
  previous: RopeCover,
  next: RopeCover,
): boolean {
  const from = previous.middle.end;
  const to = next.middle.start;
  return (
    from >= to ||
    getDistance(getRopeCurvePoint(lower, from), getRopeCurvePoint(lower, to)) <
      SHORTEST_STRAND_LENGTH
  );
}

/** 下のロープの、2本の上のロープに挟まれて見える所の全部。 */
export function listRopeStrands(
  lower: RopeCurve,
  uppers: readonly UpperRope[],
): RopeStrand[] {
  if (uppers.length < 2) {
    return [];
  }
  const middleLine = divideCurve(lower, LOWER_STEP_COUNT);
  const edgeLines = [-1, 1].map((side) =>
    shiftLine(middleLine, (side * ROPE_UNTANGLE_ROPE_WIDTH) / 2),
  );
  const covers = uppers
    .flatMap((upper) => findCover(middleLine, edgeLines, upper) ?? [])
    .toSorted((one, other) => one.middle.start - other.middle.start);

  return covers.slice(1).flatMap((next, index): RopeStrand[] => {
    const previous = covers
      .slice(0, index + 1)
      .reduce((last, cover) =>
        cover.middle.end > last.middle.end ? cover : last,
      );
    const strand = findStrandBetween(previous, next);
    return strand === null
      ? []
      : [
          {
            ...strand,
            key: [previous.id, next.id].toSorted((a, b) => a - b).join("-"),
            isScrap: isScrapBetween(lower, previous, next),
          },
        ];
  });
}
