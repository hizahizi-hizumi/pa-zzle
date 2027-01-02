import {
  getDistance,
  getRopeCurvePoint,
  type RopeCurve,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { listRopeStrands } from "@/games/rope-untangle/ui/board/rope-gap";

/** まっすぐなロープ。 */
function createLine(from: RopeUntanglePoint, to: RopeUntanglePoint): RopeCurve {
  return {
    from,
    control: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    to,
  };
}

function createVerticalRope(id: number, x: number) {
  return { id, curve: createLine({ x, y: 0 }, { x, y: 200 }) };
}

function measureLength(
  curve: RopeCurve,
  { start, end }: { start: number; end: number },
): number {
  return getDistance(
    getRopeCurvePoint(curve, start),
    getRopeCurvePoint(curve, end),
  );
}

describe("listRopeStrands", () => {
  const lower = createLine({ x: 0, y: 100 }, { x: 300, y: 100 });

  // 上のロープは、真ん中の線から 8 までを隠す。
  test.each([
    ["ロープの太さより短ければ、切れ端とみなす", 25, 9, true],
    ["ロープの太さより長ければ、残す", 27, 11, false],
  ])(
    "2本の上のロープの間に見える長さが%sこと",
    (_, distance, visibleLength, isScrap) => {
      const strands = listRopeStrands(lower, [
        createVerticalRope(1, 120),
        createVerticalRope(2, 120 + distance),
      ]);

      expect(strands).toHaveLength(1);
      expect(strands[0]).toMatchObject({ key: "1-2", isScrap });
      // 隠す所は、境目をまたぐよう両側へ1ほど広い。
      expect(
        Math.abs(measureLength(lower, strands[0]!) - visibleLength),
      ).toBeLessThan(3);
    },
  );

  test("2本が離れずに重なっていれば、何も見えないとすること", () => {
    const strands = listRopeStrands(lower, [
      createVerticalRope(1, 120),
      createVerticalRope(2, 130),
    ]);

    expect(strands).toEqual([]);
  });

  test("片方の縁には長く残っても、真ん中の線がほとんど見えない三角は、切れ端とみなすこと", () => {
    const [strand] = listRopeStrands(lower, [
      { id: 1, curve: createLine({ x: 0, y: 23 }, { x: 300, y: 197 }) },
      { id: 2, curve: createLine({ x: 300, y: 23 }, { x: 0, y: 197 }) },
    ]);

    expect(measureLength(lower, strand!)).toBeGreaterThan(15);
    expect(strand!.isScrap).toBe(true);
  });

  test("上のロープが入れ替わっても、挟む2本が同じなら同じ名前にすること", () => {
    const [before, after] = [
      [120, 150],
      [150, 120],
    ].map(([first, second]) =>
      listRopeStrands(lower, [
        createVerticalRope(1, first!),
        createVerticalRope(2, second!),
      ]).map(({ key }) => key),
    );

    expect(before).toEqual(["1-2"]);
    expect(after).toEqual(before);
  });

  test("上を通るロープが1本なら、挟まれた所は無いこと", () => {
    const strands = listRopeStrands(lower, [createVerticalRope(1, 120)]);

    expect(strands).toEqual([]);
  });
});
