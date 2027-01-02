import type { RopeUntangleRope } from "@/games/rope-untangle/puzzle/board";
import {
  findHoleNear,
  getDistance,
  getHolePoints,
  getRopeControlPoint,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { doRopesCross } from "@/games/rope-untangle/puzzle/rules";

const curveSegmentCount = 30;

function traceRope(
  points: readonly RopeUntanglePoint[],
  { holes }: RopeUntangleRope,
): RopeUntanglePoint[] {
  const from = points[holes[0]]!;
  const to = points[holes[1]]!;
  const control = getRopeControlPoint(from, to);
  return Array.from({ length: curveSegmentCount + 1 }, (_, index) => {
    const t = index / curveSegmentCount;
    function blend(start: number, middle: number, end: number): number {
      return (1 - t) ** 2 * start + 2 * t * (1 - t) * middle + t ** 2 * end;
    }
    return {
      x: blend(from.x, control.x, to.x),
      y: blend(from.y, control.y, to.y),
    };
  });
}

function getSide(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
  point: RopeUntanglePoint,
): boolean {
  return (
    (to.x - from.x) * (point.y - from.y) > (to.y - from.y) * (point.x - from.x)
  );
}

function countLineCrossings(
  line: readonly RopeUntanglePoint[],
  otherLine: readonly RopeUntanglePoint[],
): number {
  let count = 0;
  for (let index = 1; index < line.length; index += 1) {
    const start = line[index - 1]!;
    const end = line[index]!;
    for (let other = 1; other < otherLine.length; other += 1) {
      const otherStart = otherLine[other - 1]!;
      const otherEnd = otherLine[other]!;
      if (
        getSide(start, end, otherStart) !== getSide(start, end, otherEnd) &&
        getSide(otherStart, otherEnd, start) !==
          getSide(otherStart, otherEnd, end)
      ) {
        count += 1;
      }
    }
  }
  return count;
}

describe("getHolePoints", () => {
  test("穴を、盤の真上のすぐ右から時計回りに、縁に沿って同じ間隔で置くこと", () => {
    const points = getHolePoints(15);

    const spacings = points.map((point, hole) =>
      getDistance(point, points[(hole + 1) % points.length]!),
    );

    expect(points[0]!.x).toBeGreaterThan(ROPE_UNTANGLE_BOARD_WIDTH / 2);
    expect(points[0]!.y).toBeLessThan(ROPE_UNTANGLE_BOARD_HEIGHT / 4);
    expect(points[1]!.x).toBeGreaterThan(points[0]!.x);
    expect(Math.max(...spacings) - Math.min(...spacings)).toBeLessThan(2);
  });
});

describe("ロープの線", () => {
  test.each([10, 12, 13, 14, 15])(
    "穴%iの盤のどの2本も、端が互い違いのときだけ1回交わり、ほかのときは交わらないこと",
    (holeCount) => {
      const points = getHolePoints(holeCount);
      const ropes = points.flatMap((_, first) =>
        points.slice(first + 1).map(
          (__, offset): RopeUntangleRope => ({
            id: 0,
            holes: [first, first + 1 + offset],
          }),
        ),
      );
      const lines = ropes.map((rope) => traceRope(points, rope));

      const mismatches = ropes.flatMap((rope, index) =>
        ropes.slice(index + 1).flatMap((other, offset) => {
          const sharesHole = rope.holes.some((hole) =>
            other.holes.includes(hole),
          );
          const expected = doRopesCross(rope, other) ? 1 : 0;
          return !sharesHole &&
            countLineCrossings(lines[index]!, lines[index + 1 + offset]!) !==
              expected
            ? [[rope.holes, other.holes]]
            : [];
        }),
      );

      expect(mismatches).toEqual([]);
    },
  );
});

describe("findHoleNear", () => {
  const [hole] = getHolePoints(15);
  const cases = [
    ["穴の真ん中", 0, 0],
    ["押したとみなすいちばん遠い所", 30, 0],
    ["それより離れた所", 31, null],
  ] as const;

  test.each(cases)(
    "%sを押した穴を答えること",
    (_, distanceTowardCenter, expected) => {
      const found = findHoleNear(15, {
        x: hole!.x,
        y: hole!.y + distanceTowardCenter,
      });

      expect(found).toBe(expected);
    },
  );
});
