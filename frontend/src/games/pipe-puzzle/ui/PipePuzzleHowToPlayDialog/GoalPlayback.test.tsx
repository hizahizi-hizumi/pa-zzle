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
} from "@/games/pipe-puzzle/ui/PipePuzzleHowToPlayDialog/GoalPlayback";

const goalCellCount = 9;
const { GOAL_START_HOLD_MS, GOAL_PRESS_INTERVAL_MS, goalPressCount } = _private;

function countDryPipes(): number {
  return within(
    screen.getByRole("img", { name: "ゴールの盤面" }),
  ).queryAllByRole("button", { name: /水なし/ }).length;
}

/** 画面の色で、水が届いているように見えるパイプ。 */
function countWetColoredPipes(): number {
  return document.querySelectorAll("[data-pipe] .text-play-own").length;
}

function advance(milliseconds: number): void {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    Element.prototype.animate = vi.fn<Element["animate"]>(
      () =>
        ({
          cancel: vi.fn(),
          finished: new Promise(() => {}),
        }) as unknown as Animation,
    );
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("最初の盤面から、間を置いて1本ずつ回し、最後に全部へ水を届けること", () => {
      const dryCounts = [countDryPipes()];
      advance(GOAL_START_HOLD_MS);
      dryCounts.push(countDryPipes());
      for (let pressed = 2; pressed <= goalPressCount; pressed += 1) {
        advance(GOAL_PRESS_INTERVAL_MS);
        dryCounts.push(countDryPipes());
      }

      expect(dryCounts).toEqual([5, 3, 2, 1, 0]);
    });

    test("最後まで見せ終えてから、見せ直すボタンを使えるようにすること", async () => {
      Element.prototype.animate = vi.fn<Element["animate"]>(
        () =>
          ({
            cancel: vi.fn(),
            finished: Promise.resolve(),
          }) as unknown as Animation,
      );
      const replay = screen.getByLabelText("始まりの盤面から見せ直す");
      const disabledWhilePlaying = replay.hasAttribute("disabled");
      advance(GOAL_START_HOLD_MS);
      for (let pressed = 2; pressed <= goalPressCount; pressed += 1) {
        advance(GOAL_PRESS_INTERVAL_MS);
      }
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      const disabledAfterClear = replay.hasAttribute("disabled");

      expect(disabledWhilePlaying).toBe(true);
      expect(disabledAfterClear).toBe(false);
    });

    test("途中で盤面を押すと、全部に水が届いた盤面へ飛ばし、見せ直すボタンで最初の盤面に戻ること", () => {
      advance(GOAL_START_HOLD_MS);
      fireEvent.click(screen.getByLabelText("全部に水が届いた姿まで飛ばす"));
      const skippedDryCount = countDryPipes();
      fireEvent.click(
        screen.getByRole("button", { name: "始まりの盤面から見せ直す" }),
      );

      const replayedDryCount = countDryPipes();
      const replayedWetColorCount = countWetColoredPipes();

      expect(skippedDryCount).toBe(0);
      expect(replayedDryCount).toBe(5);
      // しずくのマスを含めた、始まりの盤面で水の届いているパイプ。
      expect(replayedWetColorCount).toBe(goalCellCount - replayedDryCount);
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

    test("途中を見せずに、全部に水が届いた盤へ替えること", () => {
      advance(GOAL_START_HOLD_MS);

      const dryCount = countDryPipes();

      expect(dryCount).toBe(0);
    });
  });
});
