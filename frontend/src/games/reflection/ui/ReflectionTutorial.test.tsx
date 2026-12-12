import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { REFLECTION_DISPLAY_NAME } from "@/games/reflection/display-name";
import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import {
  _private,
  type ReflectionTutorialAction,
  type ReflectionTutorialBoardState,
  type ReflectionTutorialRuleId,
  reflectionTutorial,
} from "@/games/reflection/tutorial/tutorial";
import { ReflectionTutorial } from "@/games/reflection/ui/ReflectionTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playLayeredSound, playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
  playLayeredSound: vi.fn(),
}));

type Progress = TutorialProgress<
  ReflectionTutorialRuleId,
  ReflectionTutorialBoardState
>;

const { steps, freePlacements, cellAt, problem } = _private;

function performAll(
  progress: Progress,
  actions: readonly ReflectionTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(reflectionTutorial, current, action),
    progress,
  );
}

/** ストックで種類を選んでからマスに置く。同じ種類を選んだままなら、選び直さない。 */
function place(
  progress: Progress,
  { piece, cellIndex }: { piece: ReflectionPiece; cellIndex: number },
): Progress {
  const { selection } = progress.boardState.session;
  const selected = selection?.type === "stock" && selection.piece === piece;
  return performAll(progress, [
    ...(selected ? [] : [{ type: "stock", piece } as const]),
    { type: "cell", cellIndex },
  ]);
}

const playingProgress = finishTutorialIntro(startTutorial(reflectionTutorial));
const operationSelectedProgress = performAll(playingProgress, [
  { type: "stock", piece: "black-hole" },
]);
/** 操作を教える手順を終え、数字のルールで置くマスを選ばせる手順。 */
const countingProgress = steps.slice(0, 1).reduce(place, playingProgress);
const countingWrongCellIndex = cellAt(3, 1);
const countingWrongSelectedProgress = performAll(countingProgress, [
  { type: "cell", cellIndex: countingWrongCellIndex },
  { type: "cell", cellIndex: countingWrongCellIndex },
]);
const releasedProgress = steps.reduce(place, playingProgress);
const freeSelectedProgress = performAll(releasedProgress, [
  { type: "stock", piece: "backslash" },
]);
const lastFreePlacement = freePlacements.at(-1)!;
/** 手を離した後の残りを最後の1つの手前まで置き、最後に置くピースを選んだところ。 */
const beforeSolvedProgress = performAll(
  freePlacements.slice(0, -1).reduce(place, releasedProgress),
  [{ type: "stock", piece: lastFreePlacement.piece }],
);
const completedProgress = completeTutorial(
  place(beforeSolvedProgress, lastFreePlacement),
);

/** 置いた結果を見せ終えて、次の手順の一言と印に替わるまでの間。 */
const nextStepDelayMs = 1400;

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

function stubReducedMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true }) as MediaQueryList),
  );
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: REFLECTION_DISPLAY_NAME });
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "リフレクション盤面" });
}

function getClue(name: string): HTMLElement {
  return screen.getByRole("button", { name: new RegExp(`^${name} `) });
}

function getStock(name: string): HTMLElement {
  return within(screen.getByRole("group", { name: /^ストック/ })).getByRole(
    "button",
    { name: new RegExp(`^${name} 残り`) },
  );
}

function getCell(row: number, column: number): HTMLElement {
  return within(getBoard()).getByRole("button", {
    name: new RegExp(`^${row}行${column}列 `),
  });
}

function getCellAtIndex(cellIndex: number): HTMLElement {
  return getCell(
    Math.floor(cellIndex / problem.size) + 1,
    (cellIndex % problem.size) + 1,
  );
}

/** 印（`mark`）・指（`pointer`）・印の押し直し（`recall`）・応え（`acknowledgement`）のうち、重ねているもの。 */
function getCueKinds(element: HTMLElement): string[] {
  return Array.from(
    element.querySelectorAll<HTMLElement>("[data-tutorial-cue]"),
    (cue) => cue.dataset.tutorialCue ?? "",
  );
}

/** 盤面の覆いから抜いて、元の明るさで見せているか。 */
function isSpotlit(element: HTMLElement): boolean {
  return element.querySelector("[data-tutorial-spotlight]") !== null;
}

