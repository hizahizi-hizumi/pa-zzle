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
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { GOAL_START_HOLD_MS, GOAL_PRESS_INTERVAL_MS, goalFigures } = _private;

function countCells(state: string): number {
  return within(screen.getByRole("img", { name: "ゴールの盤面" }))
    .getAllByRole("button")
    .filter((cell) => cell.getAttribute("aria-label")?.includes(state)).length;
}

let finishAnimations: () => void = () => {};
const animate = vi.fn(function createPendingAnimation(): Animation {
  let resolve: () => void = () => {};
  const finished = new Promise<void>((done) => {
    resolve = done;
  });
  const previous = finishAnimations;
  finishAnimations = () => {
    previous();
    resolve();
  };
  return { finished, cancel: vi.fn() } as unknown as Animation;
});

function countMoonlightSweeps(): number {
  return animate.mock.contexts.filter((element) =>
    (element as Element).hasAttribute("data-moonlight"),
  ).length;
}

async function finishClearAnimation(): Promise<void> {
  await act(async () => {
    finishAnimations();
    await Promise.resolve();
  });
  await act(async () => {
    await vi.runOnlyPendingTimersAsync();
  });
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.mocked(playSound).mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("GoalPlayback", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    animate.mockClear();
    finishAnimations = () => {};
    Element.prototype.animate = animate as unknown as Element["animate"];
  });

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("最初の盤面から、間を置いて1マスずつ押し、最後に明かりを全部消すこと", () => {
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

    test("全部消えたら、音を鳴らさずに月明かりの演出を流し、終わったら飛ばす面を外して見せ直すボタンを出すこと", async () => {
      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });
      for (let pressed = 2; pressed < goalFigures.length; pressed += 1) {
        act(() => {
          vi.advanceTimersByTime(GOAL_PRESS_INTERVAL_MS);
        });
      }
      const sweepCount = countMoonlightSweeps();
      const skippableBefore = screen.queryByLabelText("全部消えた姿まで飛ばす");
      await finishClearAnimation();

      const skippable = screen.queryByLabelText("全部消えた姿まで飛ばす");
      const replay = screen.queryByRole("button", {
        name: "始まりの盤面から見せ直す",
      });

      expect(sweepCount).toBe(25);
      expect(skippableBefore).not.toBeNull();
      expect(skippable).toBeNull();
      expect(replay).not.toBeNull();
      expect(playSound).not.toHaveBeenCalled();
    });

    test("途中で盤面を押すと、全部消えた盤面へ飛ばし、見せ直すボタンで最初の盤面に戻ること", () => {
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
