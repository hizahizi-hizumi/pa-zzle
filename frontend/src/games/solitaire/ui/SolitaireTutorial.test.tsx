import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { SolitaireSuit } from "@/games/solitaire/puzzle/card";
import { solitaireSuitSymbols } from "@/games/solitaire/puzzle/card-text";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type { SolitaireMove } from "@/games/solitaire/puzzle/rules";
import {
  findSolitaireTutorialHint,
  getSolitaireTutorialHintMark,
  getSolitaireTutorialStepMark,
  isSolitaireTutorialHintKept,
  type SolitaireTutorialBoardState,
  type SolitaireTutorialRuleId,
  solitaireTutorial,
} from "@/games/solitaire/tutorial/tutorial";
import { SOLITAIRE_CLEAR_HOLD_MS } from "@/games/solitaire/ui/board/board-motion-timing";
import { SolitaireTutorial } from "@/games/solitaire/ui/SolitaireTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
}));

const { intro, steps, freePlay, completion } = solitaireTutorial;

type Progress = TutorialProgress<
  SolitaireTutorialRuleId,
  SolitaireTutorialBoardState
>;

function column(columnIndex: number): SolitairePile {
  return { pile: "column", columnIndex };
}

function tap(progress: Progress, pile: SolitairePile): Progress {
  return performTutorialAction(solitaireTutorial, progress, { pile });
}

function getStepMarkPile(progress: Progress): SolitairePile {
  const mark = getSolitaireTutorialStepMark(
    getTutorialSituation(solitaireTutorial, progress),
    progress.boardState,
  );
  if (mark === null) {
    throw new Error("印がありません");
  }
  return mark.pile;
}

/** 印の山を、置き元、置き先の順（山札を押す手順は山札）に押し、手順を1つ終える。 */
function finishMarkedStep(progress: Progress): Progress {
  const afterSource = tap(progress, getStepMarkPile(progress));
  return afterSource.stepIndex === progress.stepIndex
    ? tap(afterSource, getStepMarkPile(afterSource))
    : afterSource;
}

const firstStepProgress = finishTutorialIntro(startTutorial(solitaireTutorial));

function progressAfterMarkedSteps(count: number): Progress {
  let progress = firstStepProgress;
  for (let index = 0; index < count; index += 1) {
    progress = finishMarkedStep(progress);
  }
  return progress;
}

const markedStepCount = steps.filter((step) => step.move !== null).length;

/** 印を付けない読みの手順の始め。 */
const readingProgress = progressAfterMarkedSteps(markedStepCount);

/** 読みの手順で、列3 の Q♦ を選んだ進行。 */
const readingSelectedProgress = tap(readingProgress, column(2));

/** 読みの手順で Q♦ を組札へ運んで手を離した進行。 */
const freePlayProgress = tap(readingSelectedProgress, {
  pile: "foundation",
  suit: "diamonds",
});

/** 手を離した後、手がかりの印を押し続けて、最後の1回を押す前の進行と、その1回で押す山。 */
function findLastPress(start: Progress): {
  progress: Progress;
  pile: SolitairePile;
} {
  let progress = start;
  let shown: SolitaireMove | null = null;
  for (let press = 0; press < 200; press += 1) {
    shown ??= findSolitaireTutorialHint(progress.boardState)!;
    const pile = getSolitaireTutorialHintMark(progress.boardState, shown).pile;
    const next = tap(progress, pile);
    if (next.phase === "solved") {
      return { progress, pile };
    }
    if (
      !isSolitaireTutorialHintKept(shown, progress.boardState, next.boardState)
    ) {
      shown = null;
    }
    progress = next;
  }
  throw new Error("解き終えません");
}

const lastPress = findLastPress(freePlayProgress);

/** 手を離した後、手がかりの手の置き元を選んだ進行と、その手の置き先。 */
function selectHintSource(start: Progress): {
  progress: Progress;
  destination: SolitairePile;
} {
  const hint = findSolitaireTutorialHint(start.boardState);
  if (hint?.kind !== "transfer") {
    throw new Error("置き元を選ぶ手がかりがありません");
  }
  const progress = tap(start, hint.source);
  const shown = findSolitaireTutorialHint(progress.boardState)!;
  return {
    progress,
    destination: getSolitaireTutorialHintMark(progress.boardState, shown).pile,
  };
}

