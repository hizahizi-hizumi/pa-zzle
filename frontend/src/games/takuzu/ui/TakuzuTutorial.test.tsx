import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { TAKUZU_DISPLAY_NAME } from "@/games/takuzu/display-name";
import type { TakuzuTile } from "@/games/takuzu/puzzle/board";
import {
  describeTakuzuTutorialRule,
  type TakuzuTutorialAction,
  type TakuzuTutorialBoardState,
  type TakuzuTutorialRuleId,
  takuzuTutorial,
} from "@/games/takuzu/tutorial/tutorial";
import { CLEAR_WAVE_STAGGER_MS } from "@/games/takuzu/ui/board/clear/TakuzuClearAnimation";
import { TakuzuTutorial } from "@/games/takuzu/ui/TakuzuTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playLayeredSound: vi.fn(),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

const { intro, rules, steps, freePlay, completion } = takuzuTutorial;

type Progress = TutorialProgress<
  TakuzuTutorialRuleId,
  TakuzuTutorialBoardState
>;

type CellPlacement = readonly [row: number, column: number, tile: TakuzuTile];

/** 手順ごとに印を付けるマスと、その解。`a` が0、`b` が1。 */
const stepPlacements: readonly (readonly CellPlacement[])[] = [
  [[4, 1, "b"]],
  [[1, 3, "b"]],
  [[2, 4, "b"]],
  [
    [3, 1, "b"],
    [3, 4, "a"],
  ],
];

/** 手順を終えた後に残る上と下の行のマスと、その解。最後の1マスで解き終える。 */
const remainingPlacements: readonly CellPlacement[] = [
  [1, 1, "a"],
  [1, 2, "a"],
  [1, 4, "b"],
  [4, 2, "a"],
  [4, 3, "b"],
];

const violationReactionDelayMs = 500;

/** 手順のマスを正しい手へ向かう途中にしたまま手が止まってから、盤面にルールに合わないところを示すまでの間。 */
const towardStepRevealDelayMs = 1000;

/** ルールの手順を終えてから、置いたマスと決め手を残して見せ、次の印を付けるまでの間。 */
const nextStepCueDelayMs = 900;

/** 2マスを自分で埋める手順で、手が止まってから指を出すまでの間。 */
const idlePointerDelayMs = 4000;

/** 手を離した後に止まっていても、手がかりを勝手に出さないことを確かめる長さ。 */
const longIdleMs = 60_000;

/** 入口の動きを見せ終えるのに十分な間。 */
const introEnoughMs = 2000;

function getCellIndex(row: number, column: number): number {
  return (row - 1) * 4 + (column - 1);
}

function tapAction(row: number, column: number): TakuzuTutorialAction {
  return {
    type: "cycle",
    cellIndex: getCellIndex(row, column),
    direction: "forward",
  };
}

function placeActions(
  placements: readonly CellPlacement[],
): TakuzuTutorialAction[] {
  return placements.map(([row, column, cell]) => ({
    type: "place",
    cellIndex: getCellIndex(row, column),
    cell,
  }));
}

function performAll(
  progress: Progress,
  actions: readonly TakuzuTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) => performTutorialAction(takuzuTutorial, current, action),
    progress,
  );
}

const firstStepProgress = finishTutorialIntro(startTutorial(takuzuTutorial));

function progressAfterSteps(count: number): Progress {
  return performAll(
    firstStepProgress,
    placeActions(stepPlacements.slice(0, count).flat()),
  );
}

const sameOrderStepProgress = progressAfterSteps(3);

/** 同じ並びを示す手順で、3行目と見比べる上の行のマス。 */
const comparedCells = [
  "2行1列",
  "2行2列",
  "2行3列",
  "2行4列",
  "3行1列",
  "3行2列",
  "3行3列",
  "3行4列",
];

const freePlayProgress = progressAfterSteps(stepPlacements.length);

const beforeLastMoveProgress = performAll(
  freePlayProgress,
  placeActions(remainingPlacements.slice(0, -1)),
);

