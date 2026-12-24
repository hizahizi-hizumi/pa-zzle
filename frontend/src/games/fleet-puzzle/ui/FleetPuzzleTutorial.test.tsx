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

    test("「海」を選ぶと、指す所を切り替えからマスへ移すこと", () => {
      fireEvent.click(getMark("海"));
      const pointer = getCell(2, 4).querySelector(
        '[data-tutorial-cue="pointer"]',
      );

      expect(queryMarkCue("海")).toBeNull();
      expect(pointer).not.toBeNull();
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

    test("海を選んで押すと、次の手順へ進むこと", () => {
      fireEvent.click(getMark("海"));
      fireEvent.click(getCell(2, 2));
      act(() => vi.advanceTimersByTime(NEXT_STEP_CUE_DELAY_MS));

      expect(queryMessage(steps[4]?.message)).not.toBeNull();
    });
  });

  test("海を付ける手順までは、切り替えを見せないこと", () => {
    renderTutorial(firstStepProgress);
    const before = getMark("海").closest(".invisible");
    cleanup();
    renderTutorial(finishSteps(1));
    const after = getMark("海").closest(".invisible");

    expect(before).not.toBeNull();
    expect(after).toBeNull();
  });

  test("数字を押す手順までは、押せる数字の知らせを見せないこと", () => {
    renderTutorial(finishSteps(4));
    const before = queryMatchedClue();
    cleanup();
    renderTutorial(finishSteps(5));
    const after = queryMatchedClue();

    expect(before).toBeNull();
    expect(after).not.toBeNull();
  });

  test.each([
    ["数字を押す手順", 5],
    ["一覧を伝える手順", 6],
  ] as const)("%s では、合っている数字を押すと行が海になること", (_, count) => {
    renderTutorial(finishSteps(count));

    fireEvent.click(queryMatchedClue() as HTMLElement);

    expect(getCell(3, 5).getAttribute("aria-label")).toContain("海");
  });

  test("一覧を伝える前は、置き違えた船を一覧で見つけた船に数えないこと", () => {
    renderTutorial(finishSteps(4));

    fireEvent.click(getCell(3, 2));

    expect(
      within(getScreen()).queryByRole("listitem", {
        name: "1マスの船 3隻中0隻",
      }),
    ).not.toBeNull();
  });

  test("最後の船を置くと、すぐに完成の一言に替わること", () => {
    const boardState = fleetPuzzleTutorial.goal().with(35, null);
    renderTutorial({ ...freePlayProgress, boardState });

    fireEvent.click(getCell(6, 6));

    expect(queryMessage(completion.home)).not.toBeNull();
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

    test("海を選んでヒントを押すと、「船」に戻すことも指すこと", () => {
      fireEvent.click(getMark("海"));
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      expect(queryMarkCue("船")).not.toBeNull();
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
