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
const idleCueDelayMs = 8000;
const boardSize = 6;

function pressCells(progress: Progress, cellIndices: readonly number[]) {
  return cellIndices.reduce(
    (current, cellIndex) =>
      performTutorialAction(lightsOffTutorial, current, { cellIndex }),
    progress,
  );
}

const playingProgress = finishTutorialIntro(startTutorial(lightsOffTutorial));
const searchingProgress = pressCells(playingProgress, [7]);
const releasedProgress = pressCells(searchingProgress, [16, 22]);
const completedProgress = completeTutorial(
  pressCells(releasedProgress, [31, 32]),
);

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ライツアウト" });
}

/** 一言は改行で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text = ""): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function getCell(cellIndex: number): HTMLElement {
  const position = `${Math.floor(cellIndex / boardSize) + 1}行${(cellIndex % boardSize) + 1}列`;
  return within(
    within(getScreen()).getByRole("group", { name: "ライツアウト盤面" }),
  ).getByRole("button", { name: new RegExp(`^${position} `) });
}

function listLitCells(): (string | undefined)[] {
  return within(getScreen())
    .getAllByRole("button", { name: /点灯$/ })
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
      const solvedCell = getCell(7).getAttribute("aria-label");

      expect(purpose).not.toBeNull();
      expect(solvedCell).toBe("2行2列 消灯");
    });

    test("はじめるを押すと、最初の盤面と一言に替え、押すマスを指すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = queryShownText(steps[0]?.message.headline);

      expect(headline).not.toBeNull();
      expect(getCell(7).getAttribute("aria-label")).toBe("2行2列 点灯");
      expect(getCuedCells()).toEqual(["2行2列"]);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(playingProgress);
    });

    test("指したマスを押すと、変わった明かりを見せてから、次の一言に替え、押すマスは指さないこと", () => {
      fireEvent.click(getCell(7));
      const heldHeadline = queryShownText(steps[0]?.message.headline);
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs);
      });

      const headline = queryShownText(steps[1]?.message.headline);

      expect(heldHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getCuedCells()).toEqual([]);
    });

    test("前の指を離す前に次の手順のマスへ触れても、2つとも押したことにすること", () => {
      const touch = { pointerType: "touch", clientX: 0, clientY: 0 };
      const first = getCell(7);
      const second = getCell(16);
      fireEvent.pointerDown(first, { ...touch, pointerId: 1 });
      fireEvent.pointerDown(second, { ...touch, pointerId: 2 });
      fireEvent.pointerUp(first, { ...touch, pointerId: 1 });
      fireEvent.pointerUp(second, { ...touch, pointerId: 2 });

      const litCells = listLitCells();

      expect(litCells).not.toContain("2行2列");
      expect(litCells).toContain("3行5列");
    });

    test("手の結果を見せている間に次の手順のマスを押すと、その手の結果も同じ長さだけ見せてから、次の一言に替えること", () => {
      fireEvent.click(getCell(7));
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs - 100);
      });
      fireEvent.click(getCell(16));
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs - 100);
      });
      const heldHeadline = queryShownText(steps[1]?.message.headline);
      act(() => {
        vi.advanceTimersByTime(100);
      });

      const headline = queryShownText(steps[2]?.message.headline);

      expect(heldHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
    });

    test("手の結果を見せている間に次の手順に無いマスを押しても、受けずに次の一言へ進むこと", () => {
      fireEvent.click(getCell(7));
      fireEvent.click(getCell(7));
      fireEvent.click(getCell(0));
      act(() => {
        vi.advanceTimersByTime(nextStepDelayMs);
      });

      const headline = queryShownText(steps[1]?.message.headline);

      expect(headline).not.toBeNull();
      expect(listLitCells()).not.toContain("1行1列");
    });

    test("ほかのマスを押しても盤面を変えず、指しているマスの枠を濃くし直すこと", () => {
      fireEvent.click(getCell(0));

      const recall = getCell(7).querySelector('[data-tutorial-cue="recall"]');

      expect(getCell(0).getAttribute("aria-label")).toBe("1行1列 消灯");
      expect(recall).not.toBeNull();
    });
  });

  describe("押すマスを探す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(searchingProgress);
    });

    test("手が止まったときだけ、押せる2マスを両方とも示すこと", () => {
      const cuesBefore = getCuedCells();
      act(() => {
        vi.advanceTimersByTime(idleCueDelayMs);
      });

      const cues = getCuedCells();

      expect(cuesBefore).toEqual([]);
      expect(cues).toEqual(["3行5列", "4行5列"]);
    });

    test("手順に無いマスを押すと、そのマスを指して戻し方を言い、押し直すと元の一言に戻ること", () => {
      const strayHeadline = "いま押したマスをもう一度押すと 押す前に戻ります";
      fireEvent.click(getCell(0));
      const shownStrayHeadline = queryShownText(strayHeadline);
      const strayCues = getCuedCells();
      fireEvent.click(getCell(0));

      const headline = queryShownText(steps[1]?.message.headline);

      expect(shownStrayHeadline).not.toBeNull();
      expect(strayCues).toEqual(["1行1列"]);
      expect(headline).not.toBeNull();
      expect(listLitCells()).not.toContain("1行1列");
    });
  });

  describe("残った十字の真ん中を探す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(pressCells(searchingProgress, [16]));
    });

    test("手順に無いマスを押すと、戻した後に十字の真ん中を押すことを言うこと", () => {
      fireEvent.click(getCell(0));

      const detail = queryShownText("戻したら残った十字の真ん中を押します");

      expect(detail).not.toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("ヒントを押したときだけ、次に押すマスを一言と一緒に示し、次の手で消すこと", () => {
      const freePlayHeadline = queryShownText(freePlay.headline);
      const cuesBefore = getCuedCells();
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "ヒント" }),
      );
      const hintHeadline = queryShownText(
        "下の輪も中の2マスを両方押すと消えます",
      );
      const hintedCues = getCuedCells();
      fireEvent.click(getCell(31));

      const cues = getCuedCells();

      expect(freePlayHeadline).not.toBeNull();
      expect(cuesBefore).toEqual([]);
      expect(hintHeadline).not.toBeNull();
      expect(hintedCues).toEqual(["6行2列", "6行3列"]);
      expect(cues).toEqual([]);
    });

    test("答えに無いマスを押しても、本番と同じく正誤を言わないこと", () => {
      fireEvent.click(getCell(0));

      const headline = queryShownText(freePlay.headline);

      expect(headline).not.toBeNull();
      expect(getCuedCells()).toEqual([]);
    });

    test("最後の明かりを消すと、完成の一言に替えること", () => {
      fireEvent.click(getCell(31));
      fireEvent.click(getCell(32));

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

  describe("プレイ中のメニューから開いて解き終えた場合", () => {
    beforeEach(() => {
      render(
        <LightsOffTutorial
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
