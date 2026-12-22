import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  getClearFinishOffsetMs,
  getClearStepOffsetMs,
  LightUpClearAnimation,
} from "@/games/light-up/ui/board/clear/LightUpClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("LightUpClearAnimation", () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
  });

  describe("動きを減らす設定の場合", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>(
        () => ({ cancel: vi.fn() }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(
        <LightUpClearAnimation active stepCount={3} onComplete={onComplete}>
          <span data-clear-part="camera" data-clear-step={0} />
        </LightUpClearAnimation>,
      );
    });

    test("動きを当てないこと", () => {
      const called = animate.mock.calls.length;

      expect(called).toBe(0);
    });

    test("完成した盤面を見せている間は、完了を通知しないこと", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });

      expect(onComplete).not.toHaveBeenCalled();
    });

    test("完成した盤面を見せてから、完了を通知すること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS);
      });

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => {
      render(
        <LightUpClearAnimation
          active={false}
          stepCount={3}
          onComplete={onComplete}
        >
          <span data-clear-part="camera" data-clear-step={0} />
        </LightUpClearAnimation>,
      );
    });

    test("完了を通知しないこと", () => {
      const called = onComplete.mock.calls.length;

      expect(called).toBe(0);
    });

    test("カメラのマスを前へ出す印を外側に置かないこと", () => {
      const clearing = document.querySelector("[data-clearing]");

      expect(clearing).toBeNull();
    });
  });

  describe("完成演出の間", () => {
    beforeEach(() => {
      render(
        <LightUpClearAnimation active stepCount={3} onComplete={onComplete}>
          <span data-clear-part="camera" data-clear-step={0} />
        </LightUpClearAnimation>,
      );
    });

    test("カメラのマスを前へ出す印を外側に置くこと", () => {
      const clearing = document.querySelector("[data-clearing]");

      expect(clearing).not.toBeNull();
    });
  });
});

describe("getClearFinishOffsetMs", () => {
  const cases = [3, 4, 5] as const;

  test.each(cases)(
    "%s 段のとき、最後の段が点き始めた後に仕上げを始めること",
    (stepCount) => {
      const offset = getClearFinishOffsetMs(stepCount);

      expect(offset).toBeGreaterThan(getClearStepOffsetMs(stepCount - 1));
    },
  );
});
