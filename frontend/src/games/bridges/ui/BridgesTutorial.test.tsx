import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
import {
  _private,
  BRIDGES_TUTORIAL_BOARD,
  type BridgesTutorialBoardState,
  type BridgesTutorialRuleId,
  bridgesTutorial,
} from "@/games/bridges/tutorial/tutorial";
import { BridgesTutorial } from "@/games/bridges/ui/BridgesTutorial";
import { BOARD_MARGIN } from "@/games/bridges/ui/board/board-geometry";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
}));

const { edgeBetween, islandAt, steps } = _private;
const { intro, freePlay, completion } = bridgesTutorial;

type Progress = TutorialProgress<
  BridgesTutorialRuleId,
  BridgesTutorialBoardState
>;

/** 座標は1始まり。 */
type IslandAt = readonly [row: number, column: number];

type EdgeTaps = readonly [from: IslandAt, to: IslandAt, count: number];

const stepTaps: readonly (readonly EdgeTaps[])[] = [
  [[[2, 5], [4, 5], 1]],
  [[[4, 3], [4, 5], 2]],
  [
    [[1, 1], [1, 3], 2],
    [[1, 1], [3, 1], 2],
  ],
  [[[3, 1], [6, 1], 1]],
  [
    [[3, 6], [6, 6], 1],
    [[6, 3], [6, 6], 1],
  ],
];

const remainingTaps: readonly EdgeTaps[] = [
  [[1, 3], [1, 6], 1],
  [[1, 3], [4, 3], 2],
  [[3, 6], [6, 6], 1],
  [[4, 3], [6, 3], 2],
];

const blockedEdge = edgeBetween([3, 1], [3, 6]);

const violationReactionDelayMs = 500;
const nextStepDelayMs = 900;

/** 手を離した後に止まっていても、手がかりを勝手に出さないことを確かめる長さ。 */
const longIdleMs = 60_000;

const clearEnoughMs = 5000;

const crossingHeadline = "ここに架けるとほかの橋と交差します";

function cycleAll(progress: Progress, edges: readonly number[]): Progress {
  return edges.reduce(
    (current, edge) =>
      performTutorialAction(bridgesTutorial, current, { type: "cycle", edge }),
    progress,
  );
}

function toEdges(taps: readonly EdgeTaps[]): number[] {
  return taps.flatMap(([from, to, count]) =>
    Array.from({ length: count }, () => edgeBetween(from, to)),
  );
}

const firstStepProgress = finishTutorialIntro(startTutorial(bridgesTutorial));

function progressAfterSteps(count: number): Progress {
  return cycleAll(firstStepProgress, toEdges(stepTaps.slice(0, count).flat()));
}

const countStepProgress = progressAfterSteps(1);
const crossStepProgress = progressAfterSteps(3);
const readingStepProgress = progressAfterSteps(4);
const freePlayProgress = progressAfterSteps(stepTaps.length);

const remainingEdges = toEdges(remainingTaps);

const beforeLastMoveProgress = cycleAll(
  freePlayProgress,
  remainingEdges.slice(0, -1),
);

const completedProgress = completeTutorial(
  cycleAll(beforeLastMoveProgress, remainingEdges.slice(-1)),
);

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.mocked(playLayeredSound).mockClear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: BRIDGES_DISPLAY_NAME });
}

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function queryMessage(message: TutorialMessage | null | undefined) {
  return queryShownText(message?.headline ?? "");
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function pressHint(): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name: "ヒント" }));
}

function getBoard(): HTMLElement {
  return within(getScreen()).getByRole("group", {
    name: `${BRIDGES_DISPLAY_NAME}盤面 6行6列`,
  });
}

function toPointer(x: number, y: number) {
  const board = getBoard();
  const size = (BRIDGES_TUTORIAL_BOARD.width + 2 * BOARD_MARGIN) * 100;
  vi.spyOn(board, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, size, size),
  );
  return {
    board,
    point: {
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      clientX: (x + BOARD_MARGIN) * 100,
      clientY: (y + BOARD_MARGIN) * 100,
    },
  };
}

