import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalBulbCells } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PLACE_INTERVAL_MS } = _private;
const goalBulbCount = goalBulbCells.length;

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

  test("飛ばすと、照らし終えた姿にして見せ直すボタンを出すこと", () => {
    // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
    fireEvent.click(screen.getByLabelText("照らし終えた姿まで飛ばす"));

    const bulbs = countBulbs();

    expect(bulbs).toBe(goalBulbCount);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "始まりの盤面から見せ直す",
      }).disabled,
    ).toBe(false);
  });
});
