import { createRopeCurve } from "@/games/rope-untangle/puzzle/board-geometry";
import {
  _private,
  CLEAR_FINISH_MS,
  CLEAR_MOTION_MS,
  getBounceScale,
  getBounceStartMs,
  rippleRope,
} from "@/games/rope-untangle/ui/board/clear/clear-ripple";

import { _private as clearRipplePrivate } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-clear-ripple";

const { RIPPLE_START_MS, LIT_FADE_MS } = _private;
const { CLEAR_HOLD_MS } = clearRipplePrivate;

describe("getBounceStartMs", () => {
  const cases = [
    ["最後に差した穴", 3, RIPPLE_START_MS],
    ["輪の反対側の穴", 8, CLEAR_FINISH_MS],
  ] as const;

  test.each(cases)("%sが弾み始める時刻を答えること", (_, hole, expected) => {
    const startMs = getBounceStartMs(10, 3, hole);

    expect(startMs).toBe(expected);
  });

  test("弾みを、両回りに同じ速さで伝えること", () => {
    const clockwise = getBounceStartMs(10, 1, 3);
    const counterclockwise = getBounceStartMs(10, 1, 9);

    expect(clockwise).toBe(counterclockwise);
  });
});

describe("getBounceScale", () => {
  const cases = [
    ["弾む前", 100, false],
    ["弾んでいる間", 220, true],
    ["弾んだ後", 900, false],
  ] as const;

  test.each(cases)("%sの端の大きさを答えること", (_, elapsedMs, enlarged) => {
    const scale = getBounceScale(100, elapsedMs);

    expect(scale > 1).toBe(enlarged);
  });
});

describe("rippleRope", () => {
  const curve = createRopeCurve({ x: 40, y: 60 }, { x: 300, y: 120 });
  const bounceStartMs = [RIPPLE_START_MS, CLEAR_FINISH_MS] as const;

  test("弾みが届く前は、形を作らないこと", () => {
    const rippled = rippleRope(curve, bounceStartMs, RIPPLE_START_MS);

    expect(rippled).toBeNull();
  });

  test("波が走り終えたとき、走る光を消し、ロープの全体を明るくしていること", () => {
    const rippled = rippleRope(curve, bounceStartMs, CLEAR_MOTION_MS);

    expect(rippled?.lightPaths).toEqual([]);
    expect(rippled?.litPaths).toEqual([rippled?.path]);
    expect(rippled?.litOpacity).toBe(1);
  });

  test("走り終えてから明かりを引き、ほどけた色だけを残すこと", () => {
    const [fading, settled] = [LIT_FADE_MS / 2, LIT_FADE_MS].map((passedMs) =>
      rippleRope(curve, bounceStartMs, CLEAR_MOTION_MS + passedMs),
    );

    expect(fading?.litOpacity).toBe(0.5);
    expect(settled?.litPaths).toEqual([]);
  });

  test("明かりを、演出の最後に盤を見せる間に引き終えること", () => {
    expect(LIT_FADE_MS).toBeLessThan(CLEAR_HOLD_MS);
  });

  test("両端から来た波がすれ違う所で、ロープを折らないこと", () => {
    const rippled = rippleRope(
      curve,
      [RIPPLE_START_MS, RIPPLE_START_MS],
      RIPPLE_START_MS + 175,
    );
    const points = rippled!.path
      .slice(1)
      .split("L")
      .map((point) => point.split(" ").map(Number));
    const headings = points
      .slice(1)
      .map(([x, y], index) =>
        Math.atan2(y! - points[index]![1]!, x! - points[index]![0]!),
      );
    const sharpestTurn = Math.max(
      ...headings
        .slice(1)
        .map((heading, index) => Math.abs(heading - headings[index]!)),
    );

    expect(sharpestTurn).toBeLessThan(0.3);
  });

  test("波が走る間も、両端は穴から動かさないこと", () => {
    const rippled = rippleRope(curve, bounceStartMs, RIPPLE_START_MS + 200);

    expect(rippled?.path).toMatch(/^M40 60L.*L300 120$/);
    expect(rippled?.lightPaths).toHaveLength(1);
  });
});
