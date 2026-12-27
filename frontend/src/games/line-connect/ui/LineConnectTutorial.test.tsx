import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { LINE_CONNECT_DISPLAY_NAME } from "@/games/line-connect/display-name";
import {
  type LineConnectTutorialAction,
  type LineConnectTutorialBoardState,
  type LineConnectTutorialRuleId,
  lineConnectTutorial,
  lineConnectTutorialEmptyCellMessage,
} from "@/games/line-connect/tutorial/tutorial";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectTutorial } from "@/games/line-connect/ui/LineConnectTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  LineConnectTutorialRuleId,
  LineConnectTutorialBoardState
>;

const playing = finishTutorialIntro(startTutorial(lineConnectTutorial));
const freePlayProgress = {
  ...playing,
  stepIndex: lineConnectTutorial.steps.length,
};
const completed = {
  ...playing,
  boardState: lineConnectTutorial.goal(),
  phase: "completed",
} as const;

function getScreen() {
  return within(
    screen.getByRole("dialog", { name: LINE_CONNECT_DISPLAY_NAME }),
  );
}

function shownText(text: string): string {
  return text.replaceAll("\n", " ");
}

function isMessageShown(text: string): boolean {
  return getScreen().queryByText(shownText(text)) !== null;
}

function pressCells(positions: readonly string[]): void {
  for (const position of positions) {
    fireEvent.click(
      getScreen().getByRole("button", { name: new RegExp(`^${position}`) }),
    );
  }
}

function listMarkedCells(): string[] {
  return getScreen()
    .getAllByRole("button", { name: /^\d行\d列/ })
    .filter((cell) => cell.querySelector('[data-tutorial-cue="mark"]'))
    .map((cell) => cell.getAttribute("aria-label")!.split(" ")[0]!);
}

