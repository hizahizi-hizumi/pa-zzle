import {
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
const releasedProgress = pressCells(
  playingProgress,
  steps.map(({ cellIndex }) => cellIndex),
);
const lastPressProgress = pressCells(releasedProgress, [2, 3, 4, 9]);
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

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したパイプを回すと、水を流し、次の一言とパイプへ替えること", () => {
      const before = getCell("2行3列").getAttribute("aria-label");
      fireEvent.click(getCell("2行3列"));

      const headline = queryShownText(steps[1]?.message.headline);

      expect(before).toMatch(/水なし/);
      expect(getCell("2行3列").getAttribute("aria-label")).toMatch(/水あり/);
      expect(headline).not.toBeNull();
      expect(getCuedCells()).toEqual(["1行1列"]);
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
      const hintHeadline = queryShownText("このパイプの向きが違います");
      const hintedCues = getCuedCells();
      fireEvent.click(getCell("1行3列"));

      const cues = getCuedCells();

      expect(freePlayHeadline).not.toBeNull();
      expect(cuesBefore).toEqual([]);
      expect(hintHeadline).not.toBeNull();
      expect(hintedCues).toEqual(["1行3列"]);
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
