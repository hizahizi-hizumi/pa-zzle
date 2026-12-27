import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { getClearFinishOffsetMs } from "@/games/tents/ui/board/clear/clear-timing";
import {
  _private,
  TentsClearAnimation,
} from "@/games/tents/ui/board/clear/TentsClearAnimation";

const { CLEAR_HOLD_MS, CLEAR_REDUCED_MOTION_HOLD_MS, SKIP_GUARD_MS } = _private;

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("TentsClearAnimation", () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
  });

  describe("動きを減らす設定の場合", () => {
    let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

    beforeEach(() => {
      animate = vi.fn<Element["animate"]>(
        () => ({ cancel: vi.fn() }) as unknown as Animation,
      );
      Element.prototype.animate = animate;
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(
        <TentsClearAnimation active tentCount={1} onComplete={onComplete}>
          <span data-clear-delay={0} />
        </TentsClearAnimation>,
      );
    });

    test("テントと木を動かさないこと", () => {
      const animatedCount = animate.mock.calls.length;

      expect(animatedCount).toBe(0);
    });

    test("完成した盤面を見せている間は、完了を通知しないこと", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1);
      });

      expect(onComplete).not.toHaveBeenCalled();
    });

    test("完成した盤面を見せてから、完了を通知すること", () => {
      act(() => {
        vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS);
      });

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("飛ばせる演出が流れている場合", () => {
    const cancel = vi.fn();
    const onSkip = vi.fn();

    beforeEach(() => {
      cancel.mockClear();
      onSkip.mockClear();
      Element.prototype.animate = vi.fn<Element["animate"]>(
        () =>
          ({
            cancel,
            finished: new Promise(() => {}),
          }) as unknown as Animation,
      );
      vi.useFakeTimers({
        toFake: ["setTimeout", "clearTimeout", "performance"],
      });
      render(
        <TentsClearAnimation
          active
          tentCount={1}
          onSkip={onSkip}
          onComplete={onComplete}
        >
          <span data-clear-delay={0} />
        </TentsClearAnimation>,
      );
    });

    function getSkipButton(): HTMLElement {
      return screen.getByRole("button", { name: "演出を飛ばす" });
    }

    function pressSkipButton(): void {
      fireEvent.pointerDown(getSkipButton());
      fireEvent.pointerUp(getSkipButton());
      fireEvent.click(getSkipButton(), { detail: 1 });
    }

    const skipCases = [
      ["盤面を押す", pressSkipButton],
      [
        "読み上げなどから、押した所を持たない click を送る",
        () => fireEvent.click(getSkipButton(), { detail: 0 }),
      ],
      [
        "Enter を押す",
        () => fireEvent.keyDown(document.body, { key: "Enter" }),
      ],
      ["Space を押す", () => fireEvent.keyDown(document.body, { key: " " })],
    ] as const;

    test("最後のテントを続けて押した分では、飛ばさないこと", () => {
      pressSkipButton();

      expect(onSkip).not.toHaveBeenCalled();
    });

    describe("最後のテントを続けて押した分を受けない間が過ぎた場合", () => {
      beforeEach(() => {
        act(() => {
          vi.advanceTimersByTime(SKIP_GUARD_MS);
        });
      });

      test.each(skipCases)(
        "%s と、動きを止めて飛ばしたことを知らせ、完成した盤面を見せてから完了を通知すること",
        (_, skip) => {
          skip();
          const canceledCount = cancel.mock.calls.length;
          const completedAtOnce = onComplete.mock.calls.length;
          act(() => {
            vi.advanceTimersByTime(CLEAR_HOLD_MS);
          });

          expect(canceledCount).toBe(2);
          expect(onSkip).toHaveBeenCalledOnce();
          expect(completedAtOnce).toBe(0);
          expect(onComplete).toHaveBeenCalledOnce();
        },
      );

      test("終わり際に飛ばしても、飛ばさないより長く待たせないこと", () => {
        act(() => {
          vi.advanceTimersByTime(getClearFinishOffsetMs(1) + 2_000);
        });

        pressSkipButton();
        act(() => {
          vi.advanceTimersByTime(0);
        });

        expect(onComplete).toHaveBeenCalledOnce();
      });

      test("飛ばした後に画面を離れたら、完了を通知しないこと", () => {
        pressSkipButton();

        cleanup();
        vi.advanceTimersByTime(CLEAR_HOLD_MS);

        expect(onComplete).not.toHaveBeenCalled();
      });

      test("続けて押しても、1回だけ飛ばすこと", () => {
        pressSkipButton();
        pressSkipButton();
        act(() => {
          vi.advanceTimersByTime(CLEAR_HOLD_MS);
        });

        expect(onSkip).toHaveBeenCalledOnce();
        expect(onComplete).toHaveBeenCalledOnce();
      });

      test("演出が始まる前の押しから続く click では、飛ばさないこと", () => {
        fireEvent.click(getSkipButton(), { detail: 1 });

        expect(onSkip).not.toHaveBeenCalled();
      });

      test("最後の1手のキーを押し続けていても、飛ばさないこと", () => {
        fireEvent.keyDown(document.body, { key: "Enter", repeat: true });

        expect(onSkip).not.toHaveBeenCalled();
      });
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => {
      render(
        <TentsClearAnimation
          active={false}
          tentCount={1}
          onComplete={onComplete}
        >
          <span data-clear-delay={0} />
        </TentsClearAnimation>,
      );
    });

    test("完了を通知しないこと", () => {
      const called = onComplete.mock.calls.length;

      expect(called).toBe(0);
    });
  });
});
