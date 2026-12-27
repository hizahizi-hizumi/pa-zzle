import { act, cleanup, render } from "@testing-library/react";

import { NurikabeClearAnimation } from "@/games/nurikabe/ui/board/clear/NurikabeClearAnimation";

const reducedMotionHoldMs = 1_500;

function renderAnimation(active: boolean, onComplete: () => void) {
  render(
    <NurikabeClearAnimation active={active} onComplete={onComplete}>
      <span data-clear-wave-step={0} />
    </NurikabeClearAnimation>,
  );
}

describe("NurikabeClearAnimation", () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      renderAnimation(true, onComplete);
    });

    test("解き終えた盤面を見せている間は、完了を通知しないこと", () => {
      act(() => vi.advanceTimersByTime(reducedMotionHoldMs - 1));

      expect(onComplete).not.toHaveBeenCalled();
    });

    test("見せ終えたら、完了を通知すること", () => {
      act(() => vi.advanceTimersByTime(reducedMotionHoldMs));

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => renderAnimation(false, onComplete));

    test("完了を通知しないこと", () => {
      act(() => vi.runAllTimers());

      expect(onComplete).not.toHaveBeenCalled();
    });
  });
});
