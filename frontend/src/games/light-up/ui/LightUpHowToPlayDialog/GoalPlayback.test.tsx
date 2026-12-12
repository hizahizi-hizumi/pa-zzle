import { act, cleanup, render, screen, within } from "@testing-library/react";
import { goalBulbCount } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS } = _private;

function countBulbs(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .filter((cell) => cell.getAttribute("aria-label")?.includes("電球")).length;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(<GoalPlayback />);
  });

  test("何も置いていない盤面から始めること", () => {
    const bulbs = countBulbs();

    expect(bulbs).toBe(0);
  });

  test("間を置いて電球を1つずつ置いていくこと", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS + GOAL_PLACE_INTERVAL_MS);
    });

    const bulbs = countBulbs();

    expect(bulbs).toBe(2);
  });

  test("最後には答えの電球を全部置くこと", () => {
    act(() => {
      vi.advanceTimersByTime(
        GOAL_START_HOLD_MS + goalBulbCount * GOAL_PLACE_INTERVAL_MS,
      );
    });

    const bulbs = countBulbs();

    expect(bulbs).toBe(goalBulbCount);
  });
});
