import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { NumberPyramidDigit } from "@/games/number-pyramid/puzzle/number-entry";
import {
  NUMBER_PYRAMID_TUTORIAL_RECAP,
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

const { steps, freePlay, completion } = numberPyramidTutorial;
const [, readingStep] = steps;

const playing = finishTutorialIntro(startTutorial(numberPyramidTutorial));

function enter(
  progress: typeof playing,
  entries: readonly (readonly [
    cellIndex: number,
    digits: readonly NumberPyramidDigit[],
  ])[],
) {
  const actions = entries.flatMap(
    ([cellIndex, digits]): NumberPyramidTutorialAction[] => [
      { type: "select", cellIndex },
      ...digits.map(
        (digit): NumberPyramidTutorialAction => ({
          type: "input",
          digit,
        }),
      ),
    ],
  );
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberPyramidTutorial, current, action),
    progress,
  );
}

const beforeLastPair = enter(playing, [
  [6, [1, 2]],
  [2, [2]],
  [3, [1]],
]);
const completed = completeTutorial(
  enter(beforeLastPair, [
    [4, [4]],
    [5, [7]],
  ]),
);

const mismatchedHeadline =
  "いちばん下の段から順に足すと17で\n上の16になりません";
const sumCellName = "下から2段目の左から1番目、空き";

function pressCell(namePrefix: string): void {
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${namePrefix}`) }),
  );
}

function pressDigit(digit: number): void {
  fireEvent.click(screen.getByRole("button", { name: String(digit) }));
}

function isDigitDisabled(digit: number): boolean {
  return screen.getByRole<HTMLButtonElement>("button", { name: String(digit) })
    .disabled;
}

function queryShownText(text: string): HTMLElement | null {
  return within(
    screen.getByRole("dialog", { name: "数字ピラミッド" }),
  ).queryByText(text.replaceAll("\n", " "));
}

function listCuedButtons(): (string | null | undefined)[] {
  return Array.from(
    document.querySelectorAll(
      '[data-pyramid-cue]:has([data-tutorial-cue="mark"])',
    ),
    (cue) => cue.closest("button"),
  ).map((button) => button?.getAttribute("aria-label") ?? button?.textContent);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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

    test("選ぶマスだけを指し、選ぶまで数字を押せないこと", () => {
      const cued = listCuedButtons();

      expect(cued).toEqual([sumCellName]);
      expect(isDigitDisabled(1)).toBe(true);
    });

    test("印の無いマスを押すと、印を濃くし直すこと", () => {
      pressCell("下から1段目の左から3番目");

      const recalled = document.querySelector('[data-tutorial-cue="recall"]');

      expect(recalled?.closest("button")?.getAttribute("aria-label")).toBe(
        sumCellName,
      );
    });

    test("手順を終えると、入れた数を見せてから次の一言と印に替えること", () => {
      pressCell(sumCellName);
      pressDigit(1);
      pressDigit(2);
      const lingering = {
        shown: queryShownText(readingStep!.message.headline),
        cued: listCuedButtons(),
      };
      act(() => {
        vi.advanceTimersByTime(900);
      });

      const shown = queryShownText(readingStep!.message.headline);

      expect(lingering).toEqual({ shown: null, cued: [] });
      expect(shown).not.toBeNull();
      expect(listCuedButtons()).toEqual(["下から1段目の左から3番目、空き"]);
    });

    test("手順を終えた後に続けて押した数字で、入れた数を変えないこと", () => {
      pressCell(sumCellName);
      pressDigit(1);
      pressDigit(2);
      pressDigit(2);

      const entered = screen.queryByRole("button", {
        name: "下から2段目の左から1番目、12",
      });

      expect(entered).not.toBeNull();
      expect(isDigitDisabled(2)).toBe(true);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      render(
        <NumberPyramidTutorial
          open
          initialProgress={beforeLastPair}
          onClose={onClose}
        />,
      );
    });

    test("求められるまで、次のマスを指さないこと", () => {
      const cued = listCuedButtons();

      expect(cued).toEqual([]);
    });

    test("ヒントを求めると次のマスを指し、数を入れると消すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      pressCell("下から1段目の左から5番目");
      const hinted = listCuedButtons();
      pressDigit(4);

      const shown = queryShownText(freePlay.headline);

      expect(hinted).toEqual(["下から1段目の左から5番目、空き"]);
      expect(shown).not.toBeNull();
      expect(listCuedButtons()).toEqual([]);
    });

    test("最後の数で合わなくなると、足し算の数が埋まってからわけを言うこと", () => {
      pressCell("下から1段目の左から5番目");
      pressDigit(5);
      pressCell("下から1段目の左から6番目");
      pressDigit(6);
      const before = queryShownText(mismatchedHeadline);
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      const after = queryShownText(mismatchedHeadline);

      expect(before).toBeNull();
      expect(after).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    const onStart = vi.fn();

    test("ゲームのホームから開くと、覚えた決まりと、遊び始める操作を見せること", () => {
      render(
        <NumberPyramidTutorial
          open
          playStart={{ difficulty: "1", onStart }}
          initialProgress={completed}
          onClose={onClose}
        />,
      );

      const recap = within(
        screen.getByRole("list", { name: "覚えたルール" }),
      ).getAllByRole("listitem");
      fireEvent.click(screen.getByRole("button", { name: /を遊ぶ$/ }));

      expect(recap.map((item) => item.textContent)).toEqual(
        NUMBER_PYRAMID_TUTORIAL_RECAP,
      );
      expect(onStart).toHaveBeenCalledOnce();
    });

    test("プレイ中のメニューから開くと、プレイへのつながりを言うこと", () => {
      render(
        <NumberPyramidTutorial
          open
          initialProgress={completed}
          onClose={onClose}
        />,
      );

      const detail = queryShownText(completion.play.detail!);

      expect(detail).not.toBeNull();
    });
  });
});
