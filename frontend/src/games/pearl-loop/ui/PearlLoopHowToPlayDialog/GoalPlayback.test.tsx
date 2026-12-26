import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { goalThreadCount } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/GoalPlayback";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, GOAL_THREAD_INTERVAL_MS } = _private;

const CLEAR_ANIMATION_MS = 10_000;

function getFigure(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function hasConstellation(): boolean {
  return getFigure().querySelector("[data-constellation]") !== null;
}

/** 開いた糸はマスを1つずつ、閉じた輪は始めのマスを数えずに並べるので、本数へ直して返す。 */
function countDrawnThreads(): number {
  const cells =
    getFigure()
      .querySelector("[data-thread]")
      ?.getAttribute("data-thread")
      ?.split(" ") ?? [];
  if (cells.length === 0) {
    return 0;
  }
  return cells.length === goalThreadCount ? goalThreadCount : cells.length - 1;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 読み上げ対象外なので role ではなくラベルで検索する。 */
function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText("星座ができた姿まで飛ばす");
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoalPlayback", () => {
  describe("動きを減らす設定でない場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(false);
      render(<GoalPlayback />);
    });

    test("何も引いていない盤面から始め、見せ直すボタンを出さないこと", () => {
      const drawn = countDrawnThreads();

      expect(drawn).toBe(0);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("始まりの盤面を見せた後、糸を1本ずつ引いていくこと", () => {
      const counts = [GOAL_START_HOLD_MS, GOAL_THREAD_INTERVAL_MS].map((ms) => {
        advance(ms);
        return countDrawnThreads();
      });

      expect(counts).toEqual([1, 2]);
    });

    test("引き終えると、星座の姿にし、見せ直すボタンだけを残すこと", () => {
      advance(GOAL_START_HOLD_MS + goalThreadCount * GOAL_THREAD_INTERVAL_MS);
      const finished = hasConstellation();
      advance(CLEAR_ANIMATION_MS);

      expect(finished).toBe(true);
      expect(hasConstellation()).toBe(true);
      expect(getReplayButton().disabled).toBe(false);
      expect(querySkipTarget()).toBeNull();
    });

    test("途中で飛ばすと、星座ができた姿を見せ、続きを引かないこと", () => {
      advance(GOAL_START_HOLD_MS);
      fireEvent.click(querySkipTarget() as HTMLElement);
      advance(GOAL_THREAD_INTERVAL_MS);

      expect(hasConstellation()).toBe(true);
      expect(querySkipTarget()).toBeNull();
    });

    test("見せ直すと、何も引いていない盤面からもう一度引くこと", () => {
      fireEvent.click(querySkipTarget() as HTMLElement);
      fireEvent.click(getReplayButton());
      const restarted = countDrawnThreads();
      advance(GOAL_START_HOLD_MS);

      expect(restarted).toBe(0);
      expect(hasConstellation()).toBe(false);
      expect(countDrawnThreads()).toBe(1);
      expect(getReplayButton().disabled).toBe(true);
    });
  });

  test("動きを減らす設定では、始まりの盤面から輪になった盤面へ1度だけ替え、マスの点を残すこと", () => {
    vi.mocked(prefersReducedMotion).mockReturnValue(true);
    render(<GoalPlayback />);

    const shown = [0, GOAL_START_HOLD_MS, CLEAR_ANIMATION_MS].map((ms) => {
      advance(ms);
      return hasConstellation() ? "constellation" : countDrawnThreads();
    });

    expect(shown).toEqual([0, goalThreadCount, goalThreadCount]);
    expect(getReplayButton().disabled).toBe(false);
  });
});
