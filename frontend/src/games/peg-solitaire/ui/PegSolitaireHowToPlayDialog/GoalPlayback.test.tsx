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
} from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_JUMP_INTERVAL_MS, goalJumpCount } = _private;

function countPegs(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" })).getAllByRole(
    "button",
    { name: /ペグ$/ },
  ).length;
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

    test("始めの盤面から、間を置いて1手ずつ跳び、最後の1つにすること", () => {
      const pegCounts = [countPegs()];
      for (let jumped = 0; jumped < goalJumpCount; jumped += 1) {
        act(() => {
          vi.advanceTimersByTime(
            jumped === 0 ? GOAL_START_HOLD_MS : GOAL_JUMP_INTERVAL_MS,
          );
        });
        pegCounts.push(countPegs());
      }

      expect(pegCounts).toEqual([5, 4, 3, 2, 1]);
    });

    test("途中で盤面を押すと最後の姿へ飛ばし、見せ直すボタンで始めに戻ること", () => {
      fireEvent.click(screen.getByLabelText("最後の1つになった姿まで飛ばす"));
      const skippedCount = countPegs();
      fireEvent.click(
        screen.getByRole("button", { name: "始まりの盤面から見せ直す" }),
      );

      const replayedCount = countPegs();

      expect(skippedCount).toBe(1);
      expect(replayedCount).toBe(5);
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

    test("途中を見せずに、最後の1つになった盤へ替えること", () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });

      const pegCount = countPegs();

      expect(pegCount).toBe(1);
    });
  });
});
