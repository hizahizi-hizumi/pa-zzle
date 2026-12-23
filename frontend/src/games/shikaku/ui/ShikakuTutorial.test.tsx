import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";
import {
  type ShikakuTutorialBoardState,
  type ShikakuTutorialRuleId,
  shikakuTutorial,
  shikakuTutorialBoard,
  shikakuTutorialRecap,
} from "@/games/shikaku/tutorial/tutorial";
import { ShikakuTutorial } from "@/games/shikaku/ui/ShikakuTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  ShikakuTutorialRuleId,
  ShikakuTutorialBoardState
>;

type Cell = readonly [row: number, column: number];

const { steps, freePlay, intro } = shikakuTutorial;

const nextStepDelayMs = 900;
const violationReactionDelayMs = 500;
const idleHintDelayMs = 10_000;
const offStepReplyMs = 6000;
const placementCompareIntervalMs = 1000;

const misplacedRectangle = { top: 4, left: 1, height: 1, width: 3 };

function drawAll(
  progress: Progress,
  rectangles: readonly ShikakuRectangle[],
): Progress {
  return rectangles.reduce(
    (current, rectangle) =>
      performTutorialAction(shikakuTutorial, current, {
        type: "draw",
        rectangle,
      }),
    progress,
  );
}

function beginStep(stepNumber: number): Progress {
  return drawAll(
    finishTutorialIntro(startTutorial(shikakuTutorial)),
    steps.slice(0, stepNumber - 1).map(({ target }) => target),
  );
}

const freePlayProgress = beginStep(steps.length + 1);
const completedProgress = completeTutorial(
  drawAll(freePlayProgress, shikakuTutorial.goal().rectangles),
);

const playStart: TutorialPlayStart = { difficulty: "1", onStart: vi.fn() };

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderTutorial(progress?: Progress, start?: TutorialPlayStart) {
  const onClose = vi.fn();
  render(
    <ShikakuTutorial
      open
      playStart={start}
      initialProgress={progress}
      onClose={onClose}
    />,
  );
  return onClose;
}

function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getCell([row, column]: Cell): HTMLElement {
  return screen.getByRole("button", {
    name: new RegExp(`^${row}行${column}列`),
  });
}

function press(cell: Cell): void {
  fireEvent.click(getCell(cell), { detail: 0 });
}

function draw(start: Cell, end: Cell): void {
  press(start);
  press(end);
}

function requestHint(): void {
  fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
}

function listCuedCells(cue: "mark" | "pointer" | "recall"): string[] {
  return [
    ...document.querySelectorAll(`button [data-tutorial-cue="${cue}"]`),
  ].map(
    (element) =>
      element
        .closest("button")
        ?.getAttribute("aria-label")
        ?.match(/^\d+行\d+列/)?.[0] ?? "",
  );
}

function getFrameStyle(): string | null {
  return document.querySelector("[data-draft]")?.getAttribute("style") ?? null;
}

/** 一言は文節ごとに分けて描かれるので、画面の文字の並びで比べる。 */
function isMessageShown({ headline }: TutorialMessage): boolean {
  const text = screen.getByRole("dialog").textContent ?? "";
  return text.includes(headline);
}

