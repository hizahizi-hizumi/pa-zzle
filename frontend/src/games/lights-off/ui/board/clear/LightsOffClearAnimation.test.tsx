import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  LightsOffClearAnimation,
} from "@/games/lights-off/ui/board/clear/LightsOffClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("LightsOffClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <LightsOffClearAnimation active={active} onComplete={onComplete}>
        <span data-clear-glow="" data-clear-distance={0} />
        <span data-clear-glow="" data-clear-distance={2} />
      </LightsOffClearAnimation>,
    );
  }

  beforeEach(() => {
    onComplete.mockClear();
    animate = vi.fn<Element["animate"]>(
      () =>
        ({
          cancel: vi.fn(),
          finished: new Promise(() => {}),
        }) as unknown as Animation,
    );
    Element.prototype.animate = animate;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  test("最後に押したマスから遠いマスほど、遅れて光らせること", () => {
    renderAnimation(true);

    const [near, far] = animate.mock.calls.map(
      ([, timing]) => (timing as KeyframeAnimationOptions).delay as number,
    );

    expect(near).toBe(0);
    expect(far).toBeGreaterThan(0);
  });

  test("完成していなければ、光らせず完了も知らせないこと", () => {
    renderAnimation(false);

    const animated = animate.mock.calls.length;

    expect(animated).toBe(0);
    expect(onComplete).not.toHaveBeenCalled();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderAnimation(true);
    });

    test("光らせずに、全部消えた盤を見せてから完了を知らせること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });
      const completedEarly = onComplete.mock.calls.length;
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(animate).not.toHaveBeenCalled();
      expect(completedEarly).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });
});
