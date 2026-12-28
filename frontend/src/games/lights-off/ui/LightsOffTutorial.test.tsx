import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import {
  type LightsOffTutorialBoardState,
  type LightsOffTutorialRuleId,
  lightsOffTutorial,
} from "@/games/lights-off/tutorial/tutorial";
import { LightsOffTutorial } from "@/games/lights-off/ui/LightsOffTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  LightsOffTutorialRuleId,
  LightsOffTutorialBoardState
>;

const { intro, steps, freePlay, completion } = lightsOffTutorial;
const nextStepDelayMs = 900;
const lastCellIndex = 23;

function pressCells(progress: Progress, cellIndices: readonly number[]) {
  return cellIndices.reduce(
    (current, cellIndex) =>
      performTutorialAction(lightsOffTutorial, current, { cellIndex }),
    progress,
  );
}

const playingProgress = finishTutorialIntro(startTutorial(lightsOffTutorial));
const releasedProgress = pressCells(
  playingProgress,
  steps.map(({ pressedCellIndex }) => pressedCellIndex),
);
const completedProgress = completeTutorial(
  pressCells(releasedProgress, [lastCellIndex]),
);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "消灯パズル" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function getCell(cellIndex: number): HTMLElement {
  const position = `${Math.floor(cellIndex / 5) + 1}行${(cellIndex % 5) + 1}列`;
  return within(
    within(getScreen()).getByRole("group", { name: "消灯パズル盤面" }),
  ).getByRole("button", { name: new RegExp(`^${position} `) });
}

function listMarkedCells(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button", { name: /灯 印$/ })
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

function getCuedCells(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button")
    .filter((button) => button.querySelector("[data-cell-cue]"))
    .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LightsOffTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <LightsOffTutorial
        open
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかを、全部消えた盤と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const solvedCell = getCell(6).getAttribute("aria-label");

      expect(purpose).not.toBeNull();
      expect(solvedCell).toBe("2行2列 消灯 印");
    });

    test("はじめるを押すと、始めの盤と最初の一言に替え、押すマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(headline).not.toBeNull();
      expect(getCell(6).getAttribute("aria-label")).toBe("2行2列 点灯");
      expect(getCuedCells()).toEqual(["2行2列"]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したマスを押すと、変わった明かりを見せてから、次の一言と印に替えること", () => {
      fireEvent.click(getCell(6));
      const heldHeadline = queryShownText(steps[0]?.message.headline);
      const heldCues = getCuedCells();
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs);
      });

      const headline = queryShownText(steps[1]?.message.headline);

      expect(heldHeadline).not.toBeNull();
      expect(heldCues).toEqual([]);
      expect(headline).not.toBeNull();
      expect(getCuedCells()).toEqual(["4行4列"]);
    });

    test("前の指を離す前に次の手順のマスへ触れても、2つとも押したことにすること", () => {
      const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
      const first = getCell(6);
      const second = getCell(18);
      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

      const markedCells = listMarkedCells();

      expect(markedCells).toEqual(["2行2列", "4行4列"]);
    });

    test("ほかのマスを押しても盤を変えず、指しているマスの印を濃くし直すこと", () => {
      fireEvent.click(getCell(0));

      const recall = getCell(6).querySelector('[data-tutorial-cue="recall"]');

      expect(getCell(0).getAttribute("aria-label")).toBe("1行1列 消灯");
      expect(recall).not.toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("ヒントを押したときだけ、次に押すマスを指すこと", () => {
      const cuesBefore = getCuedCells();
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );

      const cues = getCuedCells();

      expect(queryShownText(freePlay.headline)).not.toBeNull();
      expect(cuesBefore).toEqual([]);
      expect(cues).toEqual(["5行4列"]);
    });

    test("最後の明かりを消すと、完成の一言に替えること", () => {
      fireEvent.click(getCell(lastCellIndex));

      const headline = queryShownText(completion.home.headline);

      expect(headline).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("覚えたルールを振り返り、開いた難易度で遊び始められること", () => {
      const rules = lightsOffTutorial.rules.map(({ label }) =>
        queryShownText(label),
      );
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: /遊ぶ/ }),
      );

      expect(rules).not.toContain(null);
      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
