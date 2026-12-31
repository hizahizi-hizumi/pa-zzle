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
} from "@/games/make-24/ui/Make24HowToPlayDialog/GoalPlayback";
import { goalFrames } from "@/games/make-24/ui/Make24HowToPlayDialog/goal-frames";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

const { GOAL_START_HOLD_MS, GOAL_PRESS_INTERVAL_MS } = _private;
const pressCount = goalFrames.length - 1;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
});

function advancePresses(count: number): void {
  for (let press = 0; press < count; press += 1) {
    act(() => {
      vi.advanceTimersByTime(
        press === 0 ? GOAL_START_HOLD_MS : GOAL_PRESS_INTERVAL_MS,
      );
    });
  }
}

function readFormula(): string {
  return Array.from(
    document.querySelectorAll("[data-written-token]"),
    (token) => token.textContent,
  ).join("");
}

function readPanel(): string | null {
  return (
    document.querySelector('section[aria-label="式"]')?.textContent ?? null
  );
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

    test("開いた直後は、途中まで書いた式を見せ、見せ直すボタンを出さないこと", () => {
      const formula = readFormula();
      const replayDisabled = getReplayButton().disabled;

      expect(formula).toBe("(7−1)×(");
      expect(replayDisabled).toBe(true);
    });

    test("始まりを見せた後、1つずつ書くこと", () => {
      advancePresses(2);

      const formula = readFormula();

      expect(formula).toBe("(7−1)×(12−");
    });

    test("書き終えたら、閉じかっこの入った24の姿を見せ、見せ直すボタンを出して飛ばす面を外すこと", () => {
      advancePresses(pressCount);

      const formula = readFormula();
      const replayDisabled = getReplayButton().disabled;
      const skipTarget = querySkipTarget();

      expect(formula).toBe("(7−1)×(12−8");
      expect(readPanel()).toBe("(7−1)×(12−8)=24");
      expect(screen.queryByText("24になった")).not.toBeNull();
      expect(replayDisabled).toBe(false);
      expect(skipTarget).toBeNull();
    });

    test("途中で盤面を押すと、残りを飛ばして24ができた姿を見せること", () => {
      advancePresses(1);
      fireEvent.click(querySkipTarget()!);

      const formula = readFormula();

      expect(formula).toBe("(7−1)×(12−8");
    });

    test("見せ直すと、途中まで書いた式から見せること", () => {
      fireEvent.click(querySkipTarget()!);
      fireEvent.click(getReplayButton());

      const formula = readFormula();

      expect(formula).toBe("(7−1)×(");
    });

    test("盤面のボタンを、画面の操作として受けないこと", () => {
      const board = screen.getByRole("img", { name: "ゴールの盤面" });

      expect(board.closest("[inert]")).not.toBeNull();
    });
  });

  describe("動きを減らす場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりを見せた後、途中を見せずに24ができた姿にすること", () => {
      advancePresses(1);

      const formula = readFormula();

      expect(formula).toBe("(7−1)×(12−8");
    });
  });
});
