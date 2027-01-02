import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { goalMoves } from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/rope-untangle/ui/RopeUntangleHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_MOVE_INTERVAL_MS } = _private;

const replayLabel = "始まりの盤面から見せ直す";

function countTangledRopes(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll('[data-rope-tone="tangled"]').length;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "performance",
      ],
    });
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("最初の盤面から、間を置いて1手ずつ動かし、最後に全部ほどくこと", () => {
      const tangledCounts = [countTangledRopes()];
      for (const [index] of goalMoves.entries()) {
        act(() => {
          vi.advanceTimersByTime(
            index === 0 ? GOAL_START_HOLD_MS : GOAL_MOVE_INTERVAL_MS / 2,
          );
        });
        // 端が穴に着いてから、ほどけた色に変わる。
        act(() => {
          vi.advanceTimersByTime(GOAL_MOVE_INTERVAL_MS / 2);
        });
        tangledCounts.push(countTangledRopes());
      }

      expect(tangledCounts[0]).toBeGreaterThan(0);
      expect(tangledCounts.at(-1)).toBe(0);
      expect(tangledCounts.at(-2)).toBeGreaterThan(0);
    });

    test("途中で盤面を押すと、全部ほどけた盤面へ飛ばし、見せ直すボタンで最初の盤面に戻ること", () => {
      fireEvent.click(screen.getByLabelText("全部ほどけた姿まで飛ばす"));
      const skippedTangledCount = countTangledRopes();
      fireEvent.click(screen.getByRole("button", { name: replayLabel }));

      const replayedTangledCount = countTangledRopes();

      expect(skippedTangledCount).toBe(0);
      expect(replayedTangledCount).toBeGreaterThan(0);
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

    test("途中を見せずに、全部ほどけた盤面へ替えること", () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });

      const tangledCount = countTangledRopes();

      expect(tangledCount).toBe(0);
    });
  });
});
