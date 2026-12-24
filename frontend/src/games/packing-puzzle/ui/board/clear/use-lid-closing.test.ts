import { act, cleanup, renderHook } from "@testing-library/react";

import {
  CLEAR_ANIMATION_MS,
  FILLED_TIN_HOLD_MS,
} from "@/games/packing-puzzle/ui/board/clear/clear-timing";
import { useLidClosing } from "@/games/packing-puzzle/ui/board/clear/use-lid-closing";

const onComplete = vi.fn();

beforeEach(() => {
  onComplete.mockClear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useLidClosing", () => {
  const cases = [
    ["詰め終わった缶を見せる間", FILLED_TIN_HOLD_MS - 1, false, 0],
    ["見せ終えた後", FILLED_TIN_HOLD_MS, true, 0],
    ["閉まった蓋を見せ終えた後", CLEAR_ANIMATION_MS, true, 1],
  ] as const;

  test.each(cases)(
    "%sの、蓋を閉めるかと完了の知らせを決めること",
    (_, elapsedMs, closing, completedCount) => {
      const { result } = renderHook(() => useLidClosing(true, onComplete));

      act(() => vi.advanceTimersByTime(elapsedMs));

      expect(result.current).toBe(closing);
      expect(onComplete).toHaveBeenCalledTimes(completedCount);
    },
  );

  test("クリアしていなければ、蓋を閉めず完了も知らせないこと", () => {
    const { result } = renderHook(() => useLidClosing(false, onComplete));

    act(() => vi.advanceTimersByTime(CLEAR_ANIMATION_MS));

    expect(result.current).toBe(false);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