function countRecalls(): number {
  return document.querySelectorAll('[data-tutorial-cue="recall"]').length;
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function drag(progress: Progress, cells: readonly number[]): Progress {
  const actions: LineConnectTutorialAction[] = [
    { type: "begin", cell: cells[0]! },
    {
      type: "trace",
      steps: cells.slice(1).map((to, index) => ({
        from: cells[index]!,
        to,
        horizontalFirst: true,
      })),
    },
    { type: "end" },
  ];
  return actions.reduce(
    (current, action) =>
      performTutorialAction(lineConnectTutorial, current, action),
    progress,
  );
}

function renderTutorial(initialProgress: Progress): void {
  render(
    <LineConnectTutorial
      open
      initialProgress={initialProgress}
      onClose={vi.fn()}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LineConnectTutorial", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      render(<LineConnectTutorial open onClose={vi.fn()} />);
    });

    test("目的とゴールを言い、始める操作を出すこと", () => {
      const purpose = getScreen().getByText(
        shownText(lineConnectTutorial.intro.purpose),
      );

      expect(purpose).toBeTruthy();
      expect(
        getScreen().getByRole("button", { name: "はじめる" }),
      ).toBeTruthy();
    });
  });

  describe("始めの手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playing);
    });

    test("手順の一言を出すこと", () => {
      const message = getScreen().getByText(
        shownText(lineConnectTutorial.steps[0]!.message.headline),
      );

      expect(message).toBeTruthy();
    });

    test("手順の丸を押すと、その丸を選ぶこと", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "1行3列 丸1" }));
      const selected = getScreen().getByRole("button", {
        name: "1行3列 丸1 選択中",
      });

      expect(selected).toBeTruthy();
    });

    test("手順でない線の丸を押すと印を濃くし直し、丸を選び直すまで残すこと", () => {
      pressCells(["2行4列"]);
      const recalled = countRecalls();
      pressCells(["1行3列"]);

      expect(recalled).toBe(2);
      expect(countRecalls()).toBe(0);
    });

    test("手順でない線の丸を押しても、選ばないこと", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "2行4列 丸2" }));
      const selected = getScreen().queryByRole("button", { name: /選択中/ });

      expect(selected).toBeNull();
    });
  });

  describe("手順の線をあと1マスでつなぐ場合", () => {
    const [firstStep, secondStep] = lineConnectTutorial.steps;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderTutorial(drag(playing, [2, 3]));
    });

    test("つながった姿を読み取れるまで、前の一言を残してから、次の一言へ替えること", () => {
      pressCells(["1行5列"]);
      const lingering = isMessageShown(firstStep!.message.headline);
      advanceTime(1_000);

      expect(lingering).toBe(true);
      expect(isMessageShown(secondStep!.message.headline)).toBe(true);
    });
  });

  describe("手順の線を近道でつないだ場合", () => {
    const violation = "このままだと\n空いたマスが2個残ります";
    const shortcutProgress = drag(drag(playing, [2, 3, 4]), [8, 13, 18]);

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderTutorial(shortcutProgress);
      advanceTime(500);
    });

    test("残るマスの数を伝え、触る丸に印を付けること", () => {
      const markedCells = listMarkedCells();

      expect(isMessageShown(violation)).toBe(true);
      expect(markedCells).toEqual(["2行4列", "4行4列"]);
    });

    test("残るマスに、本番で余ったマスと同じ印を付けること", () => {
      const cells = Array.from(
        document.querySelectorAll(`[${lineConnectFigureParts.leftoverCell}]`),
        (cell) => cell.getAttribute(lineConnectFigureParts.leftoverCell),
      );

      expect(cells).toEqual(["9", "14"]);
    });

    test("線を変えずに丸を押しても、伝えるのを途切れさせないこと", () => {
      pressCells(["2行4列"]);

      expect(isMessageShown(violation)).toBe(true);
    });

    test("空いたマスを押すと、どこから引くかを答えること", () => {
      pressCells(["3行5列"]);

      expect(isMessageShown(lineConnectTutorialEmptyCellMessage.headline)).toBe(
        true,
      );
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("空いたマスを押しても、どこから引くかを答えること", () => {
      pressCells(["1行1列"]);

      expect(isMessageShown(lineConnectTutorialEmptyCellMessage.headline)).toBe(
        true,
      );
    });

    test("「ヒント」を押すと、触る丸に印を付けること", () => {
      const before = listMarkedCells();
      fireEvent.click(getScreen().getByRole("button", { name: "ヒント" }));

      expect(before).toEqual([]);
      expect(listMarkedCells()).toHaveLength(2);
      expect(getScreen().queryByRole("button", { name: "ヒント" })).toBeNull();
    });
  });

  describe("手を離した後に線を1本ほどいた場合", () => {
    const goal = lineConnectTutorial.goal();

    beforeEach(() => {
      renderTutorial({
        ...freePlayProgress,
        boardState: {
          ...goal,
          drawing: {
            ...goal.drawing,
            lines: goal.drawing.lines.with(1, [[], []]),
          },
        },
      });
    });

    test("残った線の言い方を今の盤面に合わせること", () => {
      const shown = isMessageShown(
        "残った2の丸もつないで\nすべてのマスを埋めてみましょう",
      );

      expect(shown).toBe(true);
    });
  });

  describe("ゲームのホームから開いて完成した場合", () => {
    const onStart = vi.fn();

    beforeEach(() => {
      onStart.mockReset();
      render(
        <LineConnectTutorial
          open
          playStart={{ difficulty: "3", onStart }}
          initialProgress={completed}
          onClose={vi.fn()}
        />,
      );
    });

    test("ルールを振り返ること", () => {
      const recap = lineConnectTutorial.rules.map(({ label }) =>
        getScreen().queryByText(label),
      );

      expect(recap.every((element) => element !== null)).toBe(true);
    });

    test("ホームで開いていた難易度を遊び始められること", () => {
      fireEvent.click(
        getScreen().getByRole("button", { name: "レベル 3を遊ぶ" }),
      );

      expect(onStart).toHaveBeenCalledOnce();
    });

    test("もう一度で、導入を見せずに始めの手順から始めること", () => {
      fireEvent.click(getScreen().getByRole("button", { name: "もう一度" }));
      const message = getScreen().getByText(
        shownText(lineConnectTutorial.steps[0]!.message.headline),
      );

      expect(message).toBeTruthy();
    });
  });

  describe("プレイ中に開いて完成した場合", () => {
    const onClose = vi.fn();

    beforeEach(() => {
      onClose.mockReset();
      render(
        <LineConnectTutorial
          open
          initialProgress={completed}
          onClose={onClose}
        />,
      );
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(
        getScreen().getByRole("button", { name: "プレイに戻る" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
