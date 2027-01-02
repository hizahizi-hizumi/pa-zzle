import {
  act,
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

const { steps, freePlay, completion, rules } = numberPyramidTutorial;
const [, sumStep] = steps;

const playing = finishTutorialIntro(startTutorial(numberPyramidTutorial));

function enter(
  progress: typeof playing,
  entries: readonly (readonly [cellIndex: number, digits: readonly number[]])[],
) {
  const actions = entries.flatMap(
    ([cellIndex, digits]): NumberPyramidTutorialAction[] => [
      { type: "select", cellIndex },
      ...digits.map(
        (digit): NumberPyramidTutorialAction => ({
          type: "input",
          digit: digit as 0,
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
  [8, [1, 7]],
  [9, [7]],
  [1, [1]],
  [0, [2]],
  [2, [3]],
]);
const completed = completeTutorial(
  enter(beforeLastPair, [
    [3, [9]],
    [4, [8]],
  ]),
);

const operationCellName = "下から2段目の左から4番目、空き";

function pressCell(namePrefix: string): void {
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`^${namePrefix}`) }),
  );
}

function pressDigit(digit: number): void {
  fireEvent.click(screen.getByRole("button", { name: String(digit) }));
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
  vi.useFakeTimers();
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

    test("選ぶマスだけを指すこと", () => {
      const cued = listCuedButtons();

      expect(cued).toEqual([operationCellName]);
    });

    test("2桁の数を、押す順に1桁ずつ指すこと", () => {
      pressCell(operationCellName);
      const first = listCuedButtons();
      pressDigit(1);
      const second = listCuedButtons();

      expect([first, second]).toEqual([["1"], ["7"]]);
    });

    test("印の無いマスを押すと、印を濃くし直すこと", () => {
      pressCell("下から1段目の左から1番目");

      const recalled = document.querySelector('[data-tutorial-cue="recall"]');

      expect(recalled?.closest("button")?.getAttribute("aria-label")).toBe(
        operationCellName,
      );
    });

    test("手順を終えると、入れた数を見せてから次の一言と印に替えること", () => {
      pressCell(operationCellName);
      pressDigit(1);
      pressDigit(7);
      const lingering = {
        shown: queryShownText(sumStep!.message.headline),
        cued: listCuedButtons(),
      };
      act(() => {
        vi.advanceTimersByTime(900);
      });

      const shown = queryShownText(sumStep!.message.headline);

      expect(lingering).toEqual({ shown: null, cued: [] });
      expect(shown).not.toBeNull();
      expect(listCuedButtons()).toEqual(["下から3段目の左から1番目、空き"]);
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
      pressCell("下から1段目の左から4番目");
      const hinted = listCuedButtons();
      pressDigit(9);

      const shown = queryShownText(freePlay.headline);

      expect(hinted).toEqual(["下から1段目の左から4番目、空き"]);
      expect(shown).not.toBeNull();
      expect(listCuedButtons()).toEqual([]);
    });

    test("最後の数で合わなくなると、足し算の数が埋まってからわけを言うこと", () => {
      pressCell("下から1段目の左から4番目");
      pressDigit(8);
      pressCell("下から1段目の左から5番目");
      pressDigit(9);
      const before = queryShownText("15と28を足しても45になりません");
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      const after = queryShownText("15と28を足しても45になりません");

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
        rules.map(({ label }) => label),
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
