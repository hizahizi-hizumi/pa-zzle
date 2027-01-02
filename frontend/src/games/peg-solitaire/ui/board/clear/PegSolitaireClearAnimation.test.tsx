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
});

describe("PegSolitaireClearAnimation", () => {
  const onComplete = vi.fn();
  let animate: ReturnType<typeof vi.fn<Element["animate"]>>;

  function renderAnimation(active: boolean) {
    render(
      <PegSolitaireClearAnimation active={active} onComplete={onComplete}>
        <span data-peg="" />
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
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  test("完成したら、残ったペグを動かすこと", () => {
    renderAnimation(true);

    const animated = animate.mock.contexts;

    expect(animated).toEqual([document.querySelector("[data-peg]")]);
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
