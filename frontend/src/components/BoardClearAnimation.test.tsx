import { act, cleanup, render } from "@testing-library/react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { REDUCED_MOTION_CLEAR_HOLD_MS } from "@/games/play-motion";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("BoardClearAnimation", () => {
  const onComplete = vi.fn();
  const animate = vi.fn(
    (_keyframes: Keyframe[], _options: KeyframeAnimationOptions) => ({
      cancel: vi.fn(),
      finished: new Promise(() => {}),
    }),
  );

  beforeEach(() => {
    onComplete.mockClear();
    animate.mockClear();
    Element.prototype.animate = animate as unknown as Element["animate"];
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(
        <BoardClearAnimation active onComplete={onComplete}>
          <span data-clear="vanish" />
        </BoardClearAnimation>,
      );
    });

    test("動かさないこと", () => {
      const animatedCount = animate.mock.calls.length;

      expect(animatedCount).toBe(0);
    });

    test("完成した盤面を見せている間は、完了を通知しないこと", () => {
      act(() => {
        vi.advanceTimersByTime(REDUCED_MOTION_CLEAR_HOLD_MS - 1);
      });

      expect(onComplete).not.toHaveBeenCalled();
    });

    test("完成した盤面を見せてから、完了を通知すること", () => {
      act(() => {
        vi.advanceTimersByTime(REDUCED_MOTION_CLEAR_HOLD_MS);
      });

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("演出が流れている場合", () => {
    beforeEach(() => {
      render(
        <BoardClearAnimation active onComplete={onComplete}>
          <span data-clear="vanish" />
          <span data-clear="appear" />
          <span />
        </BoardClearAnimation>,
      );
    });

    test("目印を付けた物だけを、同じ時間割で1回ずつ、消すか現すこと", () => {
      const changes = animate.mock.calls.map(([keyframes]) => keyframes);
      const timings = animate.mock.calls.map(([, timing]) => timing);

      expect(changes).toEqual([
        [{ opacity: 1 }, { opacity: 0 }],
        [{ opacity: 0 }, { opacity: 1 }],
      ]);
      expect(timings[1]).toEqual(timings[0]);
    });

    test("途中で外すと、すべての動きを止めること", () => {
      cleanup();

      const cancelCounts = animate.mock.results.map(
        ({ value }) => value.cancel.mock.calls.length,
      );
      expect(cancelCounts).toEqual([1, 1]);
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => {
      render(
        <BoardClearAnimation active={false} onComplete={onComplete}>
          <span data-clear="vanish" />
        </BoardClearAnimation>,
      );
    });

    test("何も動かさず、完了を通知しないこと", () => {
      const called = [animate.mock.calls.length, onComplete.mock.calls.length];

      expect(called).toEqual([0, 0]);
    });
  });
});
