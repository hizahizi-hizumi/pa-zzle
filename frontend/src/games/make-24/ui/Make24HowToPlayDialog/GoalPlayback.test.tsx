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
} from "@/games/make-24/ui/Make24HowToPlayDialog/GoalPlayback";
import { playSound } from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, goalFrameStartTimes } = _private;
const solvedAt = goalFrameStartTimes.at(-1)!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  vi.mocked(playSound).mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
});

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function listCardNames(): (string | null)[] {
  return Array.from(document.querySelectorAll("[data-key-target^=card]")).map(
    (card) => card.getAttribute("aria-label"),
  );
}

function isGold(): boolean {
  return document.querySelector("[data-gold-bar]") !== null;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
  });
}

function querySkipTarget(): HTMLElement | null {
  return screen.queryByLabelText("24ができた姿まで飛ばす");
}

describe("GoalPlayback", () => {
  describe("動きを減らさない場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("開いた直後は、始まりの4つの数を見せ、見せ直すボタンを出さないこと", () => {
      const names = listCardNames();
      const replayDisabled = getReplayButton().disabled;

      expect(names).toEqual(["1", "2", "4", "10"]);
      expect(replayDisabled).toBe(true);
    });

    test("始まりを見せた後、1回ずつ押して1手目の数を作ること", () => {
      advance(goalFrameStartTimes[3]!);

      const names = listCardNames();

      expect(names).toEqual(["1", "8、10−2", "4"]);
    });

    test("最後の手まで、金の延べ棒を見せないこと", () => {
      advance(solvedAt - 1);

      const gold = isGold();

      expect(gold).toBe(false);
    });

    test("最後の手で金の延べ棒を見せ、終わったら見せ直すボタンを出して飛ばす面を外すこと", () => {
      advance(solvedAt);
      advance(0);

      const gold = isGold();
      const replayDisabled = getReplayButton().disabled;
      const skipTarget = querySkipTarget();

      expect(gold).toBe(true);
      expect(replayDisabled).toBe(false);
      expect(skipTarget).toBeNull();
    });

    test("最後まで、音を鳴らさないこと", () => {
      advance(solvedAt);

      expect(playSound).not.toHaveBeenCalled();
    });

    test("途中で盤面を押すと、残りを飛ばして24ができた姿を見せること", () => {
      advance(GOAL_START_HOLD_MS);
      fireEvent.click(querySkipTarget()!);

      const gold = isGold();
      const replayDisabled = getReplayButton().disabled;

      expect(gold).toBe(true);
      expect(replayDisabled).toBe(false);
    });

    test("見せ直すと、始まりの4つの数から見せること", () => {
      fireEvent.click(querySkipTarget()!);
      fireEvent.click(getReplayButton());

      const names = listCardNames();

      expect(names).toEqual(["1", "2", "4", "10"]);
    });

    test("盤面のボタンを、画面の操作として受けないこと", () => {
      const board = within(
        screen.getByRole("img", { name: "ゴールの盤面" }),
      ).getByRole("group");

      expect(board.closest("[inert]")).not.toBeNull();
    });
  });

  describe("動きを減らす場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりを見せている間は、始まりの4つの数のままにすること", () => {
      advance(GOAL_START_HOLD_MS - 1);

      const names = listCardNames();

      expect(names).toEqual(["1", "2", "4", "10"]);
    });

    test("始まりを見せた後、途中を見せずに24ができた姿にすること", () => {
      advance(GOAL_START_HOLD_MS);

      const gold = isGold();
      const replayDisabled = getReplayButton().disabled;

      expect(gold).toBe(true);
      expect(replayDisabled).toBe(false);
    });
  });
});
