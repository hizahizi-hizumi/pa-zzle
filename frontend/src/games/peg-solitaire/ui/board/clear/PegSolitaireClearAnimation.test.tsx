import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  PegSolitaireClearAnimation,
} from "@/games/peg-solitaire/ui/board/clear/PegSolitaireClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function getHoleX(element: Element): number {
  return Number(element.closest<HTMLElement>("[data-x]")?.dataset.x);
}

describe("PegSolitaireClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <PegSolitaireClearAnimation active={active} onComplete={onComplete}>
        {[0, 300, 100].map((x) => (
          <div key={x} data-x={x}>
            <span data-lost-peg="" />
          </div>
        ))}
        <div data-x={400}>
          <span data-peg="" />
        </div>
      </PegSolitaireClearAnimation>,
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
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function getRect(this: Element) {
        return new DOMRect(getHoleX(this), 0, 50, 50);
      },
    );
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  test("完成したら、空いた穴のペグを残ったペグから遠い順に見せてから、残ったペグを動かすこと", () => {
    renderAnimation(true);

    const order = animate.mock.calls
      .map(([, options], index) => ({
        x: getHoleX(animate.mock.contexts[index] as Element),
        delay: (options as KeyframeAnimationOptions).delay ?? 0,
      }))
      .sort((left, right) => Number(left.delay) - Number(right.delay))
      .map(({ x }) => x);

    expect(order).toEqual([0, 100, 300, 400]);
  });

  test("空いた穴のペグが全部消えてから、残ったペグを跳ねさせること", () => {
    renderAnimation(true);

    const motions = animate.mock.calls.map(([, options], index) => {
      const { delay = 0, duration = 0 } = options as KeyframeAnimationOptions;
      return {
        last: (animate.mock.contexts[index] as Element).matches("[data-peg]"),
        startMs: Number(delay),
        endMs: Number(delay) + Number(duration),
      };
    });
    const gatheredMs = Math.max(
      ...motions.filter(({ last }) => !last).map(({ endMs }) => endMs),
    );
    const hopStartMs = motions.find(({ last }) => last)?.startMs;

    expect(hopStartMs).toBeGreaterThanOrEqual(gatheredMs);
  });

  test("完成していなければ、動かさず完了も知らせないこと", () => {
    renderAnimation(false);

    expect(animate).not.toHaveBeenCalled();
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

    test("動かさずに、最後の1つになった盤を見せてから完了を知らせること", () => {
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
