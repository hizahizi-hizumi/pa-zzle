import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  _private,
  GoalPlayback,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_PRESS_INTERVAL_MS, goalFigures } = _private;

function countCells(state: string): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button")
    .filter((cell) => cell.getAttribute("aria-label")?.includes(state)).length;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("始めの盤から、間を置いて1マスずつ押し、最後に明かりを全部消すこと", () => {
      const markCounts = [countCells("灯 印")];
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });
      markCounts.push(countCells("灯 印"));
      for (let pressed = 2; pressed < goalFigures.length; pressed += 1) {
        act(() => {
          vi.advanceTimersByTime(GOAL_PRESS_INTERVAL_MS);
        });
        markCounts.push(countCells("灯 印"));
      }

      const litCount = countCells("点灯");

      expect(markCounts).toEqual([0, 1, 2, 3]);
      expect(litCount).toBe(0);
    });

    test("途中で盤面を押すと、全部消えた盤面へ飛ばし、見せ直すボタンで始めの盤面に戻ること", () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });
      fireEvent.click(screen.getByLabelText("全部消えた姿まで飛ばす"));
      const skippedLitCount = countCells("点灯");
      fireEvent.click(
        screen.getByRole("button", { name: "始まりの盤面から見せ直す" }),
      );

      const markCount = countCells("灯 印");

      expect(skippedLitCount).toBe(0);
      expect(markCount).toBe(0);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(<GoalPlayback />);
    });

    test("途中を見せずに、全部消えた盤へ替えること", () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });

      const markCount = countCells("灯 印");
      const litCount = countCells("点灯");

      expect(markCount).toBe(goalFigures.length - 1);
      expect(litCount).toBe(0);
    });
  });
});