const hintSourceSelected = selectHintSource(freePlayProgress);

const completedProgress = completeTutorial(
  tap(lastPress.progress, lastPress.pile),
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

/** 一言は改行（`\n`）で折り返して見せるので、画面の文字としては空白に読む。 */
function toShownText(text: string): string {
  return text.replaceAll("\n", " ");
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "ソリティア" });
}

function readText(element: Element): string {
  return (element.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** 文を画面に出している要素。札のマークは描いた形と読み上げの字に分けて描くので、要素の中の文字を合わせて読む。 */
function queryShownText(text: string): Element | null {
  const shown = toShownText(text);
  return (
    within(getScreen()).queryAllByText(
      (_, element) =>
        element !== null &&
        readText(element) === shown &&
        ![...element.children].some((child) => readText(child) === shown),
    )[0] ?? null
  );
}

function getPile(name: RegExp): HTMLElement {
  return within(getScreen()).getByRole("button", { name });
}

function getColumn(columnNumber: number): HTMLElement {
  return getPile(new RegExp(`^列${columnNumber}、`));
}

function pressStart(): void {
  fireEvent.click(
    within(getScreen()).getByRole("button", { name: "はじめる" }),
  );
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function pressHint(): void {
  fireEvent.click(within(getScreen()).getByRole("button", { name: "ヒント" }));
}

/** 印を付けた山。列は `列<番号>`、上の段は山の種類で言う。 */
function readMark(): string | null {
  const mark = getScreen().querySelector("[data-tutorial-mark]");
  if (mark === null) {
    return null;
  }
  const column = mark.getAttribute("data-tutorial-mark-column");
  return column === null
    ? mark.getAttribute("data-tutorial-mark")
    : `列${column}`;
}

function getPileNamePattern(pile: SolitairePile): RegExp {
  switch (pile.pile) {
    case "column":
      return new RegExp(`^列${pile.columnIndex + 1}、`);
    case "foundation":
      return new RegExp(`^${solitaireSuitSymbols[pile.suit]}の組札、`);
    case "stock":
      return /^山札、/;
    case "waste":
      return /^捨て札、/;
  }
}

function tapMark(): void {
  const mark = readMark();
  if (mark === null) {
    throw new Error("印がありません");
  }
  if (mark.startsWith("列")) {
    fireEvent.click(getColumn(Number(mark.slice(1))));
    return;
  }
  if (mark === "foundation") {
    const suit = getScreen()
      .querySelector("[data-tutorial-mark]")!
      .getAttribute("data-tutorial-mark-suit") as SolitaireSuit;
    fireEvent.click(getPile(getPileNamePattern({ pile: "foundation", suit })));
    return;
  }
  fireEvent.click(
    getPile(getPileNamePattern({ pile: mark as "stock" | "waste" })),
  );
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

describe("SolitaireTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ) {
    return render(
      <SolitaireTutorial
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
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかとゴールの一言を、4つの組札にKまで積み上げた盤面と一緒に見せること", () => {
      const purpose = queryShownText(intro.purpose);
      const caption = queryShownText(intro.goalCaption);
      const spades = getPile(/^♠の組札、/).getAttribute("aria-label");

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(spades).toBe("♠の組札、♠K");
    });

    test("はじめるを押すと、始めの盤面に替え、最初の手順の一言と、運ぶ札の印を出すこと", () => {
      pressStart();

      const headline = queryShownText(steps[0]!.message.headline);
      const firstColumn = getColumn(1).getAttribute("aria-label");

      expect(headline).not.toBeNull();
      expect(firstColumn).toBe("列1、♥K ♥Q ♠Q");
      expect(readMark()).toBe("列1");
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("印の無い列を押すと、選ばずに、今の手順で何をするかを言い、印の線を濃くし直すこと", () => {
      fireEvent.click(getColumn(2));

      const offStep = queryShownText(steps[0]!.offStepMessage.headline);
      const recall = getScreen().querySelector('[data-tutorial-cue="recall"]');

      expect(getColumn(2).getAttribute("aria-pressed")).toBe("false");
      expect(offStep).not.toBeNull();
      expect(recall).not.toBeNull();
    });

    test("印の札を選ぶと、組札に印を移し、置き先を押す一言に替えること", () => {
      fireEvent.click(getColumn(1));

      const headline = queryShownText(steps[0]!.destinationMessage!.headline);

      expect(readMark()).toBe("foundation");
      expect(headline).not.toBeNull();
    });
  });

  describe("操作を教える手順で、印の札を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(tap(firstStepProgress, column(0)));
    });

    test("一言の中の札のマークを本番の札と同じ形で描き、読み上げには字のマークを残すこと", () => {
      const message = queryShownText(steps[0]!.destinationMessage!.headline)!;
      const visible = message.cloneNode(true) as Element;
      for (const hidden of visible.querySelectorAll(".sr-only")) {
        hidden.remove();
      }

      expect(message.querySelector('[data-suit-mark="spades"]')).not.toBeNull();
      expect(visible.textContent).not.toContain("♠");
      expect(message.textContent).toContain("Q♠");
    });

    test("印の無い列を押すと、選んだまま、組札を押す一言で返すこと", () => {
      fireEvent.click(getColumn(2));

      const offStep = queryShownText(
        steps[0]!.destinationOffStepMessage!.headline,
      );

      expect(getColumn(1).getAttribute("aria-pressed")).toBe("true");
      expect(offStep).not.toBeNull();
    });

    test("印の組札へ運ぶと、次の手順の一言と印を出して、進み具合を進めること", () => {
      fireEvent.click(getPile(/^♠の組札、/));

      const spades = getPile(/^♠の組札、/).getAttribute("aria-label");
      const headline = queryShownText(steps[1]!.message.headline);

      expect(spades).toBe("♠の組札、♠Q");
      expect(headline).not.toBeNull();
      expect(readMark()).toBe("列1");
      expect(getProgressValue()).not.toBe("0");
    });
  });

  describe("列に重ねるルールを伝えた後に、並びを動かす手順で列2 の並びを選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(tap(progressAfterMarkedSteps(2), column(1)));
    });

    test("重ねられない列を押すと、選んだまま、並びの始まりの Q♣ を Q♥ に重ねようとして数に当たったことを言うこと", () => {
      fireEvent.click(getColumn(3));

      const violation = queryShownText(
        "Q♣はQ♥の上に置けません\n数が1つ小さい札だけ置けます",
      );

      expect(getColumn(2).getAttribute("aria-pressed")).toBe("true");
      expect(violation).not.toBeNull();
    });
  });

  describe("印を付けない読みの手順の場合", () => {
    beforeEach(() => {
      renderTutorial(readingProgress);
    });

    test("印を付けずに、動かせる札を探す一言にし、ヒントを出さないこと", () => {
      const headline = queryShownText(steps.at(-1)!.message.headline);
      const hint = queryHintButton();

      expect(readMark()).toBeNull();
      expect(headline).not.toBeNull();
      expect(hint).toBeNull();
    });

    test("動かせる札があるうちに山札を押すと、めくらずに、山札をめくる前に動かせる札を探すよう勧めること", () => {
      const stockBefore = getPile(/^山札、/).getAttribute("aria-label");
      fireEvent.click(getPile(/^山札、/));

      const message = queryShownText(
        "山札をめくる前に\n動かせる札を探してみましょう",
      );

      expect(getPile(/^山札、/).getAttribute("aria-label")).toBe(stockBefore);
      expect(message).not.toBeNull();
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("残りを運ぶ一言と、並びを選んで組札をタップすると手前の札だけを運べることを言い、印を出さずにヒントを出しておくこと", () => {
      const headline = queryShownText(freePlay.headline);
      const detail = queryShownText(freePlay.detail!);
      const hint = queryHintButton();

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(readMark()).toBeNull();
      expect(hint).not.toBeNull();
    });

    test("何も選ばずに空いた列を押すと、選択できる札が無いことと、動かす札を選択することを言うこと", () => {
      fireEvent.click(getColumn(6));

      const headline = queryShownText("空いた列には選択できる札がありません");
      const detail = queryShownText("動かす札をタップして選択します");

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
    });

    test("ヒントを押すと、次に動かす札に印を付けること", () => {
      pressHint();

      const mark = readMark();

      expect(mark).not.toBeNull();
    });

    describe("ヒントを押した場合", () => {
      let sourceMark: string | null;

      beforeEach(() => {
        pressHint();
        sourceMark = readMark();
      });

      test("印の札を選ぶと、置き先に印を移し、ヒントを出さないこと", () => {
        tapMark();

        const hint = queryHintButton();

        expect(readMark()).not.toBeNull();
        expect(readMark()).not.toBe(sourceMark);
        expect(hint).toBeNull();
      });

      test("印の無い札を選ぶと、印を消してヒントを出し直すこと", () => {
        const other = [1, 2, 3, 4].find(
          (columnNumber) =>
            `列${columnNumber}` !== sourceMark &&
            !getColumn(columnNumber)
              .getAttribute("aria-label")!
              .endsWith("、空"),
        )!;
        fireEvent.click(getColumn(other));

        const hint = queryHintButton();

        expect(getColumn(other).getAttribute("aria-pressed")).toBe("true");
        expect(readMark()).toBeNull();
        expect(hint).not.toBeNull();
      });
    });
  });

  describe("手を離した後に、手がかりの手の置き元を選び、ヒントを押した場合", () => {
    beforeEach(() => {
      renderTutorial(hintSourceSelected.progress);
      pressHint();
    });

    test("印の置き先へ置くと、印を消してヒントを出し直すこと", () => {
      const markBeforePlacing = readMark();
      fireEvent.click(
        getPile(getPileNamePattern(hintSourceSelected.destination)),
      );

      const hint = queryHintButton();

      expect(markBeforePlacing).not.toBeNull();
      expect(readMark()).toBeNull();
      expect(hint).not.toBeNull();
    });
  });

  describe("手を離した後に、列1 の並びを選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(tap(freePlayProgress, column(0)));
    });

    test("空の捨て札を押すと、選んだまま、捨て札に置けないことと直し方を言うこと", () => {
      fireEvent.click(getPile(/^捨て札、/));

      const headline = queryShownText(
        "K♥からJ♥までの並びは捨て札に置けません\n捨て札には山札の札だけ重なります",
      );
      const detail = queryShownText("Q♣とJ♥だけをK♦の上に置きます");

      expect(getColumn(1).getAttribute("aria-pressed")).toBe("true");
      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
    });
  });

  describe("最後の1手を残した場合", () => {
    beforeEach(() => {
      renderTutorial(lastPress.progress);
    });

    test("最後の1手を打つと、完成の演出を終えてから、完成を伝えること", () => {
      fireEvent.click(getPile(getPileNamePattern(lastPress.pile)));
      act(() => {
        vi.advanceTimersByTime(SOLITAIRE_CLEAR_HOLD_MS);
      });

      const headline = queryShownText(completion.home.headline);
      const playButton = within(getScreen()).queryByRole("button", {
        name: "レベル 2を遊ぶ",
      });

      expect(headline).not.toBeNull();
      expect(playButton).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("完成と、全てのレベルが同じルールで、残りのルールは遊び方で見られると伝え、覚えたルールを並べること", () => {
      const headline = queryShownText(completion.home.headline);
      const detail = queryShownText(completion.home.detail!);
      const recap = within(getScreen())
        .getByRole("list", { name: "覚えたルール" })
        .querySelectorAll("li").length;

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(recap).toBe(solitaireTutorial.rules.length);
    });

    test("遊ぶボタンを押すと、ゲームのホームで開いているレベルを始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", {
          name: "レベル 2を遊ぶ",
        }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const headline = queryShownText(steps[0]!.message.headline);

      expect(headline).not.toBeNull();
      expect(getColumn(1).getAttribute("aria-label")).toBe("列1、♥K ♥Q ♠Q");
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("プレイ中の盤面と同じルールで、残りのルールは遊び方で見られると伝えること", () => {
      const detail = queryShownText(completion.play.detail!);

      expect(detail).not.toBeNull();
    });

    test("プレイに戻るを押すと、チュートリアルを閉じること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("札を動かして見せる環境の場合", () => {
    // 動きは、押すたびに `finishCardMotions` で終えるまで終わらない。
    let unfinished: (() => void)[];

    async function finishCardMotions(): Promise<void> {
      await act(async () => {
        for (const finish of unfinished.splice(0)) {
          finish();
        }
        for (let turn = 0; turn < 5; turn += 1) {
          await Promise.resolve();
        }
      });
    }

    function getHeadline(): string {
      return getScreen().querySelector("[aria-live]")?.textContent ?? "";
    }

    beforeEach(() => {
      unfinished = [];
      window.ResizeObserver = vi.fn(function ResizeObserver(
        callback: ResizeObserverCallback,
      ) {
        return {
          observe() {
            callback(
              [
                {
                  contentRect: { width: 390, height: 560 },
                } as ResizeObserverEntry,
              ],
              this as unknown as ResizeObserver,
            );
          },
          unobserve() {},
          disconnect() {},
        };
      }) as unknown as typeof ResizeObserver;
      Object.defineProperty(HTMLElement.prototype, "animate", {
        configurable: true,
        value() {
          let finish: () => void = function finishNothing() {};
          const finished = new Promise<void>((resolve) => {
            finish = resolve;
          });
          unfinished.push(finish);
          return { finished, finish, cancel() {} } as unknown as Animation;
        },
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
      Reflect.deleteProperty(window, "ResizeObserver");
    });

    describe("山札を戻す手順の場合", () => {
      const returnStockProgress = progressAfterMarkedSteps(6);
      let progressBefore: string | null;

      beforeEach(() => {
        renderTutorial(returnStockProgress);
        progressBefore = getProgressValue();
      });

      test("山札を押すと、札が動いている間は、山札を戻す手順の一言と進み具合を留めること", () => {
        fireEvent.click(getPile(/^山札、/));

        const headline = getHeadline();

        expect(headline).toContain(steps[6]!.message.headline);
        expect(getProgressValue()).toBe(progressBefore);
      });

      test("山札を押すと、札が動き終えたら、次の手順の一言にすること", async () => {
        fireEvent.click(getPile(/^山札、/));
        await finishCardMotions();

        const headline = getHeadline();

        expect(headline).toContain(steps[7]!.message.headline);
      });
    });

    describe("読みの手順で、列3 の Q♦ を選んだ場合", () => {
      beforeEach(() => {
        renderTutorial(readingSelectedProgress);
      });

      test("組札へ運ぶと、札が動いている間は、読みの手順の一言を留め、ヒントを出さないこと", () => {
        fireEvent.click(getPile(/^♦の組札、/));

        const hint = queryHintButton();

        expect(getHeadline()).toContain(steps.at(-1)!.message.headline);
        expect(hint).toBeNull();
      });

      test("組札へ運ぶと、札が動き終えたら、残りを運ぶ一言にし、ヒントを出すこと", async () => {
        fireEvent.click(getPile(/^♦の組札、/));
        await finishCardMotions();

        const hint = queryHintButton();

        expect(getHeadline()).toContain(freePlay.headline);
        expect(hint).not.toBeNull();
      });
    });

    describe("列に重ねる手順で、印の札を選び、重ねられない列に当てて戻した場合", () => {
      const stackStepProgress = progressAfterMarkedSteps(1);
      const sourceSelectedProgress = tap(
        stackStepProgress,
        getStepMarkPile(stackStepProgress),
      );

      beforeEach(async () => {
        renderTutorial(sourceSelectedProgress);
        // Q♥ を選んだまま、列2 の J♥ に当てて戻す。
        fireEvent.click(getColumn(2));
        await finishCardMotions();
      });

      test("印の列を押すと、札が動いている間は、列に重ねる手順の一言を留めること", () => {
        tapMark();

        const headline = getHeadline();

        expect(headline).toContain(steps[1]!.message.headline);
      });
    });
  });
});
