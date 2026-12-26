import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type {
  FleetPuzzleMarks,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleTutorialRuleId,
  fleetPuzzleTutorial,
} from "@/games/fleet-puzzle/tutorial/tutorial";
import { getBlankClearOffsetMs } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import {
  _private,
  FleetPuzzleTutorial,
} from "@/games/fleet-puzzle/ui/FleetPuzzleTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

const { NEXT_STEP_CUE_DELAY_MS } = _private;

type Progress = TutorialProgress<FleetPuzzleTutorialRuleId, FleetPuzzleMarks>;

const { intro, rules, steps, freePlay, completion } = fleetPuzzleTutorial;
const firstStepProgress = finishTutorialIntro(
  startTutorial(fleetPuzzleTutorial),
);
type Action = Parameters<typeof fleetPuzzleTutorial.perform>[2];

function place(mark: FleetPuzzlePlacedMark, cellIndex: number): Action {
  return { type: "stroke", stroke: createFleetPuzzlePress(cellIndex, mark) };
}

const stepActions: readonly (readonly Action[])[] = [
  [place("ship", 2)],
  [place("water", 9)],
  [place("ship", 4)],
  [place("water", 7)],
  [place("ship", 31)],
  [{ type: "fill-line", line: { axis: "column", index: 1 } }],
  [place("ship", 0)],
];

function finishSteps(count: number): Progress {
  return stepActions
    .slice(0, count)
    .flat()
    .reduce<Progress>(
      (progress, action) =>
        performTutorialAction(fleetPuzzleTutorial, progress, action),
      firstStepProgress,
    );
}

const freePlayProgress = finishSteps(stepActions.length);
const completedProgress: Progress = {
  ...freePlayProgress,
  boardState: fleetPuzzleTutorial.goal(),
  phase: "completed",
};

const solvedMarks = fleetPuzzleTutorial.goal();

