import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { goalTentCount } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/tents/ui/TentsHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PITCH_INTERVAL_MS } = _private;

function countTents(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button", { hidden: true })
    .filter((cell) => cell.getAttribute("aria-label")?.includes("テント"))
    .length;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    render(<GoalPlayback />);
  });

  test("何も置いていない盤面から始めること", () => {
    const tents = countTents();

    expect(tents).toBe(0);
  });

  test("間を置いてテントを1つずつ張っていくこと", () => {
    act(() => {
      vi.advanceTimersByTime(GOAL_START_HOLD_MS + GOAL_PITCH_INTERVAL_MS);
    });

    const tents = countTents();

    expect(tents).toBe(2);
  });

  test("盤面を押すと、全部張った姿まで飛ばすこと", () => {
    fireEvent.click(screen.getByLabelText("全部張った姿まで飛ばす"));

    const tents = countTents();

    expect(tents).toBe(goalTentCount);
  });
});