/** 交わる線と島の陸を避けるため、島の中心間の3/10を押す。 */
function tapBetween(
  [fromRow, fromColumn]: IslandAt,
  [toRow, toColumn]: IslandAt,
): void {
  const { board, point } = toPointer(
    fromColumn - 0.5 + (toColumn - fromColumn) * 0.3,
    fromRow - 0.5 + (toRow - fromRow) * 0.3,
  );
  fireEvent.pointerDown(board, point);
  fireEvent.pointerUp(board, point);
}

function tapBlockedEdge(): void {
  const { board, point } = toPointer(3.5, 2.5);
  fireEvent.pointerDown(board, point);
  fireEvent.pointerUp(board, point);
}

function getIslandLabel(row: number, column: number): string {
  return (
    within(getBoard()).getByRole("button", {
      name: new RegExp(`^${row}行${column}列の島`),
    }).textContent ?? ""
  );
}

function getCuedEdges(cue: "mark" | "pointer" | "recall" | "acknowledgement") {
  return [...getBoard().querySelectorAll(`[data-tutorial-cue="${cue}"]`)].map(
    (element) =>
      Number(element.closest("[data-cue-edge]")?.getAttribute("data-cue-edge")),
  );
}

function getSpotlitIslands(): number[] {
  return [...getBoard().querySelectorAll("[data-spotlit-island]")]
    .map((element) => Number(element.getAttribute("data-spotlit-island")))
    .sort((left, right) => left - right);
}

function getSpotlitEdges(): number[] {
  return [...getBoard().querySelectorAll("[data-spotlit-edge]")].map(
    (element) => Number(element.getAttribute("data-spotlit-edge")),
  );
}

function getScrim(): Element | null {
  return document.querySelector("[data-tutorial-focus-scrim]");
}