describe("FleetPuzzleTutorial", () => {
  function renderTutorial(initialProgress?: Progress, fromHome = true) {
    render(
      <FleetPuzzleTutorial
        open
        playStart={fromHome ? { difficulty: "1", onStart: vi.fn() } : undefined}
        initialProgress={initialProgress}
        onClose={vi.fn()}
      />,
    );
  }

  function getScreen(): HTMLElement {
    return screen.getByRole("dialog", { name: "戦艦パズル" });
  }

  /** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
  function queryMessage(message: TutorialMessage | undefined) {
    return within(getScreen()).queryByText(
      (message?.headline ?? "").replaceAll("\n", " "),
    );
  }

  function getCell(row: number, column: number): HTMLElement {
    return within(getScreen()).getByRole("button", {
      name: new RegExp(`^${row}行${column}列 `),
    });
  }

  function getMark(name: "船" | "海"): HTMLElement {
    return within(getScreen()).getByRole("button", { name });
  }

  function queryMarkCue(name: "船" | "海"): Element | null {
    return getMark(name).querySelector("[data-tutorial-cue]");
  }

  function queryMatchedClue(): HTMLElement | null {
    return within(getScreen()).queryByRole("button", {
      name: "3行目の数字 0 合っている",
    });
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかの一文と、解き終えた盤面を押せないまま見せること", () => {
      const purpose = within(getScreen()).queryByText(intro.purpose);
      const cell = getCell(4, 1) as HTMLButtonElement;

      expect(purpose).not.toBeNull();
      expect(cell.getAttribute("aria-label")).toContain("船");
      expect(cell.disabled).toBe(true);
    });

    test("解き終えた盤面と一緒に、船の一覧も全部へこんだ姿で見せること", () => {
      const ships = within(
        within(getScreen()).getByRole("list", { name: "船の一覧" }),
      )
        .getAllByRole("listitem")
        .map((ship) => ship.getAttribute("aria-label"));

      expect(ships).toEqual([
        "3マスの船 2隻中2隻",
        "2マスの船 2隻中2隻",
        "1マスの船 3隻中3隻",
      ]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("最初の手順の一言を見せること", () => {
      const message = queryMessage(steps[0]?.message);

      expect(message).not.toBeNull();
    });

    test("切り替えを、まだ見せないこと", () => {
      const hidden = getMark("海").closest(".invisible");

      expect(hidden).not.toBeNull();
    });

    test("手順のマスを押すと船になること", () => {
      fireEvent.click(getCell(1, 3));

      expect(getCell(1, 3).getAttribute("aria-label")).toContain("船");
    });

    test("印の無いマスを押しても、盤面を変えずに印を濃くし直すこと", () => {
      fireEvent.click(getCell(4, 4));

      expect(getCell(4, 4).getAttribute("aria-label")).toContain("空白");
      expect(
        getScreen().querySelector('[data-tutorial-cue="recall"]'),
      ).not.toBeNull();
    });

    test("最後のマスを置いた直後は今の一言を保ち、結果を見せてから次の一言に替えること", () => {
      fireEvent.click(getCell(1, 3));
      const kept = queryMessage(steps[0]?.message) !== null;
      act(() => vi.advanceTimersByTime(NEXT_STEP_CUE_DELAY_MS));

      expect(kept).toBe(true);
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
    });
  });

  describe("海を付ける手順の場合", () => {
    beforeEach(() => {
      renderTutorial(finishSteps(1));
    });

    test("「船」のまま押すと、盤面を変えずに「海」を指し続けること", () => {
      fireEvent.click(getCell(2, 4));

      expect(getCell(2, 4).getAttribute("aria-label")).toContain("空白");
      expect(queryMarkCue("海")).not.toBeNull();
    });

    test("切り替えを見せること", () => {
      const hidden = getMark("海").closest(".invisible");

      expect(hidden).toBeNull();
    });

    describe("「海」を選んだ場合", () => {
      beforeEach(() => {
        fireEvent.click(getMark("海"));
      });

      test("切り替えではなく、マスを指すこと", () => {
        const pointer = getCell(2, 4).querySelector(
          '[data-tutorial-cue="pointer"]',
        );

        expect(queryMarkCue("海")).toBeNull();
        expect(pointer).not.toBeNull();
      });
    });
  });

  describe("離れ方を伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(finishSteps(3));
    });

    test("船か海かのどちらを選ぶかは、指さないこと", () => {
      const cues = [queryMarkCue("船"), queryMarkCue("海")];

      expect(cues).toEqual([null, null]);
    });

    test("船を置くと、くっついたことをすぐに返し、直すマスを指すこと", () => {
      fireEvent.click(getCell(2, 2));

      expect(
        within(getScreen()).queryByText("船がくっついています"),
      ).not.toBeNull();
      expect(getCell(2, 2).querySelector("[data-tutorial-cue]")).not.toBeNull();
    });

    describe("「海」を選んだ場合", () => {
      beforeEach(() => {
        fireEvent.click(getMark("海"));
      });

      test("押すと、次の手順へ進むこと", () => {
        fireEvent.click(getCell(2, 2));
        act(() => vi.advanceTimersByTime(NEXT_STEP_CUE_DELAY_MS));

        expect(queryMessage(steps[4]?.message)).not.toBeNull();
      });
    });
  });

  describe("数字を伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(finishSteps(4));
    });

    test("押せる数字の知らせを、まだ見せないこと", () => {
      const clue = queryMatchedClue();

      expect(clue).toBeNull();
    });

    test("置き違えた船の分は、一覧の船をへこませないこと", () => {
      fireEvent.click(getCell(3, 2));
      const group = within(getScreen()).queryByRole("listitem", {
        name: "1マスの船 3隻中0隻",
      });

      expect(group).not.toBeNull();
    });
  });

  test.each([
    ["数字を押す手順", 5],
    ["一覧を伝える手順", 6],
  ] as const)("%s では、合っている数字を押すと行が海になること", (_, count) => {
    renderTutorial(finishSteps(count));

    fireEvent.click(queryMatchedClue() as HTMLElement);

    expect(getCell(3, 5).getAttribute("aria-label")).toContain("海");
  });

  test("最後の船を置くと、すぐに完成の一言に替わること", () => {
    const boardState = fleetPuzzleTutorial.goal().with(35, null);
    renderTutorial({ ...freePlayProgress, boardState });

    fireEvent.click(getCell(6, 6));

    expect(queryMessage(completion.home)).not.toBeNull();
  });

  describe("最後の船を押す指を離す前に、次の指が触れた場合", () => {
    /** 数字の帯 0.8 マスを含めて、1マスを 100px にする。 */
    const boardWidth = 680;

    function touchAt(row: number, column: number, pointerId: number) {
      return {
        clientX: 80 + (column - 0.5) * 100,
        clientY: 80 + (row - 0.5) * 100,
        isPrimary: pointerId === 1,
        pointerId,
        pointerType: "touch",
      };
    }

    function getBoard(): HTMLElement {
      return within(getScreen()).getByRole("group", { name: "戦艦パズル盤面" });
    }

    beforeEach(() => {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, boardWidth, boardWidth),
      );
      renderTutorial({
        ...freePlayProgress,
        boardState: fleetPuzzleTutorial.goal().with(35, null),
      });
      fireEvent.pointerDown(getBoard(), touchAt(6, 6, 1));
      fireEvent.pointerDown(getBoard(), touchAt(4, 2, 2));
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("クリアした後に次の指を離しても、動かせないマスの反応を返さないこと", () => {
      fireEvent.pointerUp(getBoard(), touchAt(4, 2, 2));
      const lock = getBoard().querySelector('[data-motion="given-lock"]');

      expect(queryMessage(completion.home)).not.toBeNull();
      expect(lock).toBeNull();
    });

    test("次の指を離しても、最後に船を置いたマスから空白を海に変えること", () => {
      fireEvent.pointerUp(getBoard(), touchAt(4, 2, 2));
      const offsets = Array.from(
        getBoard().querySelectorAll('[data-clear-part="blank"]'),
        (blank) => Number(blank.getAttribute("data-clear-offset")),
      );

      expect(offsets).toEqual(
        solvedMarks.flatMap((mark, cellIndex) =>
          mark === null ? [getBlankClearOffsetMs(6, 35, cellIndex)] : [],
        ),
      );
    });
  });

  describe("手を離した後の場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("ヒントを押すまでは、手がかりを出さないこと", () => {
      const cue = getScreen().querySelector("[data-tutorial-cue]");

      expect(queryMessage(freePlay)).not.toBeNull();
      expect(cue).toBeNull();
    });

    test("ヒントを押すと、次に船と決まるマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      expect(getCell(4, 1).querySelector("[data-tutorial-cue]")).not.toBeNull();
    });

    test("ルールに合わない船が残ると、どのルールに当たったかを言うこと", () => {
      fireEvent.click(getCell(5, 4));

      expect(
        within(getScreen()).queryByText(
          "上から5行目の船のマスが 数字より多くなっています",
        ),
      ).not.toBeNull();
    });
  });

  describe("手を離した後に「海」を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
      fireEvent.click(getMark("海"));
    });

    test("ヒントを押すと、「船」に戻すことも指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      expect(queryMarkCue("船")).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("覚えたルールの振り返りを見せること", () => {
      const labels = rules.map(({ label }) =>
        within(getScreen()).queryByText(label),
      );

      expect(labels.every((label) => label !== null)).toBe(true);
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, false);
    });

    test("プレイ中に開いたときの一言を見せること", () => {
      const detail = within(getScreen()).queryByText(
        (completion.play.detail ?? "").replaceAll("\n", " "),
      );

      expect(detail).not.toBeNull();
    });
  });
});
