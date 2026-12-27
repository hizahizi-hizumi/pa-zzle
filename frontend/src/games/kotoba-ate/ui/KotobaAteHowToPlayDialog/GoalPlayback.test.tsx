import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { goalFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import { GoalPlayback } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/GoalPlayback";
import { _private } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/GoalPlayback/GoalScene";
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

const { goalSteps } = _private;
const totalStepMs = goalSteps.reduce(
  (total, { intervalMs }) => total + intervalMs,
  0,
);
const firstWordMs = goalSteps
  .slice(0, goalSteps.findIndex(({ key }) => key.type === "submit") + 1)
  .reduce((total, { intervalMs }) => total + intervalMs, 0);
const replyMs = 3_000;
/** 1語目の返事が出そろい、2語目はまだ決定していない。 */
const firstReplyMs = 2_000;
const clearAnimationMs = 10_000;

function countMarkedWords(): number {
  return within(
    screen.getByRole("img", { name: "ゴールの盤面" }),
  ).queryAllByRole("img", {
    name: /回目 1文字目 .*(場所|入っていない)/,
    hidden: true,
  }).length;
}

function getReplayButton(): HTMLButtonElement {
  return screen.getByRole<HTMLButtonElement>("button", {
    name: "始まりの盤面から見せ直す",
    hidden: true,
  });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function keepAnimating(): Animation {
  return {
    finished: new Promise(() => {}),
    cancel() {},
  } as unknown as Animation;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.mocked(prefersReducedMotion).mockReturnValue(false);
});

describe("GoalPlayback", () => {
  describe("開いた直後の場合", () => {
    beforeEach(() => {
      render(<GoalPlayback />);
    });

    test("1文字だけ開いた盤面を見せ、見せ直すボタンは出さないこと", () => {
      const count = countMarkedWords();

      expect(count).toBe(0);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("1語ずつ入れて返事を見せていくこと", () => {
      advance(firstWordMs);
      advance(replyMs);

      const count = countMarkedWords();

      expect(count).toBe(1);
    });

    test("答えに着くと表記を見せて終わり、音は鳴らさないこと", () => {
      advance(totalStepMs);
      advance(replyMs);
      advance(clearAnimationMs);

      const spelling = screen.queryByText(goalFigure.answerSpelling);

      expect(spelling).not.toBeNull();
      expect(countMarkedWords()).toBe(goalFigure.guesses.length);
      expect(getReplayButton().disabled).toBe(false);
      expect(playSound).not.toHaveBeenCalled();
    });
  });

  describe("途中で盤面を押した場合", () => {
    beforeEach(() => {
      Element.prototype.animate = keepAnimating;
      render(<GoalPlayback />);
      advance(firstWordMs);
      advance(firstReplyMs);
      fireEvent.click(screen.getByLabelText("当てた姿まで飛ばす"));
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("残りの動きも飛ばして、当てた姿を見せること", () => {
      const spelling = screen.queryByText(goalFigure.answerSpelling);
      const count = countMarkedWords();

      expect(count).toBe(goalFigure.guesses.length);
      expect(spelling).not.toBeNull();
      expect(getReplayButton().disabled).toBe(false);
    });

    test("見せ直すと、1文字だけ開いた盤面から、返事をまた1文字ずつ見せること", () => {
      fireEvent.click(getReplayButton());
      const countAtStart = countMarkedWords();
      advance(firstWordMs);
      const countJustSubmitted = countMarkedWords();
      advance(replyMs);

      const countAfterReply = countMarkedWords();

      expect(countAtStart).toBe(0);
      expect(countJustSubmitted).toBe(0);
      expect(countAfterReply).toBe(1);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      vi.mocked(prefersReducedMotion).mockReturnValue(true);
      render(<GoalPlayback />);
    });

    test("始まりの盤面を見せた後、1文字ずつ入れずに当てた姿を見せること", () => {
      advance(goalSteps[0]!.intervalMs);

      const count = countMarkedWords();

      expect(count).toBe(goalFigure.guesses.length);
    });
  });
});
