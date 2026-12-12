import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { TUTORIAL_CUE_HAND_ATTRIBUTE } from "@/components/TutorialCue";
import { TUTORIAL_SPOTLIGHT_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { MAGIC_SQUARE_DISPLAY_NAME } from "@/games/magic-square/display-name";
import {
  MAGIC_SQUARE_TUTORIAL_RECAP,
  type MagicSquareTutorialAction,
  type MagicSquareTutorialBoardState,
  type MagicSquareTutorialRuleId,
  magicSquareTutorial,
} from "@/games/magic-square/tutorial/tutorial";
import { MagicSquareTutorial } from "@/games/magic-square/ui/MagicSquareTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

const { intro, steps, freePlay, completion } = magicSquareTutorial;

type Progress = TutorialProgress<
  MagicSquareTutorialRuleId,
  MagicSquareTutorialBoardState
>;

/** 決め手の列を見せてから次の手順へ替えるまでの間より長い時間。 */
const holdEnoughMs = 1_000;

/** 解き終えた盤面を見せてから完成を伝えるまでの間より長い時間。 */
const clearEnoughMs = 2_000;

type Entry = readonly [row: number, column: number, value: number];

const guidedEntries: readonly Entry[] = [
  [1, 1, 14],
  [1, 4, 11],
  [3, 1, 8],
  [2, 2, 2],
  [2, 3, 7],
];
const freeEntries: readonly Entry[] = [
  [3, 4, 1],
  [4, 2, 15],
  [4, 3, 10],
];

function select(row: number, column: number): MagicSquareTutorialAction {
  return { type: "select", cellIndex: (row - 1) * 4 + (column - 1) };
}

function place([row, column, value]: Entry): MagicSquareTutorialAction[] {
  return [select(row, column), { type: "enter", value }];
}

function performAll(
  progress: Progress,
  actions: readonly MagicSquareTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(magicSquareTutorial, current, action),
    progress,
  );
}

/** 決め手の列を見せ終えた後の進行。見せ終えた後は、直前の手を持たない進行と同じに見せる。 */
function settle(progress: Progress): Progress {
  return {
    ...progress,
    boardState: { ...progress.boardState, lastMove: null },
  };
}

const firstStepProgress = finishTutorialIntro(
  startTutorial(magicSquareTutorial),
);

const rowStepProgress = performAll(firstStepProgress, place([1, 1, 14]));

const searchStepProgress = settle(
  performAll(firstStepProgress, guidedEntries.slice(0, 4).flatMap(place)),
);

const freePlayProgress = settle(
  performAll(firstStepProgress, guidedEntries.flatMap(place)),
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: MAGIC_SQUARE_DISPLAY_NAME });
}

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function queryMessage(
  message: TutorialMessage | undefined,
): HTMLElement | null {
  return queryShownText(message?.headline ?? "");
}

/** マスの読み上げ名は「<行>行<列>列 <数か空き>」なので、名前の頭で引く。 */
function getCell(row: number, column: number): HTMLElement {
  const cell = document.querySelector<HTMLElement>(
    `button[aria-label^="${row}行${column}列 "]`,
  );
  if (!cell) {
    throw new Error(`cell ${row}:${column} not found`);
  }
  return cell;
}

function getValueButton(value: number): HTMLElement {
  return within(
    screen.getByRole("group", { name: "盤面の下に並んだ数" }),
  ).getByText(String(value));
}

function hasMark(element: HTMLElement): boolean {
  return element.querySelector('[data-tutorial-cue="mark"]') !== null;
}

function hasPointer(element: HTMLElement): boolean {
  return element.querySelector(`[${TUTORIAL_CUE_HAND_ATTRIBUTE}]`) !== null;
}

function hasRecall(element: HTMLElement): boolean {
  return element.querySelector('[data-tutorial-cue="recall"]') !== null;
}

function hasAcknowledgement(element: HTMLElement): boolean {
  return (
    element.querySelector('[data-tutorial-cue="acknowledgement"]') !== null
  );
}

function getHintButton(): HTMLElement {
  return within(getScreen()).getByRole("button", { name: "ヒント" });
}

/** 盤面の中で覆いから抜いている所の数。 */
function countSpotlights(): number {
  return screen
    .getByRole("group", { name: `${MAGIC_SQUARE_DISPLAY_NAME}の盤面` })
    .querySelectorAll(`[${TUTORIAL_SPOTLIGHT_ATTRIBUTE}]`).length;
}

