import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzlePress } from "@/games/fleet-puzzle/puzzle/transitions";
import {
  type FleetPuzzleTutorialRuleId,
  fleetPuzzleTutorial,
} from "@/games/fleet-puzzle/tutorial/tutorial";
import { FleetPuzzleTutorial } from "@/games/fleet-puzzle/ui/FleetPuzzleTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<FleetPuzzleTutorialRuleId, FleetPuzzleMarks>;

const { intro, rules, steps, freePlay, completion } = fleetPuzzleTutorial;
const firstStepProgress = finishTutorialIntro(
  startTutorial(fleetPuzzleTutorial),
);
const freePlayProgress = (
  [
    { type: "stroke", stroke: createFleetPuzzlePress(0) },
    { type: "stroke", stroke: createFleetPuzzlePress(2) },
    { type: "stroke", stroke: createFleetPuzzlePress(4) },
    { type: "fill-line", line: { axis: "column", index: 1 } },
  ] as const
).reduce<Progress>(
  (progress, action) =>
    performTutorialAction(fleetPuzzleTutorial, progress, action),
  firstStepProgress,
);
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
      fireEvent.click(getCell(1, 1));

      expect(getCell(1, 1).getAttribute("aria-label")).toContain("船");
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
      fireEvent.click(getCell(3, 1));
      act(() => vi.advanceTimersByTime(600));

      expect(
        within(getScreen()).queryByText("船が数字より多くなっています"),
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
        completion.play.detail ?? "",
      );

      expect(detail).not.toBeNull();
    });
  });
});
