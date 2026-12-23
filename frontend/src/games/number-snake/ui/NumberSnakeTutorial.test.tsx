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
  type NumberSnakeTutorialAction,
  type NumberSnakeTutorialBoardState,
  type NumberSnakeTutorialRuleId,
  numberSnakeTutorial,
} from "@/games/number-snake/tutorial/tutorial";
import { NumberSnakeTutorial } from "@/games/number-snake/ui/NumberSnakeTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  NumberSnakeTutorialRuleId,
  NumberSnakeTutorialBoardState
>;

const { solution } = _private;
const { intro, steps, freePlay, completion } = numberSnakeTutorial;

const nextStepCueDelayMs = 900;
const idleHintDelayMs = 4000;

function perform(
  progress: Progress,
  actions: readonly NumberSnakeTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(numberSnakeTutorial, current, action),
    progress,
  );
}

function pressNumber(number: number): NumberSnakeTutorialAction {
  return { type: "press", cellIndex: solution.indexOf(number) };
}

const firstStep = finishTutorialIntro(startTutorial(numberSnakeTutorial));
const thirdStep = perform(firstStep, [pressNumber(2), pressNumber(6)]);
const violated = perform(thirdStep, [{ type: "press", cellIndex: 12 }]);
const freePlayProgress = perform(thirdStep, [pressNumber(7)]);
const completed = completeTutorial(
  perform(
    freePlayProgress,
    [4, 5, 10, 12, 13].flatMap((number): NumberSnakeTutorialAction[] => [
      { type: "select", number },
      pressNumber(number),
    ]),
  ),
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ナンバースネーク" });
}

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryMessage(
  message: Pick<TutorialMessage, "headline"> | undefined,
): HTMLElement | null {
  return within(getScreen()).queryByText(
    (message?.headline ?? "").replaceAll("\n", " "),
  );
}

function getCell(row: number, column: number): HTMLButtonElement {
  return within(getScreen()).getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

function listCuedCells(): string[] {
  return Array.from(
    getScreen().querySelectorAll('[data-cell-cue="hint"]'),
    (cue) =>
      cue.closest("button")?.getAttribute("aria-label")?.split(" ")[0] ?? "",
  );
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("NumberSnakeTutorial", () => {
  const onStart = vi.fn();
  const onClose = vi.fn();

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ) {
    render(
      <NumberSnakeTutorial
        open
        playStart={fromHome ? { difficulty: "1", onStart } : undefined}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    onStart.mockClear();
    onClose.mockClear();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかの一文と、解き終えた盤面を押せないまま見せること", () => {
      const purpose = within(getScreen()).queryByText(intro.purpose);
      const cell = getCell(2, 2);

      expect(purpose).not.toBeNull();
      expect(cell.textContent).toBe("2");
      expect(cell.disabled).toBe(true);
    });

    test("はじめるを押すと、始めの盤面と最初の手順を見せ、押すマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      expect(getCell(2, 2).textContent).toBe("");
      expect(queryMessage(steps[0]?.message)).not.toBeNull();
      expect(listCuedCells()).toEqual(["2行2列"]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStep);
    });

    test("数字を置くと、つながったのを見せてから次の一言と印に替えること", () => {
      fireEvent.click(getCell(2, 2));
      const messageWhileLingering = queryMessage(steps[0]?.message);
      advanceTime(nextStepCueDelayMs);

      expect(messageWhileLingering).not.toBeNull();
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
      expect(listCuedCells()).toEqual(["2行4列"]);
    });

    test("手順に無いマスを押すと、盤面を変えずに押すマスの印を濃くし直すこと", () => {
      fireEvent.click(getCell(4, 1));

      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getCell(4, 1).textContent).toBe("");
      expect(recall).not.toBeNull();
    });
  });

  describe("置くマスを自分で探す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(thirdStep);
    });

    test("始めは置くマスを示さず、手が止まったら指すこと", () => {
      const cuedAtFirst = listCuedCells();
      advanceTime(idleHintDelayMs);

      expect(cuedAtFirst).toEqual([]);
      expect(listCuedCells()).toEqual(["2行3列"]);
    });
  });

  describe("離れたマスに置いた場合", () => {
    beforeEach(() => {
      renderTutorial(violated);
    });

    test("離れている数字を言い、外す数字を指すこと", () => {
      const message = queryMessage({ headline: "6と7が離れています" });

      expect(message).not.toBeNull();
      expect(listCuedCells()).toEqual(["4行1列"]);
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("手が止まっても、手がかりを出さないこと", () => {
      advanceTime(idleHintDelayMs);

      const message = queryMessage(freePlay);

      expect(message).not.toBeNull();
      expect(listCuedCells()).toEqual([]);
    });

    test("ヒントを押すと、決まる数字のマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      expect(listCuedCells()).toHaveLength(1);
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completed);
    });

    test("覚えたルールを振り返り、開いていたレベルを始められること", () => {
      const message = queryMessage(completion.home);
      const rule = within(getScreen()).queryByText(
        "全部のマスに数字を1つずつ入れます",
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 1を遊ぶ" }),
      );

      expect(message).not.toBeNull();
      expect(rule).not.toBeNull();
      expect(onStart).toHaveBeenCalledOnce();
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completed, { fromHome: false });
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
