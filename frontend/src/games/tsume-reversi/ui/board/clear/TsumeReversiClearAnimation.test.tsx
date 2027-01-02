import { act, cleanup, render } from "@testing-library/react";

import { createTsumeReversiCellSet } from "@/games/tsume-reversi/puzzle/cell-set";
import {
  _private,
  TsumeReversiClearAnimation,
} from "@/games/tsume-reversi/ui/board/clear/TsumeReversiClearAnimation";
import { getTsumeReversiFlipsDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;
const lastMove = {
  cellIndex: 0,
  flipped: createTsumeReversiCellSet([2, 3]),
};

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
        lastMove={lastMove}
        onComplete={onComplete}
      >
        {Array.from({ length: 36 }, (_, cellIndex) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
          <button key={cellIndex} type="button">
            {cellIndex !== 1 && (
              <span data-stone="black" data-cell={cellIndex}>
                <span data-stone-back="" />
              </span>
            )}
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

  test("完成したら、最後の石が裏返り終えた後に、置いた石から近い順に、空きを除く全部の石を1回転させること", () => {
    renderAnimation(true);

    const animated = animate.mock.contexts.flatMap((element, call) => {
      const { cell } = (element as HTMLElement).dataset;
      const options = animate.mock.calls[call]?.[1] as KeyframeAnimationOptions;
      return cell === undefined
        ? []
        : [{ cellIndex: Number(cell), delay: options.delay as number }];
    });
    const firstThree = animated
      .toSorted((left, right) => left.delay - right.delay)
      .slice(0, 3)
      .map(({ cellIndex }) => cellIndex);

    expect(animated).toHaveLength(35);
    expect(firstThree).toEqual([0, 6, 7]);
    expect(Math.min(...animated.map(({ delay }) => delay))).toBeGreaterThan(
      getTsumeReversiFlipsDurationMs(lastMove),
    );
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
