import { act, cleanup, renderHook } from "@testing-library/react";

import { CLEAR_ANIMATION_MS } from "@/games/packing-puzzle/ui/board/clear/clear-timing";
import { useClearHold } from "@/games/packing-puzzle/ui/board/clear/use-clear-hold";

const onComplete = vi.fn();

beforeEach(() => {
  onComplete.mockClear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useClearHold", () => {
  const cases = [
    [
      "クリアして、詰め終わった盤面を見せている間は、完了を知らせない",
      true,
      -1,
      0,
    ],
    [
      "クリアして、詰め終わった盤面を見せ終えると、完了を1回知らせる",
      true,
      0,
      1,
    ],
    ["クリアしていない間は、完了を知らせない", false, 0, 0],
  ] as const;

  test.each(cases)("%sこと", (_, clearing, offsetMs, completedCount) => {
    renderHook(() => useClearHold(clearing, onComplete));

    act(() => vi.advanceTimersByTime(CLEAR_ANIMATION_MS + offsetMs));

    expect(onComplete).toHaveBeenCalledTimes(completedCount);
  });
});