describe("MagicSquareTutorial", () => {
  function renderTutorial(initialProgress?: Progress): void {
    render(
      <MagicSquareTutorial
        open
        initialProgress={initialProgress}
        onClose={vi.fn()}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("名前と何をするパズルか、ゴールの一言を見せ、はじめるを待つこと", () => {
      const shown = {
        purpose: queryShownText(intro.purpose) !== null,
        goalCaption: queryShownText(intro.goalCaption) !== null,
        start:
          within(getScreen()).queryByRole("button", { name: "はじめる" }) !==
          null,
      };

      expect(shown).toEqual({ purpose: true, goalCaption: true, start: true });
    });

    test("はじめるを押すと、始めの盤面に替え、最初の手順の一言と、指を添えた印のマスを見せること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const shown = {
        message: queryMessage(steps[0]?.message) !== null,
        cell: getCell(1, 1).getAttribute("aria-label"),
        mark: hasMark(getCell(1, 1)),
        pointer: hasPointer(getCell(1, 1)),
      };

      expect(shown).toEqual({
        message: true,
        cell: "1行1列 空き",
        mark: true,
        pointer: true,
      });
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("印のマスに指を添え、盤面を覆わないこと", () => {
      const cell = getCell(1, 1);

      const shown = {
        message: queryMessage(steps[0]?.message) !== null,
        mark: hasMark(cell),
        pointer: hasPointer(cell),
        spotlights: countSpotlights(),
      };

      expect(shown).toEqual({
        message: true,
        mark: true,
        pointer: true,
        spotlights: 0,
      });
    });

    test("印の無いマスを押しても選ばず、一言を替えないこと", () => {
      fireEvent.click(getCell(1, 4));

      const shown = {
        pressed: getCell(1, 4).getAttribute("aria-pressed"),
        message: queryMessage(steps[0]?.message) !== null,
      };

      expect(shown).toEqual({ pressed: "false", message: true });
    });

    test("印の付いたマスを選ぶと、押す数に指を添えること", () => {
      fireEvent.click(getCell(1, 1));

      const pointed = hasPointer(getValueButton(14));

      expect(pointed).toBe(true);
    });
  });

  describe("操作を教える手順で印のマスを選んだ場合", () => {
    const pressElsewhereCases = [
      ["ほかのマスを押す", () => fireEvent.click(getCell(2, 2))],
      ["印の無い数を押す", () => fireEvent.click(getValueButton(1))],
    ] as const;

    beforeEach(() => {
      renderTutorial(performAll(firstStepProgress, [select(1, 1)]));
    });

    test.each(pressElsewhereCases)(
      "%sと、選んだマスの見え方を変えずに、押す数の指を出し直すこと",
      (_, pressElsewhere) => {
        pressElsewhere();

        const shown = {
          selected: getCell(1, 1).getAttribute("aria-pressed"),
          cellMark: hasMark(getCell(1, 1)),
          valuePointer: hasPointer(getValueButton(14)),
          valueRecall: hasRecall(getValueButton(14)),
        };

        expect(shown).toEqual({
          selected: "true",
          cellMark: false,
          valuePointer: true,
          valueRecall: true,
        });
      },
    );

    test("印の数を置くと、置いたマスに合図を返し、横の列を覆いから抜いて、次のマスに指の無い印を付けること", () => {
      fireEvent.click(getValueButton(14));

      const shown = {
        acknowledgement: hasAcknowledgement(getCell(1, 1)),
        message: queryMessage(steps[1]?.message) !== null,
        mark: hasMark(getCell(1, 4)),
        pointer: hasPointer(getCell(1, 4)),
        spotlights: countSpotlights(),
      };

      expect(shown).toEqual({
        acknowledgement: true,
        message: true,
        mark: true,
        pointer: false,
        spotlights: 6,
      });
    });
  });

  describe("横の列の手順で印のマスを選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(rowStepProgress, [select(1, 4)]));
    });

    test("選んだマスの印を外すこと", () => {
      const marked = hasMark(getCell(1, 4));

      expect(marked).toBe(false);
    });

    test("ほかのマスを押すと、印を出し直すこと", () => {
      fireEvent.click(getCell(2, 2));

      const shown = {
        mark: hasMark(getCell(1, 4)),
        recall: hasRecall(getCell(1, 4)),
      };

      expect(shown).toEqual({ mark: true, recall: true });
    });
  });

  describe("横の列の手順で違う数を置いた場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(rowStepProgress, place([1, 4, 15])));
    });

    test("その列の違反を言い、置き換え方を添えること", () => {
      const shown = {
        message:
          queryShownText("選んだマスの横の列は\n合計が34になっていません") !==
          null,
        detail: queryShownText("別の数を押すと置き換えられます") !== null,
      };

      expect(shown).toEqual({ message: true, detail: true });
    });

    test("まだ伝えていない縦の列の違反は出さないこと", () => {
      const column = screen.getByText(/^4列目の合計 37/);

      expect(column.textContent).toBe("4列目の合計 37");
    });

    test("答えの数に置き換えると、横の列を見せる間を置いてから縦の列の手順へ進むこと", () => {
      fireEvent.click(getValueButton(11));
      const held = queryMessage(steps[1]?.message) !== null;
      advanceTime(holdEnoughMs);

      const next = queryMessage(steps[2]?.message) !== null;

      expect({ held, next }).toEqual({ held: true, next: true });
    });
  });

  describe("探す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(searchStepProgress);
    });

    test("印を付けず、盤面を覆わずに、空いたマスが1つの列を探させること", () => {
      const shown = {
        message: queryMessage(steps[4]?.message) !== null,
        marks: document.querySelectorAll('[data-tutorial-cue="mark"]').length,
        spotlights: countSpotlights(),
      };

      expect(shown).toEqual({ message: true, marks: 0, spotlights: 0 });
    });

    test("空いたマスが2つ以上の列だけを通るマスを選ぶと、そのことを言うこと", () => {
      fireEvent.click(getCell(4, 3));

      const message = queryShownText(
        "選んだマスの横と縦の列には\n空いたマスが2つ以上あります",
      );

      expect(message).not.toBeNull();
    });

    test("最初から置いてある数のマスを押すと、選んでそのことを言うこと", () => {
      fireEvent.click(getCell(1, 2));

      const shown = {
        selected: getCell(1, 2).getAttribute("aria-pressed"),
        message:
          queryShownText("選んだマスには最初から数が置いてあります") !== null,
      };

      expect(shown).toEqual({ selected: "true", message: true });
    });

    test("空いたマスが1つだけ残った列のマスを選ぶと、その列を覆いから抜いて、その列の一言を見せること", () => {
      fireEvent.click(getCell(4, 2));

      const shown = {
        message: queryShownText("縦の列の4つの数を足すと34になります") !== null,
        spotlights: countSpotlights(),
      };

      expect(shown).toEqual({ message: true, spotlights: 6 });
    });
  });

  describe("探す手順で空いたマスが2つ以上の列だけを通るマスを選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(searchStepProgress, [select(4, 3)]));
    });

    test("数を押すと、置かずに、まだ決まらないことを言うこと", () => {
      fireEvent.click(getValueButton(10));

      const shown = {
        message:
          queryShownText("選んだマスに入る数はまだ決まりません") !== null,
        cell: getCell(4, 3).getAttribute("aria-label"),
      };

      expect(shown).toEqual({ message: true, cell: "4行3列 空き" });
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("残りを埋める一言とヒントを見せ、印を付けないこと", () => {
      const shown = {
        message: queryMessage(freePlay) !== null,
        hint:
          within(getScreen()).queryByRole("button", { name: "ヒント" }) !==
          null,
        marks: document.querySelectorAll('[data-tutorial-cue="mark"]').length,
      };

      expect(shown).toEqual({ message: true, hint: true, marks: 0 });
    });

    test("ヒントを押すと、空いたマスが1つだけ残った列を覆いから抜き、そのマスに印を付けること", () => {
      fireEvent.click(getHintButton());

      const shown = {
        message: queryShownText("横の列の4つの数を足すと34になります") !== null,
        mark: hasMark(getCell(3, 4)),
        spotlights: countSpotlights(),
      };

      expect(shown).toEqual({ message: true, mark: true, spotlights: 6 });
    });

    describe("ヒントを押した場合", () => {
      beforeEach(() => {
        fireEvent.click(getHintButton());
      });

      test("ヒントで示したマスを選んでも、手がかりを残すこと", () => {
        fireEvent.click(getCell(3, 4));

        const shown = {
          message:
            queryShownText("横の列の4つの数を足すと34になります") !== null,
          spotlights: countSpotlights(),
        };

        expect(shown).toEqual({ message: true, spotlights: 6 });
      });
    });
  });

  describe("手を離した後で3行4列を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(freePlayProgress, [select(3, 4)]));
    });

    test("横と縦の列がどちらも同じ違反になる数を置くと、どちらも言うこと", () => {
      fireEvent.click(getValueButton(10));

      const message = queryShownText(
        "選んだマスの横と縦の列は\n合計が34になっていません",
      );

      expect(message).not.toBeNull();
    });

    describe("ヒントを押した場合", () => {
      beforeEach(() => {
        fireEvent.click(getHintButton());
      });

      test("数を置くと、手がかりを消すこと", () => {
        fireEvent.click(getValueButton(1));

        const shown = {
          message:
            queryShownText("横の列の4つの数を足すと34になります") !== null,
          spotlights: countSpotlights(),
        };

        expect(shown).toEqual({ message: false, spotlights: 0 });
      });
    });
  });

  describe("手を離した後で違反になる数を置いた場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(freePlayProgress, place([3, 4, 10])));
    });

    test("違反を残したまま別のマスを選ぶと、印の付いたマスから違反の列を言うこと", () => {
      fireEvent.click(getCell(4, 3));

      const shown = {
        message:
          queryShownText(
            "印の付いたマスの横と縦の列は\n合計が34になっていません",
          ) !== null,
        mark: hasMark(getCell(3, 4)),
      };

      expect(shown).toEqual({ message: true, mark: true });
    });
  });

  describe("本番でも受け付けない押し方の場合", () => {
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      animate = vi.fn();
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: animate,
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    describe("手を離した後でマスを選んでいない場合", () => {
      beforeEach(() => {
        renderTutorial(freePlayProgress);
      });

      test("数を押すと、本番と同じく押した数の札を揺らすこと", () => {
        fireEvent.click(getValueButton(1));

        const shaken = animate.mock.contexts.map(
          (element) => element === getValueButton(1),
        );

        expect(shaken).toEqual([true]);
      });
    });

    describe("手を離した後で最初から置いてある数のマスを選んだ場合", () => {
      beforeEach(() => {
        renderTutorial(performAll(freePlayProgress, [select(1, 2)]));
      });

      test("数を押すと、本番と同じくそのマスを揺らすこと", () => {
        fireEvent.click(getValueButton(1));

        const shaken = animate.mock.contexts.map(
          (element) => element === getCell(1, 2),
        );

        expect(shaken).toEqual([true]);
      });
    });
  });

  describe("違反にならない違う数を置いてヒントを押した場合", () => {
    beforeEach(() => {
      // 2行3列の数を外して3列目の空いたマスを2つにし、4行3列に違う数の1を置く。
      renderTutorial(
        performAll(freePlayProgress, [
          ...place([2, 3, 7]),
          ...place([4, 3, 1]),
        ]),
      );
      fireEvent.click(getHintButton());
    });

    test("そのマスを選んだままなら、印を付けずに、選んだマスの数が違うと言うこと", () => {
      const shown = {
        message: queryShownText("選んだマスの数が違います") !== null,
        mark: hasMark(getCell(4, 3)),
      };

      expect(shown).toEqual({ message: true, mark: false });
    });

    test("ほかのマスを選ぶと、印を付けて、印の付いたマスの数が違うと言うこと", () => {
      fireEvent.click(getCell(3, 4));

      const shown = {
        message: queryShownText("印の付いたマスの数が違います") !== null,
        mark: hasMark(getCell(4, 3)),
      };

      expect(shown).toEqual({ message: true, mark: true });
    });
  });

  describe("最後のマスを残して選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(
        performAll(freePlayProgress, [
          ...freeEntries.slice(0, -1).flatMap(place),
          select(4, 3),
        ]),
      );
    });

    test("最後の数を置くと、完成を伝えて覚えたルールを並べること", () => {
      fireEvent.click(getValueButton(10));
      advanceTime(clearEnoughMs);

      const shown = {
        completion: queryMessage(completion.play) !== null,
        recap: MAGIC_SQUARE_TUTORIAL_RECAP.map(
          (label) => queryShownText(label) !== null,
        ),
      };

      expect(shown).toEqual({
        completion: true,
        recap: MAGIC_SQUARE_TUTORIAL_RECAP.map(() => true),
      });
    });
  });
});
