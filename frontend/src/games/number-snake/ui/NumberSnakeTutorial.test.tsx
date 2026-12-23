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

const placeStep = finishTutorialIntro(startTutorial(numberSnakeTutorial));
const adjacentStep = perform(placeStep, [pressNumber(2)]);
const violated = perform(adjacentStep, [{ type: "press", cellIndex: 5 }]);
const traceStep = perform(adjacentStep, [pressNumber(4)]);
const cornerStep = perform(traceStep, [
  { type: "beginTrace", cellIndices: [10, 5, 0, 4] },
]);
const freePlayProgress = perform(cornerStep, [pressNumber(10)]);
const completed = completeTutorial(
  perform(freePlayProgress, [12, 14, 15].map(pressNumber)),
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

function listCuedCells(kind: "hint" | "choice" = "hint"): string[] {
  return Array.from(
    getScreen().querySelectorAll(`[data-cell-cue="${kind}"]`),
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
      const purpose = within(getScreen()).queryByText(
        intro.purpose.replaceAll("\n", " "),
      );
      const cell = getCell(1, 3);

      expect(purpose).not.toBeNull();
      expect(cell.textContent).toBe("2");
      expect(cell.disabled).toBe(true);
    });

    test("はじめるを押すと、始めの盤面と最初の手順を見せ、押すマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      expect(getCell(1, 3).textContent).toBe("");
      expect(queryMessage(steps[0]?.message)).not.toBeNull();
      expect(listCuedCells()).toEqual(["1行3列"]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(placeStep);
    });

    test("数字を置くと、つながったのを見せてから次の一言と印に替えること", () => {
      fireEvent.click(getCell(1, 3));
      const messageWhileLingering = queryMessage(steps[0]?.message);
      advanceTime(nextStepCueDelayMs);

      expect(messageWhileLingering).not.toBeNull();
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
      expect(listCuedCells()).toEqual([]);
    });

    test("手順に無いマスを押すと、盤面を変えずに、押すマスの印を濃くし直し、今の手順ですることを言うこと", () => {
      fireEvent.click(getCell(4, 1));

      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getCell(4, 1).textContent).toBe("");
      expect(recall).not.toBeNull();
      expect(queryMessage(steps[0]?.redirection)).not.toBeNull();
    });
  });

  describe("置くマスを自分で探す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(adjacentStep);
    });

    test("始めは置くマスを示さず、手が止まったら指すこと", () => {
      const cuedAtFirst = listCuedCells();
      advanceTime(idleHintDelayMs);

      expect(cuedAtFirst).toEqual([]);
      expect(listCuedCells()).toEqual(["2行3列"]);
    });
  });

  describe("なぞる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(traceStep);
    });

    test("なぞって着くマスだけに、指を出さない印を付けること", () => {
      expect(listCuedCells("choice")).toEqual(["3行1列"]);
      expect(listCuedCells()).toEqual([]);
    });

    test("始まりの数字を押すと、選んでいる数字を変えずに、なぞることを言うこと", () => {
      fireEvent.click(getCell(3, 3));

      const selected = within(getScreen()).getByRole("button", {
        pressed: true,
      });

      expect(selected.textContent).toBe("6");
      expect(queryMessage(steps[2]?.redirection)).not.toBeNull();
    });
  });

  describe("置くマスを2つから選ぶ手順の場合", () => {
    beforeEach(() => {
      renderTutorial(cornerStep);
    });

    test("両方のマスに、指を出さない印を付けること", () => {
      expect(listCuedCells("choice")).toEqual(["4行1列", "4行2列"]);
      expect(listCuedCells()).toEqual([]);
    });

    test("角を残す方に置くと、起きたことを言い、外す数字を指すこと", () => {
      fireEvent.click(getCell(4, 2));

      expect(
        queryMessage({ headline: "左下の角に入る数字が無くなります" }),
      ).not.toBeNull();
      expect(listCuedCells()).toEqual(["4行2列"]);
    });
  });

  describe("離れたマスに置いた場合", () => {
    beforeEach(() => {
      renderTutorial(violated);
    });

    test("離れている数字を言い、外す数字を指すこと", () => {
      const message = queryMessage({ headline: "3と4が離れています" });

      expect(message).not.toBeNull();
      expect(listCuedCells()).toEqual(["2行2列"]);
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
        "全部のマスに数字が1つずつ入ります",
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
