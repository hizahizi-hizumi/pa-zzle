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
} from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog/GoalPlayback";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { GOAL_START_HOLD_MS, GOAL_MOVE_INTERVAL_MS, goalFigures } = _private;

const skipLabel = "全部黒になった姿まで飛ばす";
const replayLabel = "始まりの盤面から見せ直す";

function countWhites(): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button")
    .filter((cell) => cell.getAttribute("aria-label")?.endsWith("白")).length;
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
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

    test("間に白の打ち返しをはさんで、空いたマスの無い全部黒の盤まで、音を鳴らさずに進むこと", () => {
      const sides = goalFigures
        .slice(1)
        .map(({ session }) => session.lastPlacement?.side);
      const whiteCounts = [countWhites()];
      advance(GOAL_START_HOLD_MS);
      whiteCounts.push(countWhites());
      for (let shown = 2; shown < goalFigures.length; shown += 1) {
        advance(GOAL_MOVE_INTERVAL_MS);
        whiteCounts.push(countWhites());
      }

      const emptyCells = screen.queryAllByRole("button", { name: /空き$/ });

      expect(sides).toEqual(["black", "white", "black", "black"]);
      expect(whiteCounts.at(-1)).toBe(0);
      expect(whiteCounts[2]).toBeGreaterThan(whiteCounts[1]!);
      expect(emptyCells).toHaveLength(0);
      expect(playSound).not.toHaveBeenCalled();
    });

    test("最後まで進み、クリア演出が終わってから、見せ直すボタンを使えるようにすること", () => {
      for (let shown = 0; shown < goalFigures.length; shown += 1) {
        advance(GOAL_MOVE_INTERVAL_MS);
      }

      const replay = screen.queryByRole<HTMLButtonElement>("button", {
        name: replayLabel,
      });

      expect(replay?.disabled).toBe(false);
    });

    test("途中で盤面を押すと、全部黒の盤面へ飛ばし、見せ直すボタンで最初の盤面に戻ること", () => {
      advance(GOAL_START_HOLD_MS);
      fireEvent.click(screen.getByLabelText(skipLabel));
      const skippedWhites = countWhites();
      fireEvent.click(screen.getByRole("button", { name: replayLabel }));

      const replayedWhites = countWhites();

      expect(skippedWhites).toBe(0);
      expect(replayedWhites).toBe(8);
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

    test("途中を見せずに、全部黒の盤へ替えること", () => {
      advance(GOAL_START_HOLD_MS);

      const whites = countWhites();

      expect(whites).toBe(0);
    });
  });
});
