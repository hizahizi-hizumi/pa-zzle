import { act, cleanup, render } from "@testing-library/react";

import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import {
  _private,
  PipePuzzleClearAnimation,
} from "@/games/pipe-puzzle/ui/board/clear/PipePuzzleClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;
const { board, turns } = parsePipePuzzleGrid(["┌┬╴", "╵└╴"]);

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PipePuzzleClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <PipePuzzleClearAnimation
        active={active}
        board={board}
        turns={turns}
        onComplete={onComplete}
      >
        {board.pipes.map((_, cellIndex) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
          <span key={cellIndex} data-water="" />
        ))}
      </PipePuzzleClearAnimation>,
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

  test("完成したら、水の出る所からパイプをたどって近い順に水を流すこと", () => {
    renderAnimation(true);

    const animated = animate.mock.contexts.map((water, call) => ({
      cellIndex: Array.from(document.querySelectorAll("[data-water]")).indexOf(
        water as Element,
      ),
      delay: (
        animate.mock.calls[call]?.[1] as KeyframeAnimationOptions | undefined
      )?.delay,
    }));
    const cellsInOrder = Object.values(
      Object.groupBy(
        animated.toSorted((a, b) => (a.delay ?? 0) - (b.delay ?? 0)),
        ({ delay }) => `${delay}ms`,
      ),
    ).map((cells) => cells?.map(({ cellIndex }) => cellIndex));

    expect(cellsInOrder).toEqual([[4], [1, 5], [0, 2], [3]]);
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

    test("動かさずに、水の届いた盤を見せてから完了を知らせること", () => {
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
