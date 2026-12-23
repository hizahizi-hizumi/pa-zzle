import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { goalFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import {
  _private,
  GoalPlayback,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/GoalPlayback";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  prefersReducedMotion: vi.fn(() => false),
}));

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
}));

const { goalSteps } = _private;
const totalStepMs = goalSteps.reduce(
  (total, { intervalMs }) => total + intervalMs,
  0,
);
const firstWordMs = goalSteps
  .slice(0, 5)
  .reduce((total, { intervalMs }) => total + intervalMs, 0);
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

    test("最初の言葉だけの盤面を見せ、見せ直すボタンは出さないこと", () => {
      const count = countMarkedWords();

      expect(count).toBe(0);
      expect(getReplayButton().disabled).toBe(true);
    });

    test("1語ずつ入れて色を付けていくこと", () => {
      advance(firstWordMs);

      const count = countMarkedWords();

      expect(count).toBe(1);
    });

    test("答えに着くと表記を見せて終わり、音は鳴らさないこと", () => {
      advance(totalStepMs);
      advance(clearAnimationMs);

      const spelling = screen.queryByText(goalFigure.answerSpelling);

      expect(spelling).not.toBeNull();
      expect(countMarkedWords()).toBe(goalFigure.guesses.length);
      expect(getReplayButton().disabled).toBe(false);
      expect(playSound).not.toHaveBeenCalled();
      expect(playLayeredSound).not.toHaveBeenCalled();
    });
  });

  describe("途中で盤面を押した場合", () => {
    beforeEach(() => {
      Element.prototype.animate = keepAnimating;
      render(<GoalPlayback />);
      advance(firstWordMs);
      fireEvent.click(screen.getByLabelText("当てた姿まで飛ばす"));
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("残りの動きも飛ばして、当てた姿を見せること", () => {
      const turningFlaps = document.querySelectorAll(".contents");
      const count = countMarkedWords();

      expect(count).toBe(goalFigure.guesses.length);
      expect(turningFlaps).toHaveLength(0);
      expect(getReplayButton().disabled).toBe(false);
    });

    test("見せ直すと、最初の言葉だけの盤面に戻ること", () => {
      fireEvent.click(getReplayButton());

      const count = countMarkedWords();

      expect(count).toBe(0);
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
