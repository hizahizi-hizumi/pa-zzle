import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { PegSolitaireAction } from "@/games/peg-solitaire/puzzle/board-operation";
import {
  type PegSolitaireTutorialBoardState,
  type PegSolitaireTutorialRuleId,
  pegSolitaireTutorial,
} from "@/games/peg-solitaire/tutorial/tutorial";
import { PegSolitaireTutorial } from "@/games/peg-solitaire/ui/PegSolitaireTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  PegSolitaireTutorialRuleId,
  PegSolitaireTutorialBoardState
>;

const { intro, steps, freePlay, completion } = pegSolitaireTutorial;
const nextStepDelayMs = 900;

function operate(
  progress: Progress,
  ...actions: readonly PegSolitaireAction[]
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(pegSolitaireTutorial, current, action),
    progress,
  );
}

const playingProgress = finishTutorialIntro(
  startTutorial(pegSolitaireTutorial),
);
const releasedProgress = operate(
  playingProgress,
  ...steps.map(({ jump }): PegSolitaireAction => ({ type: "drop", ...jump })),
);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ペグソリティア" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function press(position: string): void {
  fireEvent.click(
    within(getScreen()).getByRole("button", {
      name: new RegExp(`^${position} `),
    }),
  );
}

function getCuedHole(): string | undefined {
  return within(getScreen())
    .getAllByRole("button")
    .find((button) => button.querySelector("[data-hole-cue]"))
    ?.getAttribute("aria-label")
    ?.split(" ")[0];
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PegSolitaireTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <PegSolitaireTutorial
        open
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかを言い、はじめるを押すと、最初の一言に替えて押すペグを指すこと", () => {
      const purpose = queryShownText(intro.purpose);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(purpose).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getCuedHole()).toBe("2行5列");
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したペグを押すと、跳ぶ先の穴を指すこと", () => {
      press("2行5列");

      const cuedHole = getCuedHole();

      expect(cuedHole).toBe("4行5列");
    });

    test("ほかのペグを押しても盤面を変えず、指しているペグの枠を濃くし直すこと", () => {
      press("6行3列");

      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getCuedHole()).toBe("2行5列");
      expect(recall).not.toBeNull();
    });

    test("跳ぶと、結果を見せてから次の一言に替えること", () => {
      press("2行5列");
      press("4行5列");
      const heldHeadline = queryShownText(steps[0]?.message.headline);
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs);
      });

      const headline = queryShownText(steps[1]?.message.headline);

      expect(heldHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getCuedHole()).toBe("6行3列");
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("ヒントを押したときだけ、次に跳ばすペグを指すこと", () => {
      const headline = queryShownText(freePlay.headline);
      const cueBefore = getCuedHole();
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const hintedHole = getCuedHole();

      expect(headline).not.toBeNull();
      expect(cueBefore).toBeUndefined();
      expect(hintedHole).toBe("4行2列");
    });

    test("行き詰まる手を跳ぶと、そのわけを言うこと", () => {
      press("4行3列");
      press("4行1列");

      const headline = queryShownText("離れた2つが残って\n跳べなくなりました");

      expect(headline).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(
        completeTutorial({ ...releasedProgress, phase: "solved" }),
      );
    });

    test("覚えたルールを振り返り、開いた難易度で遊び始められること", () => {
      const headline = queryShownText(completion.home.headline);
      const rules = pegSolitaireTutorial.rules.map(({ label }) =>
        queryShownText(label),
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /遊ぶ/ }),
      );

      expect(headline).not.toBeNull();
      expect(rules).not.toContain(null);
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
