import { act, cleanup, render } from "@testing-library/react";

import { CLEAR_REDUCED_MOTION_HOLD_MS } from "@/games/make-24/ui/board/clear/clear-timing";
import { Make24ClearAnimation } from "@/games/make-24/ui/board/clear/Make24ClearAnimation";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Make24ClearAnimation", () => {
  const onComplete = vi.fn();

  function renderAnimation(active: boolean) {
    render(
      <Make24ClearAnimation active={active} onComplete={onComplete}>
        <span data-gold-bar />
      </Make24ClearAnimation>,
    );
  }

  beforeEach(() => {
    onComplete.mockClear();
  });

  describe("動きを減らす設定の場合", () => {
    const animate = vi.fn<Element["animate"]>();

    beforeEach(() => {
      animate.mockClear();
      Element.prototype.animate = animate;
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderAnimation(true);
    });

    test("動きを当てず、仕上がった札を見せている間は完了を通知しないこと", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });

      expect(animate).not.toHaveBeenCalled();
      expect(onComplete).not.toHaveBeenCalled();
    });

    test("仕上がった札を見せてから、完了を通知すること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS);
      });

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => {
      renderAnimation(false);
    });

    test("完了を通知しないこと", () => {
      const called = onComplete.mock.calls.length;

      expect(called).toBe(0);
    });
  });
});
