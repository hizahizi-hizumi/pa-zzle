import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalPlacementCount } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS } = _private;

function countEmptyCells(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .filter((cell) => cell.getAttribute("aria-label")?.endsWith("空き")).length;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    render(<GoalPlayback />);
  });

  test("始まりの盤面から、間を置いて数字を1つずつ置いていくこと", () => {
    const emptyAtStart = countEmptyCells();
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS + GOAL_PLACE_INTERVAL_MS);
    });

    expect(emptyAtStart).toBe(goalPlacementCount);
    expect(countEmptyCells()).toBe(goalPlacementCount - 2);
  });

  test("最後には全部のマスを埋めること", () => {
    act(() => {
      vi.advanceTimersByTime(
        GOAL_START_HOLD_MS + goalPlacementCount * GOAL_PLACE_INTERVAL_MS,
      );
    });

    expect(countEmptyCells()).toBe(0);
  });

  test("盤面を押すと、つなぎ終えた姿まで飛ばすこと", () => {
    fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));

    expect(countEmptyCells()).toBe(0);
  });
});