/** 盤面の中だけを薄く覆う覆い。 */
function getFocusScrim(): Element | null {
  return document.querySelector("[data-tutorial-focus-scrim]");
}

function listPlacedCellLabels(): string[] {
  return within(getBoard())
    .getAllByRole("button")
    .flatMap((cell) => {
      const label = cell.getAttribute("aria-label") ?? "";
      return label.endsWith("空き") ? [] : [label];
    });
}

function queryStartButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "はじめる" });
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

/** 完成のときに並べる、覚えたルール。 */
function listRecap(): (string | null)[] {
  return within(within(getScreen()).getByRole("list", { name: "覚えたルール" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);
}

/** 一言。盤面の下の、一言を読み上げる欄にある。 */
function getMessage(): string {
  const live = document.querySelector("[aria-live='polite']");
  return live?.textContent ?? "";
}

describe("ReflectionTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    return render(
      <ReflectionTutorial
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

  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("入口で、何をするパズルかと全光路を伸ばしたゴールの盤面を見せ、進み具合を空にしておくこと", () => {
      const purpose = screen.queryByText(reflectionTutorial.intro.purpose);
      const caption = screen.queryByText(reflectionTutorial.intro.goalCaption);
      const placed = listPlacedCellLabels();
      const lightPaths = screen
        .getByRole("main")
        .querySelectorAll("[data-clear-light-step]");

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(placed).toHaveLength(8);
      expect(lightPaths.length).toBeGreaterThan(0);
      expect(getProgressValue()).toBe("0");
    });

    test("はじめるを押すと、ピースを1つも置いていない始めの盤面に替え、最初の手順の一言と印を出すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const placed = listPlacedCellLabels();
      const blackHole = getStock("ブラックホール").getAttribute("aria-label");
      const message = getMessage();
      const cues = getCueKinds(getStock("ブラックホール"));

      expect(placed).toEqual([]);
      expect(blackHole).toBe("ブラックホール 残り3");
      expect(queryStartButton()).toBeNull();
      expect(message).toContain("置くピースをタップして選択します");
      expect(cues).toEqual(["mark", "pointer"]);
    });
  });

  describe("入口の動きを見せる場合", () => {
    beforeEach(() => {
      // 場面の動きを終えないままにして、動きの途中を描く。光路は SVG に描くので、SVG の要素も動かせる環境にする。
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: vi.fn(
          () =>
            ({
              cancel: vi.fn(),
              finished: new Promise<void>(() => {}),
            }) as unknown as Animation,
        ),
      });
      renderTutorial();
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, "animate");
    });

    test("ゴールの全光路を伸ばす間に盤面を押しても、手順へ飛ばずにはじめるを待つこと", () => {
      fireEvent.pointerDown(getBoard());

      const caption = screen.queryByText(reflectionTutorial.intro.goalCaption);
      const placed = listPlacedCellLabels();

      expect(caption).not.toBeNull();
      expect(queryStartButton()).not.toBeNull();
      expect(placed).toHaveLength(8);
    });

    test("はじめるを押すと、ゴールのピースを消し終えるまでは最初の手順の印を出さないこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const cues = getCueKinds(getStock("ブラックホール"));

      expect(cues).toEqual([]);
    });
  });

  describe("動きを減らす設定で開いた場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      renderTutorial();
    });

    test("はじめるを押すと、すぐ始めの盤面で最初の手順の一言と印を出すこと", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const message = getMessage();
      const placed = listPlacedCellLabels();
      const cues = getCueKinds(getStock("ブラックホール"));

      expect(message).toContain("置くピースをタップして選択します");
      expect(placed).toEqual([]);
      expect(cues).toEqual(["mark", "pointer"]);
    });
  });

  describe("操作を教える手順の場合", () => {
    let view: ReturnType<typeof renderTutorial>;

    beforeEach(() => {
      view = renderTutorial(playingProgress);
    });

    test("置くピースを指で指し、置くマスを輪郭で示して、盤面を覆わずヒントも出さないこと", () => {
      const message = getMessage();
      const stockCues = getCueKinds(getStock("ブラックホール"));
      const cellCues = getCueKinds(getCell(4, 5));

      expect(message).toContain("置くピースをタップして選択します");
      expect(stockCues).toEqual(["mark", "pointer"]);
      expect(cellCues).toEqual(["mark"]);
      expect(getFocusScrim()).toBeNull();
      expect(queryHintButton()).toBeNull();
    });

    test("印の無い所を押すと、押した所に何も出さず印の線を濃くし直して、置かないこと", () => {
      fireEvent.click(getStock("反射鏡"));

      const markCues = getCueKinds(getStock("ブラックホール"));
      const cues = getCueKinds(getStock("反射鏡"));
      const pressed = getStock("反射鏡").getAttribute("aria-pressed");

      expect(markCues).toEqual(["mark", "recall", "pointer"]);
      expect(cues).toEqual([]);
      expect(pressed).toBe("false");
    });

    test("印のピースを選ぶと、本番と同じく鳴らさずに、置く操作の一言に替えること", () => {
      fireEvent.click(getStock("ブラックホール"));

      const message = getMessage();

      expect(message).toContain("印のマスをタップして置きます");
      expect(playSound).not.toHaveBeenCalled();
    });

    test("閉じるを押すと、閉じる操作を知らせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "閉じる" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });

    describe("閉じた場合", () => {
      beforeEach(() => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "閉じる" }),
        );
        view.rerender(
          <ReflectionTutorial
            open={false}
            playStart={playStart}
            initialProgress={playingProgress}
            onClose={onClose}
          />,
        );
      });

      test("開き直すと、入口から始めること", () => {
        view.rerender(
          <ReflectionTutorial
            open={true}
            playStart={playStart}
            initialProgress={playingProgress}
            onClose={onClose}
          />,
        );

        const caption = screen.queryByText(
          reflectionTutorial.intro.goalCaption,
        );

        expect(caption).not.toBeNull();
      });
    });
  });

  describe("操作を教える手順で印のピースを選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(operationSelectedProgress);
    });

    test("印のマスに置くと、本番と同じ置いた音を鳴らし、そのマスに応えて置いた結果の光と緑の地を見せ、進み具合を進めること", () => {
      fireEvent.click(getCell(4, 5));

      const cues = getCueKinds(getCell(4, 5));
      const clue = getClue("下5列");

      expect(playSound).toHaveBeenCalledOnce();
      expect(cues).toEqual(["acknowledgement"]);
      expect(clue.getAttribute("data-matched")).toBe("true");
      expect(clue.getAttribute("aria-pressed")).toBe("true");
      expect(getProgressValue()).toBe("13");
    });
  });

  describe("数字のルールで置くマスを選ばせる手順の場合", () => {
    beforeEach(() => {
      renderTutorial(countingProgress);
    });

    test("数字のルールの一言と決め手の光を見せ、決め手と光の通るマスだけを覆いから抜くこと", () => {
      const message = getMessage();
      const reasonClue = getClue("下1列");
      const litRowSpotlit = [1, 2, 3, 4, 5].map((row) =>
        isSpotlit(getCell(row, 1)),
      );
      const otherCellSpotlit = isSpotlit(getCell(3, 3));

      expect(message).toContain("光が通るマスの数が");
      expect(reasonClue.getAttribute("aria-pressed")).toBe("true");
      expect(isSpotlit(reasonClue)).toBe(true);
      expect(litRowSpotlit).toEqual([true, true, true, true, true]);
      expect(otherCellSpotlit).toBe(false);
      expect(getFocusScrim()).not.toBeNull();
    });

    test("違うマスに置くと、光が今どう進むかと直し方を言い、置いたピースを直す所として示すこと", () => {
      fireEvent.click(getCell(3, 1));

      const message = getMessage();
      const cues = getCueKinds(getCell(3, 1));

      expect(message).toContain("光が3マス目で止まります");
      expect(message).toContain("別のマスをタップします");
      expect(cues).toEqual(["mark"]);
    });
  });

  describe("違うマスに置いたピースを選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(countingWrongSelectedProgress);
    });

    test("正しいマスへ動かすと、置いた結果を見せる間は終えた手順の一言を残し、その後に次の手順へ進むこと", () => {
      fireEvent.click(getCell(2, 1));
      const heldMessage = getMessage();
      advanceTime(nextStepDelayMs);

      const message = getMessage();

      expect(heldMessage).toContain("光が通るマスの数が");
      expect(message).toContain("斜め鏡は光を直角に曲げます");
    });
  });

  describe("手を引く手順をすべて終えた場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("残りを置かせる一言を出し、盤面を覆わず、求められるまで印を付けずにヒントを出すこと", () => {
      const message = getMessage();
      const cues = getCueKinds(getStock("ブラックホール"));

      expect(message).toContain(reflectionTutorial.freePlay.headline);
      expect(getFocusScrim()).toBeNull();
      expect(cues).toEqual([]);
      expect(queryHintButton()).not.toBeNull();
    });

    test("ヒントを押すと、残りのピースに印を付け、決め手の数字と光の通るマスを覆いから抜くこと", () => {
      fireEvent.click(queryHintButton() as HTMLElement);

      const stockCues = getCueKinds(getStock("ブラックホール"));
      const reasonClue = getClue("左4行");
      const message = getMessage();

      expect(stockCues).toEqual(["mark"]);
      expect(isSpotlit(reasonClue)).toBe(true);
      expect(reasonClue.getAttribute("aria-pressed")).toBe("true");
      expect(message).toContain("光を止めます");
      expect(queryHintButton()).toBeNull();
    });

    test("本番と同じく数字キーでストックの種類を選ぶこと", () => {
      fireEvent.keyDown(window, { key: "2" });

      const selected = getStock("右下がりの鏡").getAttribute("aria-pressed");

      expect(selected).toBe("true");
    });

    describe("ヒントを押した後の場合", () => {
      beforeEach(() => {
        fireEvent.click(queryHintButton() as HTMLElement);
      });

      test("次の手で手がかりを消し、1回で答えのマスまでは見せないこと", () => {
        fireEvent.click(getStock("ブラックホール"));

        const cellCues = getCueKinds(getCell(4, 2));

        expect(cellCues).toEqual([]);
        expect(getFocusScrim()).toBeNull();
        expect(queryHintButton()).not.toBeNull();
      });
    });
  });

  describe("手を離した後にストックの種類を選んだ場合", () => {
    beforeEach(() => {
      renderTutorial(freeSelectedProgress);
    });

    test("本番と同じくEscで選んだものを解除し、チュートリアルは閉じないこと", () => {
      fireEvent.keyDown(window, { key: "Escape" });

      const pressed = getStock("右下がりの鏡").getAttribute("aria-pressed");

      expect(pressed).toBe("false");
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("残りが1手の場合", () => {
    beforeEach(() => {
      renderTutorial(beforeSolvedProgress);
    });

    test("最後のピースを置くと、本番と同じ完成の音を鳴らし、完成演出の後に完成の一言と覚えたルールを並べ、進み具合を満たすこと", () => {
      fireEvent.click(getCellAtIndex(lastFreePlacement.cellIndex));

      const message = getMessage();
      const recap = listRecap();
      const progress = getProgressValue();

      expect(playLayeredSound).toHaveBeenCalledOnce();
      expect(message).toContain("完成です");
      expect(recap).toEqual(reflectionTutorial.rules.map(({ label }) => label));
      expect(progress).toBe("100");
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、そのレベルのプレイを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 1を遊ぶ" }));

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const message = getMessage();
      const placed = listPlacedCellLabels();
      const cues = getCueKinds(getStock("ブラックホール"));

      expect(queryStartButton()).toBeNull();
      expect(message).toContain("置くピースをタップして選択します");
      expect(placed).toEqual([]);
      expect(cues).toEqual(["mark", "pointer"]);
      expect(getProgressValue()).toBe("0");
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      render(
        <ReflectionTutorial
          open={true}
          initialProgress={completedProgress}
          onClose={onClose}
        />,
      );
    });

    test("プレイ中の盤面と同じルールだと伝えること", () => {
      const detail = screen.queryByText(
        reflectionTutorial.completion.play.detail ?? "",
      );

      expect(detail).not.toBeNull();
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
