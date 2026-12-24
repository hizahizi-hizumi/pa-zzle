import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  NumberSnakeClearAnimation,
} from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

type FakeAnimate = ReturnType<typeof vi.fn<Element["animate"]>>;

function installFakeAnimate(): FakeAnimate {
  const animate = vi.fn<Element["animate"]>(
    () =>
      ({
        cancel: vi.fn(),
        finished: new Promise(() => {}),
      }) as unknown as Animation,
  );
  Element.prototype.animate = animate;
  return animate;
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("NumberSnakeClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: FakeAnimate;

  /** `selector` に当たる物の動きの、始まりと終わりの時刻。 */
  function listAnimationTimes(selector: string) {
    return animate.mock.contexts.flatMap((element, call) => {
      const options = animate.mock.calls[call]?.[1];
      if (
        !(element as Element).matches(selector) ||
        typeof options !== "object"
      ) {
        return [];
      }
      const start = Number(options?.delay ?? 0);
      return [{ start, end: start + Number(options?.duration) }];
    });
  }

  function renderAnimation(active: boolean) {
    render(
      <NumberSnakeClearAnimation active={active} onComplete={onComplete}>
        <span data-number="3" />
        <span data-number="1" />
        <span data-number="2" />
        <svg aria-hidden="true">
          <g data-done-link="1">
            <path />
          </g>
          <g data-done-link="2">
            <path />
          </g>
          <circle data-done-joint="1" />
          <circle data-done-joint="2" />
          <circle data-done-joint="3" />
        </svg>
      </NumberSnakeClearAnimation>,
    );
  }

  beforeEach(() => {
    onComplete.mockClear();
    animate = installFakeAnimate();
  });

  describe("クリアした場合", () => {
    beforeEach(() => {
      renderAnimation(true);
    });

    test("盤面の並びではなく、数字の小さい順に動かし始めること", () => {
      const starts = new Map(
        animate.mock.contexts.map((element, call) => [
          (element as HTMLElement).dataset.number,
          Number(
            (
              animate.mock.calls[call]?.[1] as
                | KeyframeAnimationOptions
                | undefined
            )?.delay,
          ),
        ]),
      );

      const order = ["1", "2", "3"].map((number) => starts.get(number));

      expect(order).toEqual(
        [...order].sort((left, right) => Number(left) - Number(right)),
      );
      expect(new Set(order).size).toBe(3);
    });

    test("完成した色を、しっぽの組から順に、前の組を通り終えてから次の組へ通すこと", () => {
      const [first, second] = listAnimationTimes("[data-done-link] path");

      expect(first?.start).toBe(0);
      expect(second?.start).toBeCloseTo(first?.end ?? Number.NaN);
    });

    test("関節の丸みを、色が1つ前の数字を過ぎる前に満たし始めないこと", () => {
      const links = listAnimationTimes("[data-done-link] path");
      const joints = listAnimationTimes("[data-done-joint]");

      const startsAfterPreviousNumber = links.map(
        ({ start }, index) => (joints[index + 1]?.start ?? -1) >= start,
      );

      expect(startsAfterPreviousNumber).toEqual([true, true]);
    });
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

    test("動きを当てず、完成した盤面を見せてから完了を知らせること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });
      const callsBeforeHoldEnds = onComplete.mock.calls.length;
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(animate).not.toHaveBeenCalled();
      expect(callsBeforeHoldEnds).toBe(0);
      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("まだクリアしていない場合", () => {
    beforeEach(() => {
      renderAnimation(false);
    });

    test("動きも完了の知らせも無いこと", () => {
      const animated = animate.mock.calls.length;

      expect(animated).toBe(0);
      expect(onComplete).not.toHaveBeenCalled();
    });
  });
});
