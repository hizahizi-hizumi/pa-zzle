import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { goalLines } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/GoalPlayback";

const { GOAL_START_HOLD_MS, GOAL_LINE_INTERVAL_MS } = _private;

function countLines(): number {
  return screen
    .getByRole("img", { name: "ゴールの盤面" })
    .querySelectorAll("[data-line]").length;
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("間を置いてから、線を1本ずつ引くこと", () => {
      const before = countLines();
      advanceTime(GOAL_START_HOLD_MS);
      advanceTime(GOAL_LINE_INTERVAL_MS);
      const after = countLines();

      expect([before, after]).toEqual([0, 2]);
    });

    test("飛ばすと、全部つないだ姿にして見せ直せるようにすること", () => {
      // 飛ばす面は指とマウスだけで受け、読み上げには出さないので、名前で探す。
      fireEvent.click(screen.getByLabelText("つなぎ終えた姿まで飛ばす"));
      const replay = screen.getByRole<HTMLButtonElement>("button", {
        name: "始まりの盤面から見せ直す",
      });

      expect(countLines()).toBe(goalLines.length);
      expect(replay.disabled).toBe(false);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.stubGlobal("matchMedia", () => ({ matches: true }));
      render(<GoalPlayback />);
    });

    test("間を置いてから、全部つないだ姿を一度に見せること", () => {
      advanceTime(GOAL_START_HOLD_MS);
      const lineCount = countLines();

      expect(lineCount).toBe(goalLines.length);
    });
  });
});
