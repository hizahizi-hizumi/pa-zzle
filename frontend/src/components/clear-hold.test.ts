import { act, cleanup, renderHook } from "@testing-library/react";

import { useClearHold } from "@/components/clear-hold";

const durations = { animationMs: 1_900, reducedMotionMs: 900 } as const;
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
    ["完成した盤面を見せている間は、完了を知らせない", true, -1, 0],
    ["完成した盤面を見せ終えると、完了を1回知らせる", true, 0, 1],
    ["クリアしていない間は、完了を知らせない", false, 0, 0],
  ] as const;

  test.each(cases)("%sこと", (_, clearing, offsetMs, completedCount) => {
    renderHook(() => useClearHold(clearing, durations, onComplete));

    act(() => vi.advanceTimersByTime(durations.animationMs + offsetMs));

    expect(onComplete).toHaveBeenCalledTimes(completedCount);
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
    });

    test("演出を待たずに完了を知らせること", () => {
      renderHook(() => useClearHold(true, durations, onComplete));

      act(() => vi.advanceTimersByTime(durations.reducedMotionMs));

      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });
});
