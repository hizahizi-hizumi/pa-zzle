import { act, cleanup, render } from "@testing-library/react";

import {
  FILLED_FRAME_HOLD_MS,
  PackingPuzzleClearAnimation,
} from "@/games/packing-puzzle/ui/board/clear/PackingPuzzleClearAnimation";

const onComplete = vi.fn();

beforeEach(() => {
  onComplete.mockClear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PackingPuzzleClearAnimation", () => {
  const cases = [
    ["詰め終わった盤面を見せる間が過ぎるまで完了を知らせないこと", true, 1, 0],
    ["詰め終わった盤面を見せた後に完了を知らせること", true, 0, 1],
    ["クリアしていない盤面では完了を知らせないこと", false, 0, 0],
  ] as const;

  test.each(cases)("%s", (_, active, remainingMs, expectedCount) => {
    render(
      <PackingPuzzleClearAnimation active={active} onComplete={onComplete}>
        <p>盤面</p>
      </PackingPuzzleClearAnimation>,
    );
    act(() => {
      vi.advanceTimersByTime(FILLED_FRAME_HOLD_MS - remainingMs);
    });

    expect(onComplete).toHaveBeenCalledTimes(expectedCount);
  });
});
