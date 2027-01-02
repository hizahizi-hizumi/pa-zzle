import { act, cleanup, renderHook } from "@testing-library/react";

import {
  CLEAR_ANIMATION_MS,
  CLEAR_REDUCED_MOTION_HOLD_MS,
} from "@/games/tangram/ui/board/clear/clear-timing";
import { useClearHold } from "@/games/tangram/ui/board/clear/use-clear-hold";

const onComplete = vi.fn();

beforeEach(() => {
  onComplete.mockClear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("useClearHold", () => {
  const cases = [
    ["クリアして、埋まった影を見せている間は、完了を知らせない", true, -1, 0],
    ["クリアして、埋まった影を見せ終えると、完了を1回知らせる", true, 0, 1],
    ["クリアしていない間は、完了を知らせない", false, 0, 0],
  ] as const;

  test.each(cases)("%sこと", (_, clearing, offsetMs, completedCount) => {
    renderHook(() => useClearHold(clearing, onComplete));

    act(() => vi.advanceTimersByTime(CLEAR_ANIMATION_MS + offsetMs));

    expect(onComplete).toHaveBeenCalledTimes(completedCount);
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    test("光を待たずに完了を知らせること", () => {
      renderHook(() => useClearHold(true, onComplete));

      act(() => vi.advanceTimersByTime(CLEAR_REDUCED_MOTION_HOLD_MS));

      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });
});
