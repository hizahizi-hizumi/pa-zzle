import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { PipePuzzleBoardState } from "@/games/pipe-puzzle/puzzle/board";
import {
  type PipePuzzleTutorialRuleId,
  pipePuzzleTutorial,
} from "@/games/pipe-puzzle/tutorial/tutorial";
import { PipePuzzleTutorial } from "@/games/pipe-puzzle/ui/PipePuzzleTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  PipePuzzleTutorialRuleId,
  PipePuzzleBoardState
>;

const { intro, steps, freePlay, completion } = pipePuzzleTutorial;

function pressCells(progress: Progress, cellIndices: readonly number[]) {
  return cellIndices.reduce(
    (current, cellIndex) =>
      performTutorialAction(pipePuzzleTutorial, current, { cellIndex }),
    progress,
  );
}

const playingProgress = finishTutorialIntro(startTutorial(pipePuzzleTutorial));
/** 手順ごとに、答えの向きになるまで押すマス。 */
const stepPresses = [[6], [0, 0], [3, 3, 3], [5, 5]] as const;
const releasedProgress = pressCells(playingProgress, stepPresses.flat());
const lastPressProgress = pressCells(
  releasedProgress,
  [4, 7, 8, 11, 12, 12, 13, 13, 13, 14, 14, 15, 15],
);
const completedProgress = completeTutorial(pressCells(lastPressProgress, [15]));

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "パイプパズル" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function getCell(position: string): HTMLElement {
  return within(
    within(getScreen()).getByRole("group", { name: "パイプパズル盤面" }),
  ).getByRole("button", { name: new RegExp(`^${position} `) });
}

