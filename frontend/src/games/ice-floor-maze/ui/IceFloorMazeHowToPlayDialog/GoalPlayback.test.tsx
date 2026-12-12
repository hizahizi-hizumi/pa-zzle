import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { goalFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/GoalPlayback";
import { playSound } from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

const { GOAL_START_HOLD_MS, slideStartsMs, playback } = _private;

const firstSlideAt = slideStartsMs[0]!;
const lastSlideAt = slideStartsMs.at(-1)!;

function finishNothing(): void {}

/** 完成演出の動き。終わらせる関数を残す。 */
let finishAnimations: () => void = finishNothing;
const animate = vi.fn(function createPendingAnimation(): Animation {
  let resolve: () => void = finishNothing;
  const finished = new Promise<void>(function keepResolve(done) {
    resolve = done;
  });
  const previous = finishAnimations;
  finishAnimations = function finishAll() {
    previous();
    resolve();
  };
  return {
    finished,
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as Animation;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  animate.mockClear();
  finishAnimations = finishNothing;
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
  vi.mocked(playSound).mockClear();
  Reflect.deleteProperty(Element.prototype, "animate");
});

function getGoal(): HTMLElement {
  return screen.getByRole("img", { name: "ゴールの盤面" });
}

function getPieceCell(): number {
  return Number(
    getGoal()
      .querySelector("[data-piece-cell]")
      ?.getAttribute("data-piece-cell"),
  );
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

function isReplayable(): boolean {
  return !getReplayButton().disabled;
}

function skip(): void {
  fireEvent.click(screen.getByLabelText("ゴールで止まった姿まで飛ばす"));
}

describe("GoalPlayback", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("開いた直後は、始まりの盤面を見せ、見せ直すボタンを出さないこと", () => {
      const pieceCell = getPieceCell();
      const replayable = isReplayable();

      expect(pieceCell).toBe(goalFigure.start);
      expect(replayable).toBe(false);
    });

    test("始まりの盤面を見せてから、1手目を本番の滑りと同じ止まる所へ滑らせること", () => {
      act(() => {
        vi.advanceTimersByTime(firstSlideAt);
      });
      const pieceCell = getPieceCell();

      expect(pieceCell).toBe(playback.states[1]?.position);
    });

    test("最後の手で、ゴールで止まること", () => {
      act(() => {
        vi.advanceTimersByTime(lastSlideAt);
      });
      const pieceCell = getPieceCell();

      expect(pieceCell).toBe(goalFigure.goal);
    });

    test("ゴールで止まったら本番の完成演出を返し、終わってから見せ直すボタンを出し、音を鳴らさないこと", async () => {
      act(() => {
        vi.advanceTimersByTime(lastSlideAt);
      });
      const replayableDuringClear = isReplayable();

      await act(async () => {
        finishAnimations();
        await vi.runAllTimersAsync();
      });
      const replayableAfterClear = isReplayable();

      expect(replayableDuringClear).toBe(false);
      expect(animate).toHaveBeenCalled();
      expect(replayableAfterClear).toBe(true);
      expect(playSound).not.toHaveBeenCalled();
    });

    describe("滑らせている途中の場合", () => {
      beforeEach(() => {
        act(() => {
          vi.advanceTimersByTime(firstSlideAt);
        });
      });

      test("盤面を押すと、ゴールで止まった姿へ飛ばし、見せ直すボタンを出すこと", () => {
        skip();
        const pieceCell = getPieceCell();
        const replayable = isReplayable();

        expect(pieceCell).toBe(goalFigure.goal);
        expect(replayable).toBe(true);
      });
    });

    describe("ゴールで止まった姿へ飛ばした場合", () => {
      beforeEach(() => {
        skip();
      });

      test("見せ直すボタンを押すと、始まりの盤面から見せ直すこと", () => {
        fireEvent.click(getReplayButton());
        const pieceCell = getPieceCell();

        expect(pieceCell).toBe(goalFigure.start);
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せてから、ゴールで止まった盤面を動かさずに見せること", () => {
      const before = getPieceCell();

      act(() => {
        vi.advanceTimersByTime(GOAL_START_HOLD_MS);
      });
      const after = getPieceCell();
      const replayable = isReplayable();

      expect(before).toBe(goalFigure.start);
      expect(after).toBe(goalFigure.goal);
      expect(animate).not.toHaveBeenCalled();
      expect(replayable).toBe(true);
    });
  });
});
