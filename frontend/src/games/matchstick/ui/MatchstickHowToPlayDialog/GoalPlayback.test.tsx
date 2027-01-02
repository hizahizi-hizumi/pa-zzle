import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  _private,
  GoalPlayback,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/GoalPlayback";

const { GOAL_STEP_INTERVAL_MS, goalFigures } = _private;

const skipLabel = "正しい式になった姿まで飛ばす";

/** 盤面に見えている棒の位置。 */
function listSticks(): (string | null)[] {
  return screen
    .getAllByLabelText(/文字目/)
    .map((target) => target.getAttribute("aria-label"));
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

    test("棒を持つ・置くを間を置いて1つずつ見せ、正しい式になったら飛ばす面を外すこと", () => {
      const skippableBefore = screen.queryByLabelText(skipLabel);
      const shownSticks = [listSticks()];
      for (let step = 1; step < goalFigures.length; step += 1) {
        act(() => {
          vi.advanceTimersByTime(GOAL_STEP_INTERVAL_MS);
        });
        shownSticks.push(listSticks());
      }

      const skippableAfter = screen.queryByLabelText(skipLabel);
      const [start, held, solved] = shownSticks;

      expect(shownSticks).toHaveLength(3);
      expect(start).toContain("1文字目 右上の棒");
      expect(held).toContain("1文字目 右上の持っている棒");
      expect(held).toContain("1文字目 左下のへこんだ場所");
      expect(solved).toContain("1文字目 左下の棒");
      expect(solved).not.toContain("1文字目 右上の棒");
      expect(skippableBefore).not.toBeNull();
      expect(skippableAfter).toBeNull();
    });

    test("途中で盤面を押すと正しい式まで飛ばし、見せ直すボタンで始めの式に戻ること", () => {
      const startSticks = listSticks();
      fireEvent.click(screen.getByLabelText(skipLabel));
      const skippedSticks = listSticks();
      fireEvent.click(
        screen.getByRole("button", { name: "始まりの盤面から見せ直す" }),
      );

      const replayedSticks = listSticks();

      expect(startSticks).toContain("1文字目 右上の棒");
      expect(skippedSticks).toContain("1文字目 左下の棒");
      expect(skippedSticks).not.toContain("1文字目 右上の棒");
      expect(replayedSticks).toEqual(startSticks);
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

    test("途中を見せずに、正しい式へ替えること", () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_STEP_INTERVAL_MS);
      });

      const skippable = screen.queryByLabelText(skipLabel);
      const sticks = listSticks();

      expect(skippable).toBeNull();
      expect(sticks).toContain("1文字目 左下の棒");
      expect(sticks).not.toContain("1文字目 右上の棒");
    });
  });
});
