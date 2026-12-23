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
  return {
    type: "press",
    cellIndex: solution.indexOf(number),
    source: "pointer",
  };
}

const placeStep = finishTutorialIntro(startTutorial(numberSnakeTutorial));
const adjacentStep = perform(placeStep, [pressNumber(2)]);
const violated = perform(adjacentStep, [
  { type: "press", cellIndex: 15, source: "pointer" },
]);
const traceStep = perform(adjacentStep, [pressNumber(5)]);
const cornerStep = perform(traceStep, [
  { type: "beginTrace", cellIndices: [16, 20, 15] },
]);
const gapStep = perform(cornerStep, [pressNumber(11)]);
const freePlayProgress = perform(gapStep, [pressNumber(14)]);
const completed = completeTutorial(
  perform(
    freePlayProgress,
    [15, 20, 21, 23, 24].flatMap((number): NumberSnakeTutorialAction[] => [
      { type: "select", number },
      pressNumber(number),
    ]),
  ),
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ナンバースネーク" });
}

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryMessage(
  message: Pick<TutorialMessage, "headline"> | undefined,
): HTMLElement | null {
  return queryText(message?.headline);
}

function queryText(text: string | null | undefined): HTMLElement | null {
  return within(getScreen()).queryByText((text ?? "").replaceAll("\n", " "));
}

function getCell(row: number, column: number): HTMLButtonElement {
  return within(getScreen()).getByRole<HTMLButtonElement>("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

function listCuedCells(kind: "hint" | "choice" | "route" = "hint"): string[] {
  return Array.from(
    getScreen().querySelectorAll(`[data-cell-cue="${kind}"]`),
    (cue) =>
      cue.closest("button")?.getAttribute("aria-label")?.split(" ")[0] ?? "",
  );
}

/** 盤面の1マスを、縦横 10px とみなす。描いた後に当てる。 */
function mockBoardRect(): void {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 50, 50),
  );
}

type CellPosition = readonly [row: number, column: number];

function pressDown([row, column]: CellPosition): void {
  fireEvent.pointerDown(getCell(row, column), {
    pointerId: 1,
    isPrimary: true,
    clientX: column * 10 - 5,
    clientY: row * 10 - 5,
  });
}

function moveTo([row, column]: CellPosition): void {
  fireEvent.pointerMove(getCell(row, column), {
    pointerId: 1,
    isPrimary: true,
    clientX: column * 10 - 5,
    clientY: row * 10 - 5,
  });
}

/** 指でマスを押す。 */
function tapCell(cell: CellPosition): void {
  pressDown(cell);
  fireEvent.pointerUp(getCell(...cell), {
    pointerId: 1,
    isPrimary: true,
    clientX: cell[1] * 10 - 5,
    clientY: cell[0] * 10 - 5,
  });
}