function getCuedCells(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button")
    .filter((button) => button.querySelector("[data-cell-cue]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

function listSpotlitCells(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button")
    .filter((button) => button.querySelector("[data-tutorial-spotlight]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(cleanup);

describe("PipePuzzleTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <PipePuzzleTutorial
        open
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかを、全部に水の届いた盤と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const dryCells = within(getScreen()).queryAllByRole("button", {
        name: /水なし/,
      });

      expect(purpose).not.toBeNull();
      expect(dryCells).toEqual([]);
    });

    test("はじめるを押すと、最初の盤面と一言に替え、回すパイプを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(headline).not.toBeNull();
      expect(getCuedCells()).toEqual(["2行3列"]);
    });
  });

  describe("手を引いている場合", () => {
    const NEXT_STEP_DELAY_MS = 900;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderTutorial(playingProgress);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function waitForNextStep() {
      act(() => {
        vi.advanceTimersByTime(NEXT_STEP_DELAY_MS);
      });
    }

    test("指したパイプを回すと、水の流れた結果を見せてから、次の一言とパイプへ替えること", () => {
      const before = getCell("2行3列").getAttribute("aria-label");
      fireEvent.click(getCell("2行3列"));
      const after = getCell("2行3列").getAttribute("aria-label");
      const keptHeadline = queryShownText(steps[0]?.message.headline);
      const cuesInBetween = getCuedCells();
      waitForNextStep();

      const nextHeadline = queryShownText(steps[1]?.message.headline);

      expect(before).toMatch(/水なし/);
      expect(after).toMatch(/水あり/);
      expect(keptHeadline).not.toBeNull();
      expect(cuesInBetween).toEqual([]);
      expect(nextHeadline).not.toBeNull();
      expect(getCuedCells()).toEqual(["1行1列"]);
    });

    test("結果を見せている間に続けて押しても、決まったパイプを回し過ぎないこと", () => {
      fireEvent.click(getCell("2行3列"));
      const settled = getCell("2行3列").getAttribute("aria-label");
      fireEvent.click(getCell("2行3列"));

      const pressedAgain = getCell("2行3列").getAttribute("aria-label");

      expect(pressedAgain).toBe(settled);
    });

    test("結果を見せている間に次のパイプを押すと、待たずに回して次の手順へ進むこと", () => {
      fireEvent.click(getCell("2行3列"));
      const before = getCell("1行1列").getAttribute("aria-label");
      fireEvent.click(getCell("1行1列"));

      const midwayHeadline = queryShownText(steps[1]?.midwayMessage?.headline);

      expect(getCell("1行1列").getAttribute("aria-label")).not.toBe(before);
      expect(midwayHeadline).not.toBeNull();
      expect(getCuedCells()).toEqual(["1行1列"]);
    });

    test("結果を見せている間に関係の無いパイプを押すと、待たずに次のパイプを指すこと", () => {
      fireEvent.click(getCell("2行3列"));
      fireEvent.click(getCell("4行4列"));

      const nextHeadline = queryShownText(steps[1]?.message.headline);

      expect(nextHeadline).not.toBeNull();
      expect(getCuedCells()).toEqual(["1行1列"]);
    });

    test("向きを決めるのに見る隣のある手順でだけ、そのパイプと隣を浮かび上がらせること", () => {
      const spotlitAtFirst = listSpotlitCells();
      fireEvent.click(getCell("2行3列"));
      waitForNextStep();

      const spotlit = listSpotlitCells();

      expect(spotlitAtFirst).toEqual([]);
      expect(spotlit).toEqual(["1行1列", "1行2列"]);
    });

    test("まだ合っていない向きのときは、合っていない所を言い、同じパイプを指し続けること", () => {
      fireEvent.click(getCell("2行3列"));
      waitForNextStep();
      fireEvent.click(getCell("1行1列"));

      const midwayHeadline = queryShownText(steps[1]?.midwayMessage?.headline);

      expect(midwayHeadline).not.toBeNull();
      expect(getCuedCells()).toEqual(["1行1列"]);
    });

    test("合う向きになったら、まだ合っていないと言うのをやめること", () => {
      fireEvent.click(getCell("2行3列"));
      waitForNextStep();
      fireEvent.click(getCell("1行1列"));
      fireEvent.click(getCell("1行1列"));

      const midwayHeadline = queryShownText(steps[1]?.midwayMessage?.headline);
      const stepHeadline = queryShownText(steps[1]?.message.headline);

      expect(midwayHeadline).toBeNull();
      expect(stepHeadline).not.toBeNull();
    });

    test("ほかのパイプを押しても回さず、指しているパイプの枠を濃くし直すこと", () => {
      const before = getCell("1行1列").getAttribute("aria-label");
      fireEvent.click(getCell("1行1列"));

      const recall = getCell("2行3列").querySelector(
        '[data-tutorial-cue="recall"]',
      );

      expect(getCell("1行1列").getAttribute("aria-label")).toBe(before);
      expect(recall).not.toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("ヒントを押したときだけ、次に回すパイプを一言と一緒に示し、回すと消すこと", () => {
      const freePlayHeadline = queryShownText(freePlay.headline);
      const cuesBefore = getCuedCells();
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
      const hintHeadline = queryShownText(
        "このパイプは口が盤面の外を向いています",
      );
      const hintedCues = getCuedCells();
      fireEvent.click(getCell("2行4列"));

      const cues = getCuedCells();

      expect(freePlayHeadline).not.toBeNull();
      expect(cuesBefore).toEqual([]);
      expect(hintHeadline).not.toBeNull();
      expect(hintedCues).toEqual(["2行4列"]);
      expect(cues).toEqual([]);
    });
  });

  describe("あと1回で解ける場合", () => {
    beforeEach(() => {
      renderTutorial(lastPressProgress);
    });

    test("最後のパイプを回すと、完成の一言に替えること", () => {
      fireEvent.click(getCell("4行4列"));

      const headline = queryShownText(completion.home.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("覚えたルールを振り返り、開いた難易度で遊び始められること", () => {
      const rules = pipePuzzleTutorial.rules.map(({ label }) =>
        queryShownText(label),
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /遊ぶ/ }),
      );

      expect(rules).not.toContain(null);
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度始めると、解けた盤面の水の色を残さずに、始まりの盤面を見せること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const dryCells = within(getScreen()).getAllByRole("button", {
        name: /水なし/,
      });
      const dryPipes = getScreen().querySelectorAll(
        "[data-pipe] .text-play-touch",
      );

      expect(dryPipes.length).toBe(dryCells.length);
    });
  });

  describe("プレイ中のメニューから開いて解き終えた場合", () => {
    beforeEach(() => {
      render(
        <PipePuzzleTutorial
          open
          initialProgress={completedProgress}
          onClose={onClose}
        />,
      );
    });

    test("プレイ中の盤面へのつながりを言い、プレイに戻れること", () => {
      const detail = queryShownText(completion.play.detail ?? "");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(detail).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
