import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { nanpureTutorial } from "@/games/nanpure/tutorial/tutorial";
import { createNanpureExampleSession } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import { goalBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import {
  _private,
  GoalPlayback,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/GoalPlayback";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, GOAL_ENTER_INTERVAL_MS, GOAL_CLEAR_DELAY_MS } =
  _private;

const { clues, solution } = createNanpureExampleSession(goalBoard).problem;
const clueCount = clues.filter((cell) => cell !== null).length;
const enteredCount = clues.length - clueCount;
const fillMs = GOAL_START_HOLD_MS + enteredCount * GOAL_ENTER_INTERVAL_MS;

function countDrawnDigits(): { clue: number; entered: number } {
  const board = screen.getByRole("img", { name: "ゴールの盤面" });
  return {
    clue: board.querySelectorAll('[data-nanpure-digit="clue"]').length,
    entered: board.querySelectorAll('[data-nanpure-digit="entered"]').length,
  };
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

/** 読み上げ対象外なので role ではなくラベルで検索する。 */
function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText("埋め終えた姿まで飛ばす");
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const cancel = vi.fn();
function createUnfinishedAnimation(): Animation {
  return { finished: new Promise(() => {}), cancel } as unknown as Animation;
}
const animate = vi.fn(createUnfinishedAnimation);

beforeEach(() => {
  cancel.mockClear();
  animate.mockReset();
  animate.mockImplementation(createUnfinishedAnimation);
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("GoalPlayback", () => {
  test("遊び方のゴールはチュートリアルと同じ解を使うこと", () => {
    const tutorialSolution = nanpureTutorial.goal().board;

    expect(solution).toEqual(tutorialSolution);
  });

  describe("動きを減らす設定でない場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.mocked(prefersReducedMotion).mockReturnValue(false);
      render(<GoalPlayback />);
    });

    test("始まりの盤面の最初からある数字だけを見せ、見せ直すボタンを押せなくすること", () => {
      const drawn = countDrawnDigits();

      expect(drawn).toEqual({ clue: clueCount, entered: 0 });
      expect(getReplayButton().disabled).toBe(true);
    });

    test("始まりの盤面を見せた後、数字を1つずつ入れていくこと", () => {
      advance(GOAL_START_HOLD_MS + GOAL_ENTER_INTERVAL_MS);

      expect(countDrawnDigits().entered).toBe(1);
    });

    test("埋まり切ると、ゴールの盤面を見せ、見せ直すボタンを出し、少し置いてクリア演出を始めること", () => {
      advance(fillMs);
      const startedBeforeDelay = animate.mock.calls.length;

      advance(GOAL_CLEAR_DELAY_MS);

      expect(countDrawnDigits()).toEqual({
        clue: clueCount,
        entered: enteredCount,
      });
      expect(getReplayButton().disabled).toBe(false);
      expect(startedBeforeDelay).toBe(0);
      expect(animate).toHaveBeenCalledOnce();
    });

    describe("クリア演出を見終えた場合", () => {
      beforeEach(async () => {
        animate.mockImplementation(
          () =>
            ({ finished: Promise.resolve(), cancel }) as unknown as Animation,
        );
        advance(fillMs + GOAL_CLEAR_DELAY_MS);
        await act(async () => {});
        act(() => {
          vi.runOnlyPendingTimers();
        });
      });

      test("埋め終えた姿のまま、盤面を押す所を消し、見せ直すボタンだけを残すこと", () => {
        const skipTarget = querySkipTarget();

        expect(skipTarget).toBeNull();
        expect(countDrawnDigits().entered).toBe(enteredCount);
        expect(getReplayButton().disabled).toBe(false);
      });
    });

    describe("埋めている途中の場合", () => {
      beforeEach(() => {
        advance(GOAL_START_HOLD_MS + GOAL_ENTER_INTERVAL_MS);
      });

      test("盤面を押すと、すぐ埋め終えた姿にし、見せ直すボタンを出し、盤面を押す所を消すこと", () => {
        fireEvent.click(querySkipTarget() as HTMLElement);
        const enteredDigits = countDrawnDigits().entered;
        const replayDisabled = getReplayButton().disabled;
        const skipTarget = querySkipTarget();

        expect(enteredDigits).toBe(enteredCount);
        expect(replayDisabled).toBe(false);
        expect(skipTarget).toBeNull();
      });

      test("盤面を押すと、その後、クリア演出を再生しないこと", () => {
        fireEvent.click(querySkipTarget() as HTMLElement);
        advance(fillMs + GOAL_CLEAR_DELAY_MS);

        expect(animate).not.toHaveBeenCalled();
      });
    });

    describe("クリア演出の途中の場合", () => {
      beforeEach(() => {
        advance(fillMs + GOAL_CLEAR_DELAY_MS);
      });

      test("盤面を押すと、クリア演出を止め、盤面を押す所を消すこと", () => {
        fireEvent.click(querySkipTarget() as HTMLElement);

        expect(cancel).toHaveBeenCalledOnce();
        expect(querySkipTarget()).toBeNull();
      });

      test("見せ直すと、始まりの盤面に戻り、盤面を押して飛ばせるようになること", () => {
        fireEvent.click(getReplayButton());

        expect(countDrawnDigits().entered).toBe(0);
        expect(getReplayButton().disabled).toBe(true);
        expect(querySkipTarget()).not.toBeNull();
      });
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を短く見せてから、1つずつ入れずにゴールの盤面を一度に見せること", () => {
      advance(GOAL_START_HOLD_MS - 1);
      const beforeHold = countDrawnDigits().entered;

      advance(1);

      expect(beforeHold).toBe(0);
      expect(countDrawnDigits().entered).toBe(enteredCount);
    });
  });
});
