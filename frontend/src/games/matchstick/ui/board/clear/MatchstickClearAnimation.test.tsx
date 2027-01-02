import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  MatchstickClearAnimation,
} from "@/games/matchstick/ui/board/clear/MatchstickClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MatchstickClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <MatchstickClearAnimation active={active} onComplete={onComplete}>
        <svg aria-hidden="true">
          {[0, 0, 1, 2].map((cellIndex, index) => (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: 並びの変わらないテストデータなので、番号で見分けられる。
              key={index}
              data-matchstick-flame={cellIndex}
            />
          ))}
        </svg>
      </MatchstickClearAnimation>,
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

  test("完成したら、左の字の棒から順に火をともすこと", () => {
    renderAnimation(true);

    const delays = animate.mock.calls.map(([, options]) =>
      Number((options as KeyframeAnimationOptions).delay),
    );

    expect(delays[0]).toBe(delays[1]);
    expect(delays[1]).toBeLessThan(delays[2]!);
    expect(delays[2]).toBeLessThan(delays[3]!);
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

    test("完了を知らせるまで、火がともった姿を見せる印を付けること", () => {
      const clearing = document.querySelector("[data-matchstick-clearing]");

      expect(clearing).not.toBeNull();
    });

    test("動かさずに、完成した式を見せてから完了を知らせること", () => {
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
