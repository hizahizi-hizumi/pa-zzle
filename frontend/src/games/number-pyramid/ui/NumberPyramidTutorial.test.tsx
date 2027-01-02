import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  type NumberPyramidTutorialAction,
  numberPyramidTutorial,
} from "@/games/number-pyramid/tutorial/tutorial";
import { NumberPyramidTutorial } from "@/games/number-pyramid/ui/NumberPyramidTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const { steps, completion } = numberPyramidTutorial;

const playing = finishTutorialIntro(startTutorial(numberPyramidTutorial));

function perform(
  progress: typeof playing,
  actions: readonly NumberPyramidTutorialAction[],
) {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberPyramidTutorial, current, action),
    progress,
  );
}

const completed = completeTutorial(
  perform(playing, [
    ...steps.flatMap(({ cellIndex, digit }): NumberPyramidTutorialAction[] => [
      { type: "select", cellIndex },
      { type: "input", digit },
    ]),
    { type: "select", cellIndex: 3 },
    { type: "input", digit: 4 },
  ]),
);

afterEach(cleanup);

function queryShownText(text: string): HTMLElement | null {
  return within(
    screen.getByRole("dialog", { name: "数字ピラミッド" }),
  ).queryByText(text.replaceAll("\n", " "));
}

describe("NumberPyramidTutorial", () => {
  const onClose = vi.fn();

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      render(
        <NumberPyramidTutorial
          open
          initialProgress={playing}
          onClose={onClose}
        />,
      );
    });

    test("選ぶマスだけを指すこと", () => {
      const cued = Array.from(
        document.querySelectorAll("[data-pyramid-cue]"),
        (cue) => cue.closest("button")?.getAttribute("aria-label"),
      );

      expect(cued).toEqual(["下から2段目の左から1番目、空き"]);
    });

    test("指されたマスを選ぶと、入れる数字を指すこと", () => {
      fireEvent.click(
        screen.getByRole("button", { name: "下から2段目の左から1番目、空き" }),
      );

      const cued = Array.from(
        document.querySelectorAll("[data-pyramid-cue]"),
        (cue) => cue.closest("button")?.textContent,
      );

      expect(cued).toEqual(["8"]);
    });
  });

  describe("解き終えた場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      render(
        <NumberPyramidTutorial
          open
          playStart={{ difficulty: "1", onStart }}
          initialProgress={completed}
          onClose={onClose}
        />,
      );
    });

    test("完成の一言を見せること", () => {
      const headline = queryShownText(completion.home.headline);

      expect(headline).not.toBeNull();
    });
  });
});