describe("BridgesTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    render(
      <BridgesTutorial
        open={true}
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "1", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかとゴールの一言を、印の無い解き終えた盤面と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const caption = queryShownText(intro.goalCaption);
      const label = getIslandLabel(1, 1);

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(label).toContain("橋4本");
      expect(getCuedEdges("pointer")).toEqual([]);
    });

    test("解き終えた盤面の橋を、クリアの演出を終えた後と同じ明るい木の色にすること", () => {
      const litDecks = getBoard().querySelectorAll("[data-bridges-lit-deck]");
      const planks = getBoard().querySelectorAll("[data-bridges-plank]");

      expect(planks.length).toBeGreaterThan(0);
      expect(litDecks).toHaveLength(planks.length);
    });

    test("はじめるを押すと、橋の無い始めの盤面で、最初の手順の一言と、押す辺を指で指す印を見せ、決め手が無いので覆わないこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const headline = queryMessage(steps[0]!.message);
      const pointed = getCuedEdges("pointer");

      expect(headline).not.toBeNull();
      expect(getIslandLabel(1, 1)).toContain("橋0本");
      expect(pointed).toEqual([edgeBetween([2, 5], [4, 5])]);
      expect(getScrim()).toBeNull();
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("ヒントを出さないこと", () => {
      const hintButton = queryHintButton();

      expect(hintButton).toBeNull();
    });

    test("印の無い辺を押すと、盤面を変えず、印の線を濃くし直すこと", () => {
      tapBetween([1, 1], [1, 3]);

      const recalled = getCuedEdges("recall");

      expect(getIslandLabel(1, 1)).toContain("橋0本");
      expect(recalled).toEqual([edgeBetween([2, 5], [4, 5])]);
    });

    test("印の辺を押すと1本架かり、架けた辺に応えて一言を保ち、その後で数字の手順の一言と決め手に替えること", () => {
      tapBetween([2, 5], [4, 5]);
      const acknowledged = getCuedEdges("acknowledgement");
      const keptHeadline = queryMessage(steps[0]!.message);
      advanceTime(nextStepDelayMs);

      const headline = queryMessage(steps[1]!.message);

      expect(getIslandLabel(2, 5)).toContain("橋1本");
      expect(acknowledged).toEqual([edgeBetween([2, 5], [4, 5])]);
      expect(keptHeadline).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getCuedEdges("pointer")).toEqual([]);
      expect(getSpotlitIslands()).toEqual(
        [islandAt(2, 5), islandAt(4, 3), islandAt(4, 5)].sort(
          (left, right) => left - right,
        ),
      );
      expect(getScrim()).not.toBeNull();
    });
  });

  describe("数字の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(countStepProgress);
    });

    test("まだ橋の無い、架ける島と島の間だけを明るい帯で見せること", () => {
      const lanes = getBoard().querySelectorAll(
        "[data-bridges-open-lanes] rect",
      );

      expect(getSpotlitEdges()).toHaveLength(2);
      expect(lanes).toHaveLength(1);
    });

    test("手順に無い辺を押すと、盤面を変えず、今の手順で何をするかを言うこと", () => {
      tapBetween([2, 5], [4, 5]);

      const headline = queryMessage(steps[1]!.offStepMessage);

      expect(getIslandLabel(2, 5)).toContain("橋1本");
      expect(headline).not.toBeNull();
    });

    test("交差に阻まれる辺を押すと、本番と同じく盤面を変えず、まだ伝えていない交差を違反と言わずに、今の手順で何をするかを言うこと", () => {
      tapBlockedEdge();

      const headline = queryMessage(steps[1]!.offStepMessage);

      expect(headline).not.toBeNull();
      expect(queryShownText(crossingHeadline)).toBeNull();
    });

    test("左の6への辺を1回押すと、もう一度押すよう途中の一言に替えること", () => {
      tapBetween([4, 3], [4, 5]);

      const midway = queryMessage(steps[1]!.midwayMessage);

      expect(midway).not.toBeNull();
    });
  });

  describe("数字の手順で、左の6への辺を1回押した場合", () => {
    const leftSixEdge = edgeBetween([4, 3], [4, 5]);

    beforeEach(() => {
      renderTutorial(cycleAll(countStepProgress, [leftSixEdge]));
    });

    test("手順に無い辺を押しても、盤面と食い違わない、今の手順で何をするかの一言を返すこと", () => {
      tapBetween([1, 1], [1, 3]);

      const headline = queryMessage(steps[1]!.offStepMessage);

      expect(headline).not.toBeNull();
      expect(getIslandLabel(4, 5)).toContain("橋2本");
    });

    test("もう一度押すと、架け終えた手順を残して見せてから、次の手順へ進むこと", () => {
      tapBetween([4, 3], [4, 5]);
      advanceTime(nextStepDelayMs);

      const headline = queryMessage(steps[2]!.message);

      expect(getIslandLabel(4, 5)).toContain("橋3本");
      expect(headline).not.toBeNull();
    });

    describe("もう一度押して2本目を架けた場合", () => {
      beforeEach(() => {
        tapBetween([4, 3], [4, 5]);
      });

      test("さらに押しても、架け終えた手順の一言を保ち、その後で次の手順のルールの一言に替えること", () => {
        tapBetween([4, 3], [4, 5]);
        const keptHeadline = queryMessage(steps[1]!.message);
        const midwayHeadline = queryMessage(steps[1]!.midwayMessage);
        advanceTime(nextStepDelayMs);

        const headline = queryMessage(steps[2]!.message);

        expect(keptHeadline).not.toBeNull();
        expect(midwayHeadline).toBeNull();
        expect(headline).not.toBeNull();
      });
    });
  });

  describe("交差の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(crossStepProgress);
    });

    test("右へ架けようとすると、本番と同じく盤面を変えずに、交差の一言と今の手順で何をするかを言うこと", () => {
      tapBlockedEdge();

      const headline = queryShownText(crossingHeadline);
      const detail = queryShownText(steps[3]!.blockedDetail ?? "");

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getIslandLabel(3, 6)).toContain("橋0本");
    });
  });

  describe("読みの手順で交差に阻まれた場合", () => {
    beforeEach(() => {
      renderTutorial(cycleAll(readingStepProgress, [blockedEdge]));
    });

    test("続けて手順に無い辺を押すと、交差の一言から、今の手順で何をするかの一言に替えること", () => {
      tapBetween([1, 3], [1, 6]);

      const headline = queryMessage(steps[4]!.offStepMessage);

      expect(headline).not.toBeNull();
      expect(queryShownText(crossingHeadline)).toBeNull();
    });
  });

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("手が止まっても、残りを架けることを伝え、印も覆いも出さずに、ヒントを出しておくこと", () => {
      advanceTime(longIdleMs);

      const headline = queryMessage(freePlay);

      expect(headline).not.toBeNull();
      expect(getCuedEdges("pointer")).toEqual([]);
      expect(getScrim()).toBeNull();
      expect(queryHintButton()).not.toBeNull();
    });

    test("ヒントを押すと、架ける辺に指の無い印を付け、決め手を覆いから抜いて、手がかりの一言に替え、ヒントを下げること", () => {
      pressHint();

      const marked = getCuedEdges("mark");

      expect(marked).toHaveLength(1);
      expect(getCuedEdges("pointer")).toEqual([]);
      expect(getScrim()).not.toBeNull();
      expect(queryMessage(freePlay)).toBeNull();
      expect(queryHintButton()).toBeNull();
    });

    describe("ヒントで示した場合", () => {
      beforeEach(() => {
        pressHint();
      });

      test("次の手を入れると、印を消して残りを架ける一言に戻すこと", () => {
        tapBetween([1, 3], [1, 6]);

        const headline = queryMessage(freePlay);

        expect(getCuedEdges("mark")).toEqual([]);
        expect(headline).not.toBeNull();
      });
    });
  });

  describe("手順を終えて、上の1への橋を1本架けた場合", () => {
    beforeEach(() => {
      renderTutorial(cycleAll(freePlayProgress, [edgeBetween([1, 3], [1, 6])]));
    });

    test("もう1本架けて数字より多い島を作り、違反が続くと、多い島と直し方を言い、直す辺に印を付け、ヒントを出さないこと", () => {
      tapBetween([1, 3], [1, 6]);
      advanceTime(violationReactionDelayMs);

      const headline = queryShownText("1の島から橋が\n数字より多く出ています");
      const detail = queryShownText("あと2回タップで1本に戻ります");

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getCuedEdges("mark")).toEqual([edgeBetween([1, 3], [1, 6])]);
      expect(queryHintButton()).toBeNull();
    });
  });

  describe("最後の1本を残した場合", () => {
    beforeEach(() => {
      renderTutorial(beforeLastMoveProgress);
    });

    test("最後の1本を架けると、解き終えた盤面の演出を終えてから、完成を伝えて終えたときの操作を出すこと", () => {
      tapBetween([4, 3], [6, 3]);
      advanceTime(clearEnoughMs);

      const headline = queryMessage(completion.home);
      const finish = within(getScreen()).queryByRole("button", {
        name: "レベル 1を遊ぶ",
      });

      expect(headline).not.toBeNull();
      expect(finish).not.toBeNull();
    });
  });

  describe("解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("完成を伝え、覚えたルールとつなぐ決まりを並べること", () => {
      const headline = queryMessage(completion.home);
      const recap = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(headline).not.toBeNull();
      expect(recap).toEqual([
        ...bridgesTutorial.rules.map(({ label }) => label),
        "全部の島を1つにつなぐと完成です",
      ]);
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、本番を始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 1を遊ぶ" }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、橋の無い盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const headline = queryMessage(steps[0]!.message);
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(headline).not.toBeNull();
      expect(getIslandLabel(1, 1)).toContain("橋0本");
      expect(startButton).toBeNull();
    });
  });
});
