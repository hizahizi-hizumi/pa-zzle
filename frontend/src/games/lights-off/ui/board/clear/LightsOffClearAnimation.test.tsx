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
        <span data-moonlight="" />
        <span data-gleam-ms={200} />
        <span data-gleam-ms={500} />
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

  test("月明かりの帯を通し、点を、帯が通る順に光らせること", () => {
    renderAnimation(true);

    const [sweep = 0, near = 0, far = 0] = animate.mock.calls.map(
      ([, timing]) => Number((timing as KeyframeAnimationOptions).delay),
    );

    expect(near - sweep).toBe(200);
    expect(far - sweep).toBe(500);
  });

  test("完成していなければ、動かさず完了も知らせないこと", () => {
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

    test("動かさずに、全部消えた盤を見せてから完了を知らせること", () => {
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
