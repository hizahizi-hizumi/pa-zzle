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

  /** `selector` に当たる物の動きの始まりの時刻。 */
  function listAnimationStarts(selector: string) {
    return animate.mock.contexts.flatMap((element, call) => {
      const options = animate.mock.calls[call]?.[1];
      if (
        !(element as Element).matches(selector) ||
        typeof options !== "object"
      ) {
        return [];
      }
      return [Number(options?.delay ?? 0)];
    });
  }

  function renderAnimation(active: boolean) {
    render(
      <NumberSnakeClearAnimation active={active} onComplete={onComplete}>
        <span data-number="3" />
        <span data-number="1" />
        <span data-number="2" />
        <svg aria-hidden="true">
          <g data-face="1" />
          <g data-face="3" />
          <g data-face="2" />
          <text data-ink="2" />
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

    test("完成した色を、重ねて描いた順ではなく、数字の小さい順に節へ通すこと", () => {
      const starts = ["1", "2", "3"].map(
        (number) => listAnimationStarts(`[data-face="${number}"]`)[0],
      );

      expect(starts[0]).toBe(0);
      expect(starts).toEqual(
        starts.toSorted((left, right) => Number(left) - Number(right)),
      );
      expect(new Set(starts).size).toBe(3);
    });
  });

  describe("置いた数字のある盤面をクリアした場合", () => {
    beforeEach(() => {
      renderAnimation(true);
    });

    test("字の色を、同じ数字の節の色と同時に替えること", () => {
      const [ink] = listAnimationStarts('[data-ink="2"]');
      const [face] = listAnimationStarts('[data-face="2"]');

      expect(ink).toBe(face);
      expect(ink).toBeGreaterThan(0);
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
