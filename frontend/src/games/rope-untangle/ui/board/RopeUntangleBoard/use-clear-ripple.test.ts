import { act, cleanup, renderHook } from "@testing-library/react";

import { createRopeCurve } from "@/games/rope-untangle/puzzle/board-geometry";
import {
  CLEAR_FINISH_MS,
  CLEAR_MOTION_MS,
  rippleRope,
} from "@/games/rope-untangle/ui/board/clear/clear-ripple";
import {
  _private,
  useClearRipple,
} from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-clear-ripple";

const { CLEAR_HOLD_MS, CLEAR_REDUCED_MOTION_HOLD_MS, SKIP_GUARD_MS } = _private;

describe("useClearRipple", () => {
  const onComplete = vi.fn<() => void>();
  const originHoleRef = { current: 4 };
  let result: { current: ReturnType<typeof useClearRipple> };

  function renderRipple(clearing: boolean, reduced: boolean) {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    ({ result } = renderHook(() =>
      useClearRipple(clearing, originHoleRef, onComplete),
    ));
  }

  function advance(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  beforeEach(() => {
    onComplete.mockClear();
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

  test("クリアしていなければ、始めず、完了も知らせないこと", () => {
    renderRipple(false, false);
    advance(CLEAR_MOTION_MS + CLEAR_HOLD_MS);

    const { ripple } = result.current;

    expect(ripple).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderRipple(true, false);
    });

    test("最後に差した穴から始め、落ち着いた盤を見せてから完了を知らせること", () => {
      const originHole = result.current.ripple?.originHole;
      advance(CLEAR_MOTION_MS + CLEAR_HOLD_MS - 1);
      const completedEarly = onComplete.mock.calls.length;
      advance(1);

      expect(originHole).toBe(4);
      expect(completedEarly).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });

    test("完了を知らせるまでに、光が通った明かりを引き終えること", () => {
      const curve = createRopeCurve({ x: 40, y: 60 }, { x: 300, y: 120 });

      const rippled = rippleRope(
        curve,
        [CLEAR_FINISH_MS, CLEAR_FINISH_MS],
        CLEAR_MOTION_MS + CLEAR_HOLD_MS,
      );

      expect(rippled?.litPaths).toEqual([]);
    });

    test("始まってすぐには飛ばさないこと", () => {
      advance(SKIP_GUARD_MS - 1);

      const skipped = result.current.skip();

      expect(skipped).toBe(false);
    });

    test("飛ばすと、落ち着いた盤を見せる時間だけ残して完了を知らせること", () => {
      advance(SKIP_GUARD_MS);
      let skipped = false;
      act(() => {
        skipped = result.current.skip();
      });
      advance(CLEAR_HOLD_MS);

      const { ripple } = result.current;

      expect(skipped).toBe(true);
      expect(ripple).toBeNull();
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderRipple(true, true);
    });

    test("動かさずに、全部ほどけた盤を見せてから完了を知らせること", () => {
      const { ripple } = result.current;
      advance(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      const completedEarly = onComplete.mock.calls.length;
      advance(1);

      expect(ripple).toBeNull();
      expect(completedEarly).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });
});
