import {
  _private,
  isRopeMotionFinished,
  locateSlidingEnd,
  type RopeMotion,
  SLIDE_MS,
  shapeRope,
} from "@/games/rope-untangle/ui/board/rope-motion";

const { TUG_MS, LOOSEN_MS } = _private;

const from = { x: 40, y: 60 };
const to = { x: 300, y: 120 };
const still = shapeRope(from, to, 0, [], 1_000);

const slide: RopeMotion = {
  type: "slide",
  ropeId: 0,
  endIndex: 0,
  from: { x: 200, y: 200 },
  startedAt: 1_000,
};
const coveredTug: RopeMotion = {
  type: "tug",
  ropeId: 0,
  endIndex: 0,
  pinned: false,
  startedAt: 1_000,
};
const pinnedTug: RopeMotion = { ...coveredTug, pinned: true };
const loosen: RopeMotion = { type: "loosen", ropeId: 0, startedAt: 1_000 };

describe("locateSlidingEnd", () => {
  const cases = [
    ["始め", 1_000, slide.from],
    ["終わり", 1_000 + SLIDE_MS, from],
    ["始まる前の時刻", 900, slide.from],
  ] as const;

  test.each(cases)("%sの端の位置を答えること", (_, now, expected) => {
    const point = locateSlidingEnd([slide], 0, 0, from, now);

    expect(point).toEqual(expected);
  });

  test("動いていないもう片方の端は、穴に置いたままにすること", () => {
    const point = locateSlidingEnd([slide], 0, 1, to, 1_050);

    expect(point).toBe(to);
  });
});

describe("shapeRope", () => {
  const motions = [
    ["上に乗られたロープが張る動き", coveredTug, TUG_MS],
    ["留めてあるロープが張る動き", pinnedTug, TUG_MS],
    ["ほどけたロープがたるむ動き", loosen, LOOSEN_MS],
  ] as const;

  test.each(motions)(
    "%sは、途中で形を変え、元の形で終えること",
    (_, motion, durationMs) => {
      const moving = shapeRope(from, to, 0, [motion], 1_000 + durationMs * 0.2);
      const ended = shapeRope(from, to, 0, [motion], 1_000 + durationMs);

      expect(moving.control).not.toEqual(still.control);
      expect(ended.from).toEqual(still.from);
      expect(ended.control.x).toBeCloseTo(still.control.x);
      expect(ended.control.y).toBeCloseTo(still.control.y);
      expect(isRopeMotionFinished(motion, 1_000 + durationMs)).toBe(true);
    },
  );

  test("留めてある端は穴から動かさず、上に乗られた端は引かれて動くこと", () => {
    const pinned = shapeRope(from, to, 0, [pinnedTug], 1_080);
    const covered = shapeRope(from, to, 0, [coveredTug], 1_080);

    expect(pinned.from).toEqual(from);
    expect(covered.from).not.toEqual(from);
    expect(covered.to).toEqual(to);
  });

  test("ほかのロープの動きでは、形を変えないこと", () => {
    const shaped = shapeRope(from, to, 1, [loosen], 1_080);

    expect(shaped).toEqual(still);
  });
});
