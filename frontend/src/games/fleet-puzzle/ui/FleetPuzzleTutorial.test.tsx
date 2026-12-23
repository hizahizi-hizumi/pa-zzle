import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { SETTLE_DELAY_MS } from "@/games/fleet-puzzle/play/settle-delay";
import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleTutorialRuleId,
  fleetPuzzleTutorial,
} from "@/games/fleet-puzzle/tutorial/tutorial";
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

function press(cellIndex: number): Action {
  return { type: "stroke", stroke: createFleetPuzzlePress(cellIndex) };
}

const stepActions: readonly (readonly Action[])[] = [
  [press(2), press(4)],
  [press(7), press(7)],
  [press(31)],
  [{ type: "fill-line", line: { axis: "column", index: 1 } }],
  [press(0)],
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

    test("解き終えた盤面と一緒に、船の一覧も全部見つけた姿で見せること", () => {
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
      fireEvent.click(getCell(1, 5));
      const kept = queryMessage(steps[0]?.message) !== null;
      act(() => vi.advanceTimersByTime(NEXT_STEP_CUE_DELAY_MS));

      expect(kept).toBe(true);
      expect(queryMessage(steps[1]?.message)).not.toBeNull();
    });
  });

  describe("離れ方を伝える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(finishSteps(1));
      fireEvent.click(getCell(2, 2));
    });

    test("1回押して船のままにすると、くっついたことと海にする押し方を返すこと", () => {
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));

      expect(
        within(getScreen()).queryByText("船がくっついています"),
      ).not.toBeNull();
      expect(getCell(2, 2).querySelector("[data-tutorial-cue]")).not.toBeNull();
    });

    test("続けて押して海にすると、くっついたとは言わずに次の手順へ進むこと", () => {
      fireEvent.click(getCell(2, 2));
      const scolded = within(getScreen()).queryByText("船がくっついています");
      act(() => vi.advanceTimersByTime(NEXT_STEP_CUE_DELAY_MS));

      expect(scolded).toBeNull();
      expect(queryMessage(steps[2]?.message)).not.toBeNull();
    });
  });

  test("数字を押す手順までは、押せる数字の知らせを見せないこと", () => {
    renderTutorial(finishSteps(2));
    const before = queryMatchedClue();
    cleanup();
    renderTutorial(finishSteps(3));
    const after = queryMatchedClue();

    expect(before).toBeNull();
    expect(after).not.toBeNull();
  });

  test.each([
    ["数字を押す手順", 3],
    ["一覧を伝える手順", 4],
  ] as const)("%s では、合っている数字を押すと行が海になること", (_, count) => {
    renderTutorial(finishSteps(count));

    fireEvent.click(queryMatchedClue() as HTMLElement);

    expect(getCell(3, 5).getAttribute("aria-label")).toContain("海");
  });

  test("一覧を伝える前は、置き違えた船を一覧で見つけた船に数えないこと", () => {
    renderTutorial(finishSteps(2));

    fireEvent.click(getCell(3, 2));
    act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));

    expect(
      within(getScreen()).queryByRole("listitem", {
        name: "1マスの船 3隻中0隻",
      }),
    ).not.toBeNull();
  });

  test("最後の船を押してから間を置くと、完成の一言に替わること", () => {
    const boardState = fleetPuzzleTutorial.goal().with(35, null);
    renderTutorial({ ...freePlayProgress, boardState });

    fireEvent.click(getCell(6, 6));
    const waiting = queryMessage(completion.home);
    act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));

    expect(waiting).toBeNull();
    expect(queryMessage(completion.home)).not.toBeNull();
  });

  describe("船を押した直後に、同じマスへ指を置いている場合", () => {
    /** 数字の帯 0.8 マスを含めて、1マスを 100px にする。 */
    const boardWidth = 680;

    function pointAt(row: number, column: number) {
      return {
        clientX: 80 + (column - 0.5) * 100,
        clientY: 80 + (row - 0.5) * 100,
        isPrimary: true,
        pointerId: 1,
        pointerType: "touch",
      };
    }

    beforeEach(() => {
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, boardWidth, boardWidth),
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test.each([
      [
        "ルールに合わない",
        freePlayProgress.boardState,
        [5, 4],
        "上から5行目の船のマスが 数字より多くなっています",
      ],
      [
        "解けた",
        fleetPuzzleTutorial.goal().with(35, null),
        [6, 6],
        completion.home.headline.replaceAll("\n", " "),
      ],
    ] as const)(
      "%s盤面でも、指を置いている間は待つ時間が過ぎても知らせず、やめて待ち直してから知らせること",
      (_, boardState, [row, column], message) => {
        renderTutorial({ ...freePlayProgress, boardState });
        const boardElement = within(getScreen()).getByRole("group", {
          name: "戦艦パズル盤面",
        });

        fireEvent.click(getCell(row, column));
        fireEvent.pointerDown(boardElement, pointAt(row, column));
        act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS * 2));
        const whileHolding = within(getScreen()).queryByText(message);
        fireEvent.pointerCancel(boardElement, pointAt(row, column));
        act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));
        const afterCancel = within(getScreen()).queryByText(message);

        expect(whileHolding).toBeNull();
        expect(afterCancel).not.toBeNull();
      },
    );
  });

  test("最後の船を押してからほかのマスを押すと、そのマスを変えずに完成にすること", () => {
    const boardState = fleetPuzzleTutorial.goal().with(35, null);
    renderTutorial({ ...freePlayProgress, boardState });

    fireEvent.click(getCell(6, 6));
    fireEvent.click(getCell(1, 1));

    expect(queryMessage(completion.home)).not.toBeNull();
    expect(getCell(1, 1).getAttribute("aria-label")).toContain("船");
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
      act(() => vi.advanceTimersByTime(SETTLE_DELAY_MS));

      expect(
        within(getScreen()).queryByText(
          "上から5行目の船のマスが 数字より多くなっています",
        ),
      ).not.toBeNull();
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