describe("ShikakuTutorial", () => {
  describe("開いた場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("何をするパズルかと、切り分け終えた盤面を見せること", () => {
      const tutorial = within(
        screen.getByRole("dialog", { name: "四角に切れ" }),
      );
      const cells = tutorial.getAllByRole("button", { name: /の四角$/ });

      expect(isMessageShown({ headline: intro.purpose, detail: null })).toBe(
        true,
      );
      expect(cells).toHaveLength(shikakuTutorialBoard.clues.length);
    });
  });

  describe("最初の手順の場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(1));
    });

    test("なぞり始めるマスに指を、始めと終わりのマスに印を付けること", () => {
      const pointed = listCuedCells("pointer");
      const marked = listCuedCells("mark");

      expect(pointed).toEqual(["1行1列"]);
      expect(marked).toEqual(["1行1列", "2行3列"]);
    });

    test("引いている間は、終わりのマスの印だけを残すこと", () => {
      press([1, 1]);

      expect(listCuedCells("mark")).toEqual(["2行3列"]);
    });

    test("印と違うマスまで引くと、印を濃くし直して引き方を言うこと", () => {
      draw([1, 1], [2, 2]);

      expect(listCuedCells("recall")).toEqual(["1行1列", "2行3列"]);
      expect(
        isMessageShown({
          headline: "もう1つの印のマスまでなぞります",
          detail: null,
        }),
      ).toBe(true);
    });

    test("手順に無い手への返しは、しばらくすると手順の一言へ戻ること", () => {
      draw([1, 1], [2, 2]);

      wait(offStepReplyMs);

      expect(isMessageShown(steps[0]!.message)).toBe(true);
    });

    test("引いている間の Escape では、チュートリアルを閉じずに引くのをやめること", () => {
      press([1, 1]);

      fireEvent.keyDown(getCell([1, 1]), { key: "Escape" });

      expect(document.querySelector("[data-draft]")).toBeNull();
      expect(screen.getByRole("dialog")).toBeTruthy();
    });
  });

  describe("最初の手順の四角を引いた場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(1));
      draw([1, 1], [2, 3]);
    });

    test("すぐには一言を替えず、印を消すこと", () => {
      const messageShown = isMessageShown(steps[0]!.message);

      expect(messageShown).toBe(true);
      expect(listCuedCells("mark")).toEqual([]);
    });

    test("四角を見せた後に、次の一言と、なぞり始めるマスの印へ替えること", () => {
      wait(nextStepDelayMs);

      expect(isMessageShown(steps[1]!.message)).toBe(true);
      expect(listCuedCells("mark")).toEqual(["1行5列"]);
    });

    test("四角を見せている間に盤面を押すと、すぐに次の一言と印へ替えること", () => {
      fireEvent.keyDown(getCell([1, 1]), { key: "Delete" });

      expect(isMessageShown(steps[1]!.message)).toBe(true);
      expect(listCuedCells("mark")).toEqual(["1行5列"]);
    });
  });

  describe("数字とマスの数が違う四角を引いた場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(2));
      draw([1, 5], [2, 5]);
    });

    test("四角を見せた後に、どのルールに合わないかを言い、なぞり始めるマスの印を残すこと", () => {
      wait(violationReactionDelayMs);

      expect(
        isMessageShown({
          headline: "3の四角が2マスになっています",
          detail: null,
        }),
      ).toBe(true);
      expect(listCuedCells("mark")).toEqual(["1行5列"]);
    });
  });

  describe("引く数字を探す手順の場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(4));
    });

    test("印を付けないこと", () => {
      const marked = listCuedCells("mark");

      expect(marked).toEqual([]);
    });

    test.each([
      ["手が止まる", () => wait(idleHintDelayMs)],
      ["「ヒント」を押す", requestHint],
    ])(
      "%s と、どの数字の四角をどのマスから引くかを、印と一緒に言うこと",
      (_, askForHint) => {
        askForHint();

        expect(listCuedCells("mark")).toEqual(["1行4列"]);
        expect(
          isMessageShown({
            headline: "印のマスから3の四角を引きます",
            detail: null,
          }),
        ).toBe(true);
      },
    );
  });

  describe("引く数字を探す手順で、引き方が2通りある数字を引いた場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(4));
      draw([5, 2], [5, 4]);
    });

    test("四角を残さず、引き方がいくつあるかを言うこと", () => {
      const label = getCell([5, 4]).getAttribute("aria-label");

      expect(label).not.toMatch(/の四角$/);
      expect(
        isMessageShown({
          headline: "今引いた3には\n引き方が2通りあります",
          detail: null,
        }),
      ).toBe(true);
    });

    test("引いた形ともう1つの引き方を、枠で代わる代わる見せること", () => {
      const drawnFrame = getFrameStyle();

      wait(placementCompareIntervalMs);
      const otherFrame = getFrameStyle();
      wait(placementCompareIntervalMs);

      expect(otherFrame).not.toBe(drawnFrame);
      expect(getFrameStyle()).toBe(drawnFrame);
    });

    test("返しの間に「ヒント」を押すと、枠を消して、すぐに手がかりの一言と印を見せること", () => {
      requestHint();

      expect(getFrameStyle()).toBeNull();
      expect(listCuedCells("mark")).toEqual(["1行4列"]);
      expect(
        isMessageShown({
          headline: "印のマスから3の四角を引きます",
          detail: null,
        }),
      ).toBe(true);
    });

    test("しばらくすると、枠を消して手順の一言へ戻ること", () => {
      wait(offStepReplyMs);

      expect(getFrameStyle()).toBeNull();
      expect(isMessageShown(steps[3]!.message)).toBe(true);
    });
  });

  describe("「ヒント」を押した後に、手順に無い手を打った場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(4));
      requestHint();
      draw([5, 2], [5, 4]);
    });

    test("返しを終えても、求めた手がかりを出し直さないこと", () => {
      wait(offStepReplyMs);

      expect(listCuedCells("mark")).toEqual([]);
      expect(isMessageShown(steps[3]!.message)).toBe(true);
    });
  });

  describe("赤い四角を残したまま、引き方が2通りある数字を引いた場合", () => {
    beforeEach(() => {
      renderTutorial(beginStep(4));
      draw([5, 4], [5, 5]);
      wait(violationReactionDelayMs);
      draw([3, 3], [4, 3]);
    });

    test("引いた数字のことを言っている間は、赤い四角を指さないこと", () => {
      const pointed = listCuedCells("pointer");

      expect(pointed).toEqual([]);
    });

    test("しばらくすると、赤い四角のことを言い、その四角を指すこと", () => {
      wait(offStepReplyMs);

      expect(
        isMessageShown({
          headline: "四角に数字が入っていません",
          detail: null,
        }),
      ).toBe(true);
      expect(listCuedCells("pointer")).toEqual(["5行4列"]);
    });
  });

  describe("手を離した場合", () => {
    beforeEach(() => {
      renderTutorial(freePlayProgress);
    });

    test("手が止まっても、手がかりを出さないこと", () => {
      wait(idleHintDelayMs * 2);

      expect(isMessageShown(freePlay)).toBe(true);
      expect(listCuedCells("mark")).toEqual([]);
    });

    test("「ヒント」を押すと、引き方が1通りだけの数字のなぞり始めるマスに印を付けること", () => {
      requestHint();

      expect(listCuedCells("mark")).toEqual(["3行3列"]);
    });

    test("赤い四角を引くと、押すと消えるマスを指すこと", () => {
      draw([5, 4], [5, 5]);
      wait(violationReactionDelayMs);

      expect(listCuedCells("pointer")).toEqual(["5行4列"]);
    });
  });

  describe("数字とマスの数が同じ四角の場所が違う場合", () => {
    beforeEach(() => {
      renderTutorial(drawAll(freePlayProgress, [misplacedRectangle]));
    });

    test("求められるまで、場所が違うことを知らせないこと", () => {
      const cued = listCuedCells("mark");

      expect(cued).toEqual([]);
      expect(isMessageShown(freePlay)).toBe(true);
    });

    test("「ヒント」を押すと、消す四角を指すこと", () => {
      requestHint();

      expect(listCuedCells("pointer")).toEqual(["5行3列"]);
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, playStart);
    });

    test("覚えたことを振り返ること", () => {
      const items = within(
        screen.getByRole("list", { name: "覚えたルール" }),
      ).getAllByRole("listitem");

      expect(items.map(({ textContent }) => textContent)).toEqual(
        shikakuTutorialRecap,
      );
    });

    test("遊び始める操作で、選んでいた難易度のプレイを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: /を遊ぶ$/ }));

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("「もう一度」を押すと、導入を見せずに最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

      expect(isMessageShown(steps[0]!.message)).toBe(true);
    });
  });

  describe("プレイ中のメニューから開いて解き終えた場合", () => {
    let onClose: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      onClose = renderTutorial(completedProgress);
    });

    test("プレイに戻る操作で閉じること", () => {
      fireEvent.click(screen.getByRole("button", { name: /戻る$/ }));

      expect(onClose).toHaveBeenCalledOnce();
    });
  });
});
