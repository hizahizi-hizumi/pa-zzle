import { act, cleanup, render } from "@testing-library/react";

import {
  _private,
  FleetPuzzleClearAnimation,
} from "@/games/fleet-puzzle/ui/board/clear/FleetPuzzleClearAnimation";

const { CLEAR_REDUCED_MOTION_HOLD_MS } = _private;

describe("FleetPuzzleClearAnimation", () => {
  const onComplete = vi.fn();

  function renderAnimation(active: boolean) {
    render(
      <FleetPuzzleClearAnimation
        active={active}
        stepCount={1}
        onComplete={onComplete}
      >
        <span />
      </FleetPuzzleClearAnimation>,
    );
  }

  beforeEach(() => {
    onComplete.mockClear();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true }) as MediaQueryList),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らす設定で完成演出に入った場合", () => {
    beforeEach(() => {
      renderAnimation(true);
    });

    test("完成した盤面を見せている間は、完了を通知しないこと", () => {
      act(() => vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS - 1));

      expect(onComplete).not.toHaveBeenCalled();
    });

    test("完成した盤面を見せてから、完了を通知すること", () => {
      act(() => vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS));

      expect(onComplete).toHaveBeenCalledOnce();
    });
  });

  describe("完成演出に入っていない場合", () => {
    beforeEach(() => {
      renderAnimation(false);
    });

    test("完了を通知しないこと", () => {
      act(() => vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS));

      expect(onComplete).not.toHaveBeenCalled();
    });
  });
});
