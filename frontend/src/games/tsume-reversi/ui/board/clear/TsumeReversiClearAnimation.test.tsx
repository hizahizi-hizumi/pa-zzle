import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  TsumeReversiClearAnimation,
} from "@/games/tsume-reversi/ui/board/clear/TsumeReversiClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("TsumeReversiClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <TsumeReversiClearAnimation
        active={active}
        lastPlacedCellIndex={0}
        onComplete={onComplete}
      >
        {Array.from({ length: 36 }, (_, cellIndex) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
          <button key={cellIndex} type="button">
            {cellIndex !== 1 && <span data-stone="" data-cell={cellIndex} />}
          </button>
        ))}
      </TsumeReversiClearAnimation>,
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

  test("完成したら、最後に置いた石から近い順に、空きを除く全部の石を動かすこと", () => {
    renderAnimation(true);

    const animated = animate.mock.contexts.map((stone, call) => ({
      cellIndex: Number((stone as HTMLElement).dataset.cell),
      delay: (
        animate.mock.calls[call]?.[1] as KeyframeAnimationOptions | undefined
      )?.delay as number,
    }));
    const firstThree = animated
      .toSorted((left, right) => left.delay - right.delay)
      .slice(0, 3)
      .map(({ cellIndex }) => cellIndex);

    expect(animated).toHaveLength(35);
    expect(firstThree).toEqual([0, 6, 7]);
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

    test("動かさずに、全部黒の盤を見せてから完了を知らせること", () => {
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
