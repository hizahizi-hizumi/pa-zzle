import { act, cleanup, renderHook } from "@testing-library/react";

import type { RopeUntangleRopes } from "@/games/rope-untangle/puzzle/board";
import { getHolePoints } from "@/games/rope-untangle/puzzle/board-geometry";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { moveRopeEnd } from "@/games/rope-untangle/puzzle/transitions";
import { useRopeMotions } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-rope-motions";
import { SLIDE_MS } from "@/games/rope-untangle/ui/board/rope-motion";

const FRAME_MS = 20;

// 下から 0-5・2-7・4-8。4-8 だけが動かせ、8 は留めてある。
const { board, ropes } = parseRopeUntangleArrangement("10:05-27-48:8");
const movedRopeId = 2;
const holePoints = getHolePoints(board.holeCount);
/** 動かしても、ほかのロープに重なったままの盤。 */
const crossingRopes = moveRopeEnd(board, ropes, 4, 1)!;
/** 動かすと、ほどける盤。 */
const untanglingRopes = moveRopeEnd(board, ropes, 4, 9)!;

describe("useRopeMotions", () => {
  let result: { current: ReturnType<typeof useRopeMotions> };
  let rerender: (shownRopes: RopeUntangleRopes) => void;

  function renderMotions(reduced: boolean) {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    ({ result, rerender } = renderHook(
      (shownRopes: RopeUntangleRopes) =>
        useRopeMotions({
          board,
          ropes: shownRopes,
          heldEnd: null,
          blockNotice: null,
        }),
      { initialProps: ropes },
    ));
  }

  function advance(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  function locateMovedEnd(shownRopes: RopeUntangleRopes) {
    const rope = shownRopes.find(({ id }) => id === movedRopeId)!;
    return result.current.getRopeCurve(rope).from;
  }

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "performance",
      ],
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderMotions(false);
    });

    test("動かした端を元の穴から滑らせ、着いたら滑りを終えること", () => {
      rerender(crossingRopes);
      const startPoint = locateMovedEnd(crossingRopes);
      const slidingIds = result.current.slidingRopeIds;
      advance(SLIDE_MS + FRAME_MS);

      const landedPoint = locateMovedEnd(crossingRopes);

      expect(startPoint).toEqual(holePoints[4]);
      expect(slidingIds).toEqual([movedRopeId]);
      expect(landedPoint).toEqual(holePoints[1]);
      expect(result.current.slidingRopeIds).toEqual([]);
    });

    test("色を決める並びは、端が着いてから替えること", () => {
      rerender(untanglingRopes);
      const slidingColoredRopes = result.current.coloredRopes;
      advance(SLIDE_MS + FRAME_MS);

      const { coloredRopes } = result.current;

      expect(slidingColoredRopes).toBe(ropes);
      expect(coloredRopes).toBe(untanglingRopes);
    });

    test("最後に動かした端の、着いた穴を覚えること", () => {
      rerender(untanglingRopes);

      const { lastMovedHoleRef } = result.current;

      expect(lastMovedHoleRef.current).toBe(9);
    });

    test("ほどけたロープの光を、端が着いてから走らせること", () => {
      rerender(untanglingRopes);
      const slidingLights = result.current.listRopeLights(movedRopeId);
      advance(SLIDE_MS + FRAME_MS * 3);

      const lights = result.current.listRopeLights(movedRopeId);

      expect(slidingLights).toEqual([]);
      expect(lights).not.toEqual([]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderMotions(true);
    });

    test("動かした端を、滑らせずに着いた穴に描くこと", () => {
      rerender(crossingRopes);

      const point = locateMovedEnd(crossingRopes);

      expect(point).toEqual(holePoints[1]);
      expect(result.current.slidingRopeIds).toEqual([]);
    });
  });
});
