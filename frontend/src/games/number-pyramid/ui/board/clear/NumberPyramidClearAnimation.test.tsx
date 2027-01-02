import { cleanup, render } from "@testing-library/react";

import {
  _private,
  NumberPyramidClearAnimation,
} from "@/games/number-pyramid/ui/board/clear/NumberPyramidClearAnimation";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("NumberPyramidClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <NumberPyramidClearAnimation
        active={active}
        baseSize={3}
        fillsSums={false}
        onComplete={onComplete}
      >
        <span data-pyramid-cell={5}>
          <span data-pyramid-number="">8</span>
        </span>
      </NumberPyramidClearAnimation>,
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
  });

  test("完成したら、足す2マスの光を下の段から順に上のマスへ集め、最後にいちばん上の数を弾ませること", () => {
    renderAnimation(true);

    const movedInOrder = animate.mock.contexts
      .map((element, call) => {
        const { row, gatheredLight } = (element as HTMLElement).dataset;
        return {
          name: row ?? (gatheredLight === undefined ? "数" : "集まった光"),
          delay: Number(
            (
              animate.mock.calls[call]?.[1] as
                | KeyframeAnimationOptions
                | undefined
            )?.delay,
          ),
        };
      })
      .toSorted((left, right) => left.delay - right.delay)
      .map(({ name }) => name);

    expect(movedInOrder).toEqual([
      "1",
      "1",
      "1",
      "1",
      "2",
      "2",
      "集まった光",
      "数",
    ]);
  });

  test("完成していなければ、動かさず完了も知らせないこと", () => {
    renderAnimation(false);

    const animated = animate.mock.calls.length;

    expect(animated).toBe(0);
    expect(onComplete).not.toHaveBeenCalled();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderAnimation(true);
    });

    test("動かさずに、完成した盤面をしばらく見せてから完了を知らせること", () => {
      vi.advanceTimersByTime(_private.CLEAR_STILL_HOLD_MS - 1);
      const completedEarly = onComplete.mock.calls.length;
      vi.advanceTimersByTime(1);

      expect(animate).not.toHaveBeenCalled();
      expect(completedEarly).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });
});
