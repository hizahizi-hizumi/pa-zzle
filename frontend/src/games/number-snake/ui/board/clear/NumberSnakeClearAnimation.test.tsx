import { act, cleanup, render } from "@testing-library/react";
import { COMPLETED_NUMBER_ATTRIBUTE } from "@/games/number-snake/ui/board/clear/clear-parts";
import { NumberSnakeClearAnimation } from "@/games/number-snake/ui/board/clear/NumberSnakeClearAnimation";
import { REDUCED_MOTION_CLEAR_HOLD_MS } from "@/games/play-motion";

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

  function renderAnimation(active: boolean) {
    render(
      <NumberSnakeClearAnimation active={active} onComplete={onComplete}>
        <span data-clear="vanish" />
        <span data-clear="appear" />
        <span
          {...{ [COMPLETED_NUMBER_ATTRIBUTE]: "own" }}
          style={{ transform: "translate(6px, -6px)" }}
        />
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

    test("途中の丸と線を消すのと同じ時刻に、1匹の蛇を現し、数字を胴の上の色と置き場所へ移すこと", () => {
      const changes = animate.mock.contexts.map((element, call) => [
        (element as Element).getAttribute("data-clear") ?? "number",
        animate.mock.calls[call]?.[0],
      ]);
      const timings = new Set(
        animate.mock.calls.map(([, options]) => {
          const { delay, duration } = options as KeyframeAnimationOptions;
          return `${delay}-${duration}`;
        }),
      );

      expect(changes).toEqual([
        ["vanish", [{ opacity: 1 }, { opacity: 0 }]],
        ["appear", [{ opacity: 0 }, { opacity: 1 }]],
        [
          "number",
          [
            {
              fill: "var(--play-own-color)",
              transform: "translate(0px, 0px)",
            },
            { fill: "var(--play-touch)", transform: "translate(6px, -6px)" },
          ],
        ],
      ]);
      expect(timings.size).toBe(1);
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
        vi.advanceTimersByTime(REDUCED_MOTION_CLEAR_HOLD_MS - 1);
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