const completedProgress = completeTutorial(
  performAll(
    beforeLastMoveProgress,
    placeActions(remainingPlacements.slice(-1)),
  ),
);

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.mocked(playLayeredSound).mockClear();
  delete (HTMLElement.prototype as { animate?: Element["animate"] }).animate;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function installAnimate() {
  const animate = vi.fn(
    () =>
      ({
        cancel: vi.fn(),
        finished: Promise.resolve(),
      }) as unknown as Animation,
  );
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  return animate;
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function stubReducedMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true }) as MediaQueryList),
  );
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: TAKUZU_DISPLAY_NAME });
}

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function queryShownText(text: string): HTMLElement | null {
  return within(getScreen()).queryByText(text.replaceAll("\n", " "));
}

function queryMessage(
  message: TutorialMessage | undefined,
): HTMLElement | null {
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
    name: `${TAKUZU_DISPLAY_NAME}盤面`,
  });
}

function getCell(row: number, column: number): HTMLElement {
  return within(getBoard()).getByRole("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

function getCellLabel(row: number, column: number): string | null {
  return getCell(row, column).getAttribute("aria-label");
}

function tapCell(row: number, column: number): void {
  fireEvent.click(getCell(row, column));
}

/** キーで直接置く。`0` が0、`1` が1。 */
function pressKeyOnCell(row: number, column: number, key: "0" | "1"): void {
  act(() => {
    getCell(row, column).focus();
  });
  fireEvent.keyDown(getCell(row, column), { key });
}

function getCellPositions(selector: string): string[] {
  return within(getBoard())
    .getAllByRole("button")
    .filter((cell) => cell.querySelector(selector))
    .map((cell) => cell.getAttribute("aria-label")?.split(" ")[0] ?? "");
}

function getCuedCellPositions(kind: "hint" | "fitted"): string[] {
  return getCellPositions(`[data-cell-cue="${kind}"]`);
}

function getHintedCellPositions(): string[] {
  return getCuedCellPositions("hint");
}

/** 指で指しているマスの位置。 */
function getPointedCellPositions(): string[] {
  return getCellPositions('[data-tutorial-cue="pointer"]');
}

/** 盤面の覆いから抜いて、元の明るさで見せているマスの位置。 */
function getSpotlitCellPositions(): string[] {
  return getCellPositions("[data-tutorial-spotlight]");
}

/** 盤面の中を覆う覆い。覆っていなければ `null`。 */
function getScrim(): Element | null {
  return document.querySelector("[data-tutorial-focus-scrim]");
}

/** 本番と同じく、盤面の縁の外の両端に違反の印を付けている行・列の数。 */
function getViolatedLineCount(): number {
  return getBoard().querySelectorAll("span[data-violated]").length / 2;
}

function getRecallCue(row: number, column: number): Element | null {
  return getCell(row, column).querySelector('[data-tutorial-cue="recall"]');
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

describe("TakuzuTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ) {
    return render(
      <TakuzuTutorial
        open={true}
        playStart={fromHome ? playStart : undefined}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "3", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("名前と、何をするパズルかとゴールの一言を、印の無い解き終えた盤面と一緒に見せ、進み具合を0にすること", () => {
      const title = within(getScreen()).getByRole("heading", {
        name: TAKUZU_DISPLAY_NAME,
      });
      const purpose = queryShownText(intro.purpose);
      const caption = queryShownText(intro.goalCaption);
      const labels = [getCellLabel(1, 1), getCellLabel(4, 1)];

      expect(title).toBeTruthy();
      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(labels).toEqual(["1行1列 0", "4行1列 1"]);
      expect(getHintedCellPositions()).toEqual([]);
      expect(getPointedCellPositions()).toEqual([]);
      expect(getSpotlitCellPositions()).toEqual([]);
      expect(getProgressValue()).toBe("0");
    });

    test("盤面を押しても、ゴールの盤面を見せたまま、はじめるを待つこと", () => {
      tapCell(1, 1);

      const label = getCellLabel(1, 1);
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(label).toBe("1行1列 0");
      expect(startButton).not.toBeNull();
    });

    test("はじめるを押すと、始めの盤面に替え、最初の手順の一言と、指で指す印のマスを見せ、決め手が無いので覆わないこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const headline = queryMessage(steps[0]?.message);
      const labels = [getCellLabel(4, 1), getCellLabel(2, 1)];

      expect(headline).not.toBeNull();
      expect(labels).toEqual(["4行1列 空き", "2行1列 0 固定"]);
      expect(getHintedCellPositions()).toEqual(["4行1列"]);
      expect(getPointedCellPositions()).toEqual(["4行1列"]);
      expect(getSpotlitCellPositions()).toEqual([]);
      expect(getScrim()).toBeNull();
    });
  });

  describe("手順の途中の場合", () => {
    const midwayProgress = progressAfterSteps(2);
    let rerenderTutorial: (open: boolean) => void;

    beforeEach(() => {
      const { rerender } = renderTutorial(midwayProgress);
      rerenderTutorial = function rerenderTutorial(open) {
        rerender(
          <TakuzuTutorial
            open={open}
            playStart={playStart}
            onClose={onClose}
          />,
        );
      };
    });

    test("閉じるを押すと、閉じる操作を知らせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "閉じる" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });

    describe("閉じるを押して閉じた場合", () => {
      beforeEach(() => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "閉じる" }),
        );
        rerenderTutorial(false);
      });

      test("開き直すと、入口から始まること", () => {
        rerenderTutorial(true);

        const purpose = queryShownText(intro.purpose);

        expect(purpose).not.toBeNull();
        expect(getProgressValue()).toBe("0");
      });
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("印のマスを1回タップすると0になり、もう一度タップするよう途中の一言に替えて、印を付け続けること", () => {
      tapCell(4, 1);

      const label = getCellLabel(4, 1);
      const midway = queryMessage(steps[0]?.midwayMessage ?? undefined);

      expect(label).toBe("4行1列 0");
      expect(midway).not.toBeNull();
      expect(getHintedCellPositions()).toEqual(["4行1列"]);
    });

    test("ヒントを出さないこと", () => {
      const hintButton = queryHintButton();

      expect(hintButton).toBeNull();
    });

    test("1回タップした0のまま手が止まっても、ルールに合わないところが無ければ途中の一言のままにすること", () => {
      tapCell(4, 1);
      advanceTime(towardStepRevealDelayMs);

      const midway = queryMessage(steps[0]?.midwayMessage ?? undefined);

      expect(getCellLabel(4, 1)).toBe("4行1列 0");
      expect(midway).not.toBeNull();
    });

    const soundCases = [
      ["印のマスをタップして置く", 4, 1, "tile-a-placed"],
      ["固定マスを押す", 2, 1, "invalid"],
    ] as const;

    test.each(soundCases)(
      "%sと、本番と同じ音を鳴らすこと",
      (_, row, column, soundName) => {
        tapCell(row, column);

        const playedUrls = vi
          .mocked(playSound)
          .mock.calls.map(([sound]) => sound.url);

        expect(playedUrls).toEqual([expect.stringContaining(soundName)]);
      },
    );

    const outsideCases = [
      ["印の無い空きマスをタップする", () => tapCell(1, 1)],
      ["印の無い空きマスにキーで置く", () => pressKeyOnCell(1, 2, "0")],
      ["固定マスをタップする", () => tapCell(2, 1)],
    ] as const;

    test.each(outsideCases)(
      "%sと、何も置かず、赤を使わずに、指で指したまま印の線を濃くすること",
      (_, operate) => {
        operate();

        expect(getCellLabel(1, 1)).toBe("1行1列 空き");
        expect(getCellLabel(1, 2)).toBe("1行2列 空き");
        expect(getHintedCellPositions()).toEqual(["4行1列"]);
        expect(getPointedCellPositions()).toEqual(["4行1列"]);
        expect(getRecallCue(4, 1)).not.toBeNull();
        expect(queryShownText("0が3つ続いています")).toBeNull();
      },
    );

    describe.each(outsideCases)(
      "%s操作で印の線を濃くした場合",
      (_, operate) => {
        beforeEach(() => {
          operate();
        });

        test("同じ操作をもう一度すると、印の線を濃くし直すこと", () => {
          const firstRecall = getRecallCue(4, 1);
          operate();

          const secondRecall = getRecallCue(4, 1);

          expect(secondRecall).not.toBeNull();
          expect(secondRecall).not.toBe(firstRecall);
        });
      },
    );
  });

  describe("操作を教える手順で、印のマスを1回タップして0にした場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(firstStepProgress, [tapAction(4, 1)]));
    });

    test("もう一度タップして1にすると、そのマスに応えて見せたまま、待たずに次の印と一言に替え、進み具合を進めること", () => {
      tapCell(4, 1);

      const fitted = getCuedCellPositions("fitted");
      const headline = queryMessage(steps[1]?.message);

      expect(getCellLabel(4, 1)).toBe("4行1列 1");
      expect(fitted).toEqual(["4行1列"]);
      expect(headline).not.toBeNull();
      expect(getHintedCellPositions()).toEqual(["1行3列"]);
      expect(getProgressValue()).toBe("10");
    });

    describe("印の無いマスを押して印の線を濃くした場合", () => {
      beforeEach(() => {
        tapCell(1, 1);
      });

      test("手順どおりに置くと、次の印の線を濃くしないこと", () => {
        tapCell(4, 1);

        const recalled = getCellPositions('[data-tutorial-cue="recall"]');

        expect(getHintedCellPositions()).toEqual(["1行3列"]);
        expect(recalled).toEqual([]);
      });
    });
  });

  describe("3つ続かないことを示す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(1));
    });

    test("ルールを示し、印のマスを指で指して、そのマスと決める縦に並んだ2つの0だけを覆いから抜くこと", () => {
      const headline = queryMessage(steps[1]?.message);

      expect(headline).not.toBeNull();
      expect(getHintedCellPositions()).toEqual(["1行3列"]);
      expect(getPointedCellPositions()).toEqual(["1行3列"]);
      expect(getScrim()).not.toBeNull();
      expect(getSpotlitCellPositions()).toEqual(["1行3列", "2行3列", "3行3列"]);
    });

    test("キーで0を入れて違反が続くと、置き直し方を添えた違反の一言を出し、数字は揺らさず、印を付け続けること", () => {
      const animate = installAnimate();
      pressKeyOnCell(1, 3, "0");
      const messageBeforeSettled = queryShownText("0が3つ続いています");
      advanceTime(violationReactionDelayMs);

      const message = queryShownText("0が3つ続いています");
      const detail = queryShownText("もう一度タップすると1に変わります");

      expect(messageBeforeSettled).toBeNull();
      expect(message).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getCellLabel(1, 3)).toBe("1行3列 0 3連続");
      expect(animate).not.toHaveBeenCalled();
      expect(getHintedCellPositions()).toEqual(["1行3列"]);
    });

    test("1回タップした0のまま手が止まると、盤面で3つ続くマスを示し、一言をその違反に替えること", () => {
      tapCell(1, 3);
      advanceTime(towardStepRevealDelayMs - 1);
      const labelBeforeSettled = getCellLabel(1, 3);
      const headlineBeforeSettled = queryMessage(steps[1]?.message);
      advanceTime(1);

      const message = queryShownText("0が3つ続いています");
      const detail = queryShownText("もう一度タップすると1に変わります");

      expect(labelBeforeSettled).toBe("1行3列 0");
      expect(headlineBeforeSettled).not.toBeNull();
      expect(getCellLabel(1, 3)).toBe("1行3列 0 3連続");
      expect(message).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getHintedCellPositions()).toEqual(["1行3列"]);
    });
  });

  describe("3つ続かないことを示す手順で、印のマスを1回タップして0にした場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(progressAfterSteps(1), [tapAction(1, 3)]));
    });

    test("1にすると、進み具合をすぐ進め、置いたマスと決め手と一言を残して見せてから、次の印とその決め手と一言に替えること", () => {
      tapCell(1, 3);
      const fitted = getCuedCellPositions("fitted");
      const hintedRightAfter = getHintedCellPositions();
      const spotlitRightAfter = getSpotlitCellPositions();
      const headlineRightAfter = queryMessage(steps[1]?.message);
      const progressRightAfter = getProgressValue();
      advanceTime(nextStepCueDelayMs - 1);
      const headlineBeforeNext = queryMessage(steps[1]?.message);
      advanceTime(1);

      const headline = queryMessage(steps[2]?.message);

      expect(fitted).toEqual(["1行3列"]);
      expect(hintedRightAfter).toEqual([]);
      expect(spotlitRightAfter).toEqual(["1行3列", "2行3列", "3行3列"]);
      expect(headlineRightAfter).not.toBeNull();
      expect(progressRightAfter).toBe("20");
      expect(headlineBeforeNext).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(getHintedCellPositions()).toEqual(["2行4列"]);
      expect(getPointedCellPositions()).toEqual(["2行4列"]);
      expect(getSpotlitCellPositions()).toEqual([
        "2行1列",
        "2行2列",
        "2行3列",
        "2行4列",
      ]);
    });
  });

  describe("同じ数を示す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(progressAfterSteps(2));
    });

    test("0が多すぎる行を作ると、本番と同じくその行の縁の外に印を付け、違反の一言を出すこと", () => {
      pressKeyOnCell(2, 4, "0");
      advanceTime(violationReactionDelayMs);

      const message = queryShownText("この行は0が多すぎます");

      expect(message).not.toBeNull();
      expect(getCellLabel(2, 4)).toBe("2行4列 0 行の個数超過");
      expect(getViolatedLineCount()).toBe(1);
    });
  });

  describe("同じ並びを示す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(sameOrderStepProgress);
    });

    test("ルールと埋め方を示し、3行目の2マスに印だけを付けて指では指さず、3行目と見比べる上の行を覆いから抜くこと", () => {
      const headline = queryMessage(steps[3]?.message);
      const detail = queryShownText(steps[3]?.message.detail ?? "");

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getHintedCellPositions()).toEqual(["3行1列", "3行4列"]);
      expect(getPointedCellPositions()).toEqual([]);
      expect(getSpotlitCellPositions()).toEqual(comparedCells);
    });

    test("手が止まると、最初に埋める印のマスを指で指し、ヒントは出さないこと", () => {
      advanceTime(idlePointerDelayMs - 1);
      const pointedBeforeIdle = getPointedCellPositions();
      advanceTime(1);

      const pointed = getPointedCellPositions();
      const hintButton = queryHintButton();

      expect(pointedBeforeIdle).toEqual([]);
      expect(pointed).toEqual(["3行1列"]);
      expect(hintButton).toBeNull();
    });

    test("1マス置いても、覆いから抜くマスを替えないこと", () => {
      tapCell(3, 4);

      expect(getHintedCellPositions()).toEqual(["3行1列"]);
      expect(getSpotlitCellPositions()).toEqual(comparedCells);
    });
  });

  describe("同じ並びを示す手順で、片方に上の行と同じ並びになる0を置いた場合", () => {
    beforeEach(() => {
      renderTutorial(
        performAll(sameOrderStepProgress, placeActions([[3, 1, "a"]])),
      );
    });

    test("もう片方に1を置いて上の行と同じ並びにすると、そのことを伝え、2つの行に印を付けること", () => {
      pressKeyOnCell(3, 4, "1");
      advanceTime(violationReactionDelayMs);

      const message = queryShownText("上の行と同じ並びになっています");

      expect(message).not.toBeNull();
      expect(getViolatedLineCount()).toBe(2);
      expect(getSpotlitCellPositions()).toEqual(comparedCells);
    });
  });

  describe("同じ並びを示す手順で、上の行と同じ並びにした場合", () => {
    beforeEach(() => {
      renderTutorial(
        performAll(
          sameOrderStepProgress,
          placeActions([
            [3, 1, "a"],
            [3, 4, "b"],
          ]),
        ),
      );
    });

    test("1マスだけ直しても、もう片方のせいで多すぎると、そのことを伝えて多すぎる行を示すこと", () => {
      tapCell(3, 1);
      advanceTime(violationReactionDelayMs);

      const message = queryShownText("この行は1が多すぎます");

      expect(message).not.toBeNull();
      expect(getCellLabel(3, 1)).toBe("3行1列 1 行の個数超過");
      expect(getViolatedLineCount()).toBe(1);
      expect(getHintedCellPositions()).toEqual(["3行4列"]);
    });
  });

  describe("同じ並びを示す手順で、片方に解の0を置いた場合", () => {
    let animate: ReturnType<typeof installAnimate>;

    beforeEach(() => {
      animate = installAnimate();
      renderTutorial(performAll(sameOrderStepProgress, [tapAction(3, 4)]));
    });

    test("もう片方を1へ向かう途中の0にしても、すぐには多すぎることを示さず、違反の一言も揺れも出さず、そのマスに応えないこと", () => {
      tapCell(3, 1);
      advanceTime(towardStepRevealDelayMs - 1);

      const headline = queryMessage(steps[3]?.message);

      expect(headline).not.toBeNull();
      expect(getCellLabel(3, 1)).toBe("3行1列 0");
      expect(getCuedCellPositions("fitted")).toEqual([]);
      expect(getHintedCellPositions()).toEqual(["3行1列"]);
      expect(animate).not.toHaveBeenCalled();
    });

    test("もう片方を1へ向かう途中の0にして手が止まると、盤面で多すぎる行を示し、一言をその違反に替え、揺れは出さずに印を付け続けること", () => {
      tapCell(3, 1);
      advanceTime(towardStepRevealDelayMs);

      const message = queryShownText("この行は0が多すぎます");
      const detail = queryShownText("もう一度タップすると1に変わります");

      expect(message).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(getCellLabel(3, 1)).toBe("3行1列 0 行の個数超過");
      expect(getHintedCellPositions()).toEqual(["3行1列"]);
      expect(animate).not.toHaveBeenCalled();
    });
  });

  describe("同じ並びを示す手順で、片方に解の0を置いて、もう片方を1へ向かう途中の0にした場合", () => {
    let animate: ReturnType<typeof installAnimate>;

    beforeEach(() => {
      animate = installAnimate();
      renderTutorial(
        performAll(sameOrderStepProgress, [tapAction(3, 4), tapAction(3, 1)]),
      );
    });

    test("1にすると、多すぎることを示さず、そのマスに応え、終えた手順を残して見せてから手を離すこと", () => {
      tapCell(3, 1);
      const fitted = getCuedCellPositions("fitted");
      const headlineRightAfter = queryMessage(steps[3]?.message);
      const spotlitRightAfter = getSpotlitCellPositions();
      const hintButtonWhileLingering = queryHintButton();
      advanceTime(nextStepCueDelayMs - 1);
      const hintButtonBeforeLingerEnds = queryHintButton();
      advanceTime(1);

      const freePlayMessage = queryMessage(freePlay);
      const hintButton = queryHintButton();

      expect(fitted).toEqual(["3行1列"]);
      expect(getCellLabel(3, 1)).toBe("3行1列 1");
      expect(headlineRightAfter).not.toBeNull();
      expect(spotlitRightAfter).toEqual(comparedCells);
      expect(hintButtonWhileLingering).toBeNull();
      expect(hintButtonBeforeLingerEnds).toBeNull();
      expect(freePlayMessage).not.toBeNull();
      expect(hintButton).not.toBeNull();
      expect(getSpotlitCellPositions()).toEqual([]);
      expect(getScrim()).toBeNull();
      expect(queryShownText("この行は0が多すぎます")).toBeNull();
      expect(animate).not.toHaveBeenCalled();
    });
  });

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("残りを埋めることを伝え、印も指も付けず、覆わないこと", () => {
      const freePlayMessage = queryMessage(freePlay);

      expect(freePlayMessage).not.toBeNull();
      expect(getHintedCellPositions()).toEqual([]);
      expect(getPointedCellPositions()).toEqual([]);
      expect(getSpotlitCellPositions()).toEqual([]);
      expect(getScrim()).toBeNull();
    });

    test("手が止まっても、印を付けず、覆わずに、ヒントを出しておくこと", () => {
      advanceTime(longIdleMs);

      const freePlayMessage = queryMessage(freePlay);
      const hintButton = queryHintButton();

      expect(freePlayMessage).not.toBeNull();
      expect(getHintedCellPositions()).toEqual([]);
      expect(getScrim()).toBeNull();
      expect(hintButton).not.toBeNull();
    });

    test("ヒントを押すと、並んだ2つの隣で決まるマスに指の無い印を付け、そのマスと決め手を覆いから抜き、そのルールの一言に替え、ヒントを下げること", () => {
      pressHint();

      const ruleMessage = queryMessage(
        describeTakuzuTutorialRule("run") ?? undefined,
      );
      const freePlayMessage = queryMessage(freePlay);
      const hintButton = queryHintButton();

      expect(hintButton).toBeNull();
      expect(getHintedCellPositions()).toEqual(["1行2列"]);
      expect(getPointedCellPositions()).toEqual([]);
      expect(getScrim()).not.toBeNull();
      expect(getSpotlitCellPositions()).toEqual(["1行2列", "2行2列", "3行2列"]);
      expect(ruleMessage).not.toBeNull();
      expect(freePlayMessage).toBeNull();
    });

    test("ルールに合わない手を置くと、違反がある間はヒントを出さないこと", () => {
      pressKeyOnCell(1, 1, "1");
      const hintButtonBeforeSettled = queryHintButton();
      advanceTime(violationReactionDelayMs);

      const hintButton = queryHintButton();

      expect(hintButtonBeforeSettled).toBeNull();
      expect(hintButton).toBeNull();
    });

    test("どのマスにも置け、正しく置いても応えないこと", () => {
      tapCell(4, 2);

      expect(getCellLabel(4, 2)).toBe("4行2列 0");
      expect(getCuedCellPositions("fitted")).toEqual([]);
    });

    test("ルールに合わない手を置いて違反が続くと、置き直し方を添えた違反の一言を出し、置き直すマスに印を付け、違反のマスを残して盤面を覆うこと", () => {
      pressKeyOnCell(1, 1, "1");
      const spotlitBeforeSettled = getSpotlitCellPositions();
      advanceTime(violationReactionDelayMs);

      const message = queryShownText("この列は1が多すぎます");
      const detail = queryShownText("あと2回タップすると0に変わります");
      const freePlayMessage = queryMessage(freePlay);

      expect(getCellLabel(1, 1)).toBe("1行1列 1 列の個数超過");
      expect(message).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(freePlayMessage).toBeNull();
      expect(spotlitBeforeSettled).toEqual([]);
      expect(getHintedCellPositions()).toEqual(["1行1列"]);
      expect(getScrim()).not.toBeNull();
      expect(getSpotlitCellPositions()).toEqual([
        "1行1列",
        "2行1列",
        "3行1列",
        "4行1列",
      ]);
    });

    describe("ヒントで示した場合", () => {
      beforeEach(() => {
        pressHint();
      });

      test("次の手を入れると、印と覆いを消して残りを埋める一言に戻し、またヒントを出すこと", () => {
        tapCell(4, 2);

        const freePlayMessage = queryMessage(freePlay);
        const hintButton = queryHintButton();

        expect(freePlayMessage).not.toBeNull();
        expect(getHintedCellPositions()).toEqual([]);
        expect(getScrim()).toBeNull();
        expect(hintButton).not.toBeNull();
      });
    });
  });

  describe("最後の1マスを残した場合", () => {
    beforeEach(() => {
      renderTutorial(beforeLastMoveProgress);
    });

    test("最後の1マスを置くと、本番と同じクリア音を、行ごとの光と同じ間合いで鳴らし、完成の演出を終えて完成を伝え、終えたときの操作を出すこと", () => {
      pressKeyOnCell(4, 3, "1");
      advanceTime(0);

      const layers = vi
        .mocked(playLayeredSound)
        .mock.calls.map(([soundLayers]) =>
          soundLayers.map(({ sound, offsetMs }) => [sound.url, offsetMs]),
        );
      const headline = queryMessage(completion.home);
      const finish = within(getScreen()).queryByRole("button", {
        name: "レベル 3を遊ぶ",
      });

      expect(layers).toEqual([
        [
          [expect.stringContaining("cleared-wave-1"), 0],
          [expect.stringContaining("cleared-wave-3"), CLEAR_WAVE_STAGGER_MS],
          [
            expect.stringContaining("cleared-wave-5"),
            2 * CLEAR_WAVE_STAGGER_MS,
          ],
          [
            expect.stringContaining("cleared-wave-7"),
            3 * CLEAR_WAVE_STAGGER_MS,
          ],
          [expect.stringContaining("cleared-chord"), 4 * CLEAR_WAVE_STAGGER_MS],
        ],
      ]);
      expect(headline).not.toBeNull();
      expect(finish).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("完成を伝え、覚えたルールを並べ、進み具合を満たすこと", () => {
      const headline = queryMessage(completion.home);
      const detail = queryShownText(completion.home.detail ?? "");
      const recap = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(recap).toEqual(rules.map(({ label }) => label));
      expect(getProgressValue()).toBe("100");
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、本番を始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 3を遊ぶ" }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const headline = queryMessage(steps[0]?.message);
      const startButton = within(getScreen()).queryByRole("button", {
        name: "はじめる",
      });

      expect(headline).not.toBeNull();
      expect(startButton).toBeNull();
      expect(getCellLabel(1, 1)).toBe("1行1列 空き");
      expect(getHintedCellPositions()).toEqual(["4行1列"]);
      expect(getProgressValue()).toBe("0");
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("プレイ中の盤面と同じルールだと伝え、プレイに戻る操作で閉じること", () => {
      const detail = queryShownText(completion.play.detail ?? "");
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(detail).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("始めの盤面へ替える動きを見せる場合", () => {
    beforeEach(() => {
      installAnimate();
      renderTutorial();
    });

    test("はじめるを押すと、入れた数字を消し終えてから、始めの盤面で最初の手順の印を出すこと", async () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      const labelWhileRewinding = getCellLabel(1, 1);
      const hintedWhileRewinding = getHintedCellPositions();
      const spotlitWhileRewinding = getSpotlitCellPositions();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(introEnoughMs);
      });

      const label = getCellLabel(1, 1);

      expect(labelWhileRewinding).toBe("1行1列 0");
      expect(hintedWhileRewinding).toEqual([]);
      expect(spotlitWhileRewinding).toEqual([]);
      expect(label).toBe("1行1列 空き");
      expect(getHintedCellPositions()).toEqual(["4行1列"]);
    });
  });

  describe("動きを減らす設定で入口を見せる場合", () => {
    beforeEach(() => {
      installAnimate();
      stubReducedMotion();
      renderTutorial(undefined, { fromHome: false });
    });

    test("はじめるを押すと、動きを待たずに始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const headline = queryMessage(steps[0]?.message);

      expect(headline).not.toBeNull();
      expect(getCellLabel(4, 1)).toBe("4行1列 空き");
      expect(getHintedCellPositions()).toEqual(["4行1列"]);
    });
  });
});
