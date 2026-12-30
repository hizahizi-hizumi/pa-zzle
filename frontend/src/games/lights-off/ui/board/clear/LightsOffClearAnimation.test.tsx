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
      <LightsOffClearAnimation
        active={active}
        size={3}
        lastPressedCellIndex={0}
        onComplete={onComplete}
      >
        {Array.from({ length: 9 }, (_, cellIndex) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
          <span key={cellIndex} data-light="" />
        ))}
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

  test("完成したら、最後に押したマスから上下左右に近い順に、ほかのマスを光らせること", () => {
    renderAnimation(true);

    const animated = animate.mock.contexts.map((light, call) => ({
      cellIndex: Array.from(document.querySelectorAll("[data-light]")).indexOf(
        light as Element,
      ),
      delay: (
        animate.mock.calls[call]?.[1] as KeyframeAnimationOptions | undefined
      )?.delay,
    }));
    const cellsInOrder = Object.values(
      Object.groupBy(animated, ({ delay }) => String(delay)),
    ).map((cells) => cells?.map(({ cellIndex }) => cellIndex));

    expect(cellsInOrder).toEqual([[1, 3], [2, 4, 6], [5, 7], [8]]);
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