function trace(start: CellPosition, ...cells: CellPosition[]): void {
  pressDown(start);
  for (const cell of cells) {
    moveTo(cell);
  }
  fireEvent.pointerUp(getCell(...start), { pointerId: 1, isPrimary: true });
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
      const purpose = queryText(intro.purpose);
      const cell = getCell(5, 3);

      expect(purpose).not.toBeNull();
      expect(cell.textContent).toBe("2");
      expect(cell.disabled).toBe(true);
    });

    test("はじめるを押すと、始めの盤面と最初の手順を見せ、押すマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      expect(getCell(5, 3).textContent).toBe("");
      expect(queryMessage(steps[0]?.message)).not.toBeNull();
      expect(listCuedCells()).toEqual(["5行3列"]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(placeStep);
      mockBoardRect();
    });

    test("数字を置くと、つながったのを見せてから次の一言と印に替えること", () => {
      fireEvent.click(getCell(5, 3));
      const messageWhileLingering = queryMessage(steps[0]?.message);
      advanceTime(nextStepCueDelayMs);

      expect(messageWhileLingering).not.toBeNull();
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
      expect(listCuedCells()).toEqual([]);
    });

    test("置いた直後にもう一度押しても、盤面を変えずに、次の手順の一言へ替えること", () => {
      fireEvent.click(getCell(5, 3));
      fireEvent.click(getCell(5, 3));

      expect(getCell(5, 3).textContent).toBe("2");
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
      expect(queryMessage(steps[1]?.redirection)).toBeNull();
    });

    test("手順に無いマスを押すと、盤面を変えずに、押すマスの印を濃くし直し、今の手順ですることを言うこと", () => {
      fireEvent.click(getCell(1, 1));

      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getCell(1, 1).textContent).toBe("");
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
      expect(listCuedCells()).toEqual(["3行2列"]);
    });
  });

  describe("なぞる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(traceStep);
      mockBoardRect();
    });

    test("なぞって着くマスだけに、指を出さない印を付けること", () => {
      expect(listCuedCells("choice")).toEqual(["3行1列"]);
      expect(listCuedCells()).toEqual([]);
      expect(listCuedCells("route")).toEqual([]);
    });

    test("手が止まったら、押す印を出さずに、続きを置き始める数字から道をなぞって見せること", () => {
      advanceTime(idleHintDelayMs);

      expect(listCuedCells("route")).toEqual(["4行2列"]);
      expect(listCuedCells()).toEqual([]);
    });

    test("始まりの数字を押すと、選んでいる数字を変えずに、なぞることを言って道を見せること", () => {
      tapCell([4, 2]);

      const selected = within(getScreen()).getByRole("button", {
        pressed: true,
      });

      expect(selected.textContent).toBe("7");
      expect(queryMessage(steps[2]?.redirection)).not.toBeNull();
      expect(listCuedCells("route")).toEqual(["4行2列"]);
    });

    test("9へまっすぐなぞって何も置けなければ、空いているマスを通ることを言って道を見せること", () => {
      trace([4, 2], [3, 1], [2, 1]);

      expect(
        queryText("空いているマスをなぞると数字を置けます"),
      ).not.toBeNull();
      expect(listCuedCells("route")).toEqual(["4行2列"]);
    });

    test("手順に無い数字を置こうとしてなぞると、ここで置く数字を言うこと", () => {
      trace([2, 1], [1, 1]);

      expect(getCell(1, 1).textContent).toBe("");
      expect(queryText("ここでは7と8を置きます")).not.toBeNull();
    });

    test("数字のあるマスを挟んで手順に無い数字を置こうとしても、ここで置く数字を言うこと", () => {
      trace([3, 3], [2, 2], [2, 3]);

      expect(getCell(2, 3).textContent).toBe("");
      expect(queryText("ここでは7と8を置きます")).not.toBeNull();
    });

    test("キーボードでマスを押すと、数字を置けること", () => {
      fireEvent.click(getCell(5, 1));

      expect(getCell(5, 1).textContent).toBe("7");
    });

    test("途中まで置いて手が止まったら、置いた数字から先のことを言い、そこから道を見せること", () => {
      trace([4, 2], [5, 1]);
      advanceTime(idleHintDelayMs);

      expect(
        queryText("7から空いているマスを1つ通って\n9までなぞると8を置けます"),
      ).not.toBeNull();
      expect(listCuedCells("route")).toEqual(["5行1列"]);
    });

    test("なぞっている間に続く数字が離れても、指を離すまで外す印を出さないこと", () => {
      pressDown([4, 2]);
      moveTo([4, 1]);
      moveTo([5, 1]);
      const cuedWhileTracing = listCuedCells();
      fireEvent.pointerUp(getCell(4, 2), { pointerId: 1, isPrimary: true });

      expect(cuedWhileTracing).toEqual([]);
      expect(listCuedCells()).toEqual(["5行1列"]);
      expect(queryText("8と9が離れています")).not.toBeNull();
    });
  });

  describe("置くマスを2つから選ぶ手順の場合", () => {
    const choiceCases = [
      ["角を残さない方を選ぶ手順", cornerStep, ["1行1列", "1行2列"]],
      ["見えている数字まで届く方を選ぶ手順", gapStep, ["2行3列", "4行4列"]],
    ] as const;

    test.each(choiceCases)(
      "%sでは、両方のマスに、指を出さない印を付けること",
      (_, progress, cells) => {
        renderTutorial(progress);

        expect(listCuedCells("choice")).toEqual(cells);
        expect(listCuedCells()).toEqual([]);
      },
    );

    test("角を残す方に置くと、起きたことを言い、外す数字を指すこと", () => {
      renderTutorial(cornerStep);

      fireEvent.click(getCell(1, 2));

      expect(
        queryMessage({
          headline: "ここに11を置くと\n左上の角に入る数字が無くなります",
        }),
      ).not.toBeNull();
      expect(listCuedCells()).toEqual(["1行2列"]);
    });
  });

  describe("離れたマスに置いた場合", () => {
    beforeEach(() => {
      renderTutorial(violated);
    });

    test("離れている数字を言い、外す数字を指すこと", () => {
      const message = queryMessage({ headline: "4と5が離れています" });

      expect(message).not.toBeNull();
      expect(listCuedCells()).toEqual(["4行1列"]);
    });

    test("外す前にほかのマスを押すと、盤面を変えずに、先に外すことを言うこと", () => {
      fireEvent.click(getCell(1, 1));

      expect(getCell(1, 1).textContent).toBe("");
      expect(queryText("先に5を押して外します")).not.toBeNull();
      expect(queryText("4と5が離れています")).not.toBeNull();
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

      expect(listCuedCells()).toEqual(["1行2列"]);
    });

    test("答えと違うマスに置くと、赤くならなくても、起きたことを言って外す数字を指すこと", () => {
      fireEvent.click(getCell(1, 2));
      fireEvent.click(getCell(3, 5));

      expect(
        queryText("このままでは空いたまま\n残るマスができます"),
      ).not.toBeNull();
      expect(listCuedCells()).toEqual(["3行5列"]);
    });
  });

  describe("最後の手順を終えた直後の場合", () => {
    beforeEach(() => {
      renderTutorial(gapStep);
      fireEvent.click(getCell(2, 3));
    });

    test("次の一言に替わる前でも、残りの数字を置けること", () => {
      fireEvent.click(getCell(1, 2));

      expect(getCell(1, 2).textContent).toBe("15");
    });
  });

  describe("選んでいる数字がまだ決まらないときにヒントを押した場合", () => {
    function listCuedNumbers(): (string | null | undefined)[] {
      return Array.from(
        within(getScreen())
          .getByRole("group", { name: "並んだ数字" })
          .querySelectorAll('[data-tutorial-cue="pointer"]'),
        (cue) => cue.closest("button")?.textContent,
      );
    }

    beforeEach(() => {
      renderTutorial(perform(freePlayProgress, [pressNumber(15)]));
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
    });

    test("始めは、選ぶ数字だけを指すこと", () => {
      expect(listCuedNumbers()).toEqual(["23"]);
      expect(listCuedCells()).toEqual([]);
    });

    test("その数字を選ぶと、置くマスだけを指すこと", () => {
      fireEvent.click(within(getScreen()).getByRole("button", { name: "23" }));

      expect(listCuedNumbers()).toEqual([]);
      expect(listCuedCells()).toEqual(["5行5列"]);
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
