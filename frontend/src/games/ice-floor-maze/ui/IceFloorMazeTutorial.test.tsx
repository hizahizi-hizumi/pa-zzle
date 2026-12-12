import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { ICE_FLOOR_MAZE_DISPLAY_NAME } from "@/games/ice-floor-maze/display-name";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import {
  type IceFloorMazeTutorialBoardState,
  type IceFloorMazeTutorialRuleId,
  iceFloorMazeTutorial,
  iceFloorMazeTutorialRecap,
} from "@/games/ice-floor-maze/tutorial/tutorial";
import { IceFloorMazeTutorial } from "@/games/ice-floor-maze/ui/IceFloorMazeTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audio/sound-effects")>()),
  playSound: vi.fn(),
}));

type Progress = TutorialProgress<
  IceFloorMazeTutorialRuleId,
  IceFloorMazeTutorialBoardState
>;

function cellAt(x: number, y: number): number {
  return y * 6 + x;
}

const start = cellAt(2, 5);
const goal = cellAt(4, 4);

/** 手順ごとの、印のマスへ最も少ない手数で止める向きと印のマス。 */
const steps = [
  { directions: ["up"], target: cellAt(2, 2) },
  { directions: ["right"], target: cellAt(4, 2) },
  { directions: ["down"], target: cellAt(4, 5) },
  { directions: ["left", "up"], target: cellAt(1, 1) },
] as const satisfies readonly {
  directions: readonly IceFloorMazeDirection[];
  target: number;
}[];

/** 手を離した後に、ゴールで止めるまでの向き。最後の1手でゴールに止まる。 */
const remainingDirections = ["left", "down", "right"] as const;

const firstFreePlayStop = cellAt(0, 1);

const nextStepCueEnoughMs = 1500;

/** 最初の手順の滑り（3マス）を滑り終えるのに十分で、次の印に替わるまでの間より短い時間。 */
const slideFinishedMs = 500;

const longIdleMs = 10000;

const arrowKeyByDirection = {
  up: "ArrowUp",
  right: "ArrowRight",
  down: "ArrowDown",
  left: "ArrowLeft",
} as const satisfies Record<IceFloorMazeDirection, string>;

function performAll(
  progress: Progress,
  directions: readonly IceFloorMazeDirection[],
): Progress {
  return directions.reduce(
    (current, direction) =>
      performTutorialAction(iceFloorMazeTutorial, current, { direction }),
    progress,
  );
}

const firstStepProgress = finishTutorialIntro(
  startTutorial(iceFloorMazeTutorial),
);

function progressAfterSteps(count: number): Progress {
  return performAll(
    firstStepProgress,
    steps.slice(0, count).flatMap(({ directions }) => directions),
  );
}

const readingStepProgress = progressAfterSteps(3);

const freePlayProgress = progressAfterSteps(steps.length);

const beforeLastMoveProgress = performAll(
  freePlayProgress,
  remainingDirections.slice(0, -1),
);

const completedProgress = completeTutorial(
  performAll(beforeLastMoveProgress, remainingDirections.slice(-1)),
);

afterEach(() => {
  cleanup();
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function stubReducedMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true }) as MediaQueryList),
  );
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: ICE_FLOOR_MAZE_DISPLAY_NAME });
}

function queryStartButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "はじめる" });
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

function slide(direction: IceFloorMazeDirection): void {
  fireEvent.keyDown(window, { key: arrowKeyByDirection[direction] });
}

function getBoard(): HTMLElement {
  return screen.getByRole("img", { name: "盤面" });
}

function getPiecePosition(): number {
  return Number(
    getBoard()
      .querySelector("[data-piece-cell]")
      ?.getAttribute("data-piece-cell"),
  );
}

function getCuedCell(): number | null {
  const cue = document.querySelector("[data-cell-cue]");
  return cue ? Number(cue.getAttribute("data-cell-cue")) : null;
}

function getSwipeCue(): { cellIndex: number; direction: string | null } | null {
  const cue = document.querySelector("[data-swipe-cue]");
  return cue
    ? {
        cellIndex: Number(cue.getAttribute("data-swipe-cue")),
        direction:
          cue
            .querySelector('[data-tutorial-cue="pointer"]')
            ?.getAttribute("data-swipe") ?? null,
      }
    : null;
}

function getBoardSpotlights(): NodeListOf<Element> {
  return (getBoard().parentElement ?? getBoard()).querySelectorAll(
    "[data-tutorial-spotlight]",
  );
}

function getPlayedSoundNames(): string[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([sound]) => sound.url.split("/").at(-1) ?? "");
}

describe("IceFloorMazeTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(
    initialProgress?: Progress,
    { fromHome = true }: { fromHome?: boolean } = {},
  ) {
    return render(
      <IceFloorMazeTutorial
        open={true}
        playStart={fromHome ? playStart : undefined}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  /** 進行の最後の手が手順の滑りなら、それを見届け終えた後の、次の一言と印を出した状態にする。 */
  function renderSettledTutorial(initialProgress: Progress) {
    renderTutorial(initialProgress);
    advanceTime(nextStepCueEnoughMs);
  }

  beforeEach(() => {
    // 駒が滑っている間かどうかを時刻で決めるので、Date も進める。
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "3", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("はじめるを押すと、始めの盤面で、操作と滑るルールを伝え、駒を止めるマスに印を付けること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );
      advanceTime(0);

      const headline = screen.getByText("駒は岩か壁にぶつかるまで 滑ります");
      const detail = screen.getByText("上へスワイプして駒を滑らせてみましょう");
      const position = getPiecePosition();
      const cued = getCuedCell();

      expect(headline).toBeTruthy();
      expect(detail).toBeTruthy();
      expect(position).toBe(start);
      expect(cued).toBe(steps[0].target);
      expect(getProgressValue()).toBe("0");
    });
  });

  describe("動きを減らす設定で入口を見せる場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      renderTutorial();
    });

    test("何をするパズルかとゴールの盤面を、ゴールの一言とはじめるの操作と一緒に見せること", () => {
      const purpose = screen.getByText(
        iceFloorMazeTutorial.intro.purpose.replaceAll("\n", " "),
      );
      const caption = screen.getByText("ゴールで止めると完成です");
      const position = getPiecePosition();
      const startButton = queryStartButton();

      expect(purpose).toBeTruthy();
      expect(caption).toBeTruthy();
      expect(position).toBe(goal);
      expect(startButton).not.toBeNull();
      expect(getProgressValue()).toBe("0");
    });
  });

  describe("操作を教える手順の場合", () => {
    beforeEach(() => {
      renderTutorial(firstStepProgress);
    });

    test("駒のマスで指を上へ滑らせて、スワイプの向きを見せること", () => {
      const swipe = getSwipeCue();

      expect(swipe).toEqual({ cellIndex: start, direction: "up" });
    });

    test("盤面を覆わないこと", () => {
      const spotlights = getBoardSpotlights();

      expect(spotlights.length).toBe(0);
    });

    test("印のマスで止まらない向きへ滑らせようとすると、駒を動かさず音も鳴らさずに、印の線を濃くし直すこと", () => {
      slide("left");

      const position = getPiecePosition();
      const recalled = document.querySelector('[data-tutorial-cue="recall"]');

      expect(position).toBe(start);
      expect(recalled).not.toBeNull();
      expect(playSound).not.toHaveBeenCalled();
    });

    test("1マスも動けない向きへ滑らせようとすると、本番と同じく押し戻して動けなかった音を鳴らし、印の線を濃くし直すこと", () => {
      slide("down");

      const position = getPiecePosition();
      const recalled = document.querySelector('[data-tutorial-cue="recall"]');
      const sounds = getPlayedSoundNames();

      expect(position).toBe(start);
      expect(recalled).not.toBeNull();
      expect(sounds).toEqual(["blocked.flac"]);
    });

    test("印のマスへ止まる向きへ滑らせると、駒が止まり、滑り終えて見届けるまで今の一言を残してから、次の一言と印に替え、進み具合を進めること", () => {
      slide("up");
      const position = getPiecePosition();
      const cuedBeforeDelay = getCuedCell();
      const headlineBeforeDelay = screen.queryByText(
        "駒は岩か壁にぶつかるまで 滑ります",
      );
      advanceTime(nextStepCueEnoughMs);

      const cued = getCuedCell();
      const headline = screen.queryByText("駒は緑の床に乗ると止まります");

      expect(position).toBe(steps[0].target);
      expect(cuedBeforeDelay).toBeNull();
      expect(headlineBeforeDelay).not.toBeNull();
      expect(cued).toBe(steps[1].target);
      expect(headline).not.toBeNull();
      expect(getProgressValue()).toBe("20");
    });

    test("印のマスへ止まる向きへ滑らせると、本番と同じ滑る音を鳴らすこと", () => {
      slide("up");

      const sounds = getPlayedSoundNames();

      expect(sounds).toEqual([
        "slid.flac",
        "glided-short.flac",
        "stopped.flac",
      ]);
    });

    test("盤面をスワイプしても滑らせること", () => {
      const board = getBoard();
      fireEvent.pointerDown(board, {
        isPrimary: true,
        button: 0,
        pointerId: 1,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerMove(board, {
        isPrimary: true,
        pointerId: 1,
        clientX: 100,
        clientY: 40,
      });

      const position = getPiecePosition();

      expect(position).toBe(steps[0].target);
    });

    describe("印のマスへ止まる向きへ滑らせた場合", () => {
      beforeEach(() => {
        slide("up");
      });

      test("駒が滑っている間は、次の手順の手を受け付けないこと", () => {
        slide("right");

        const position = getPiecePosition();

        expect(position).toBe(steps[0].target);
      });

      test("滑り終えた後なら、次の一言と印に替わる前の手でも受け付けること", () => {
        advanceTime(slideFinishedMs);
        slide("right");

        const position = getPiecePosition();

        expect(position).toBe(steps[1].target);
      });
    });
  });

  describe("ルールを伝える手順の場合", () => {
    beforeEach(() => {
      renderSettledTutorial(progressAfterSteps(1));
    });

    test("向きを自分で選ばせるため、指のしぐさを出さないこと", () => {
      const swipe = getSwipeCue();

      expect(swipe).toBeNull();
    });

    test("駒のいるマス・印のマス・止める床を、盤面の覆いから抜くこと", () => {
      const spotlights = getBoardSpotlights();

      expect(spotlights.length).toBeGreaterThan(0);
    });
  });

  describe("読みの手順の場合", () => {
    beforeEach(() => {
      renderSettledTutorial(readingStepProgress);
    });

    test("1回目を滑らせても、同じ一言と印のままにすること", () => {
      slide("left");
      advanceTime(nextStepCueEnoughMs);

      const cued = getCuedCell();
      const headline = screen.queryByText(
        "止めたいマスの先の岩に 向けて滑らせます",
      );

      expect(cued).toBe(steps[3].target);
      expect(headline).not.toBeNull();
    });
  });

  describe("読みの手順で1回目を滑らせた場合", () => {
    beforeEach(() => {
      renderTutorial(performAll(readingStepProgress, ["left"]));
    });

    test("もう1回滑らせて印のマスに止めると、手を離すこと", () => {
      slide("up");
      advanceTime(nextStepCueEnoughMs);

      const headline = screen.queryByText(
        "ゴールで止めるにはどこから滑らせるかを逆にたどりましょう",
      );

      expect(headline).not.toBeNull();
    });
  });

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      renderSettledTutorial(freePlayProgress);
    });

    test("ゴールで止めることを伝え、手が止まっていても印も覆いも出さないこと", () => {
      advanceTime(longIdleMs);

      const cued = getCuedCell();
      const spotlights = getBoardSpotlights();
      const headline = screen.getByText(
        "ゴールで止めるにはどこから滑らせるかを逆にたどりましょう",
      );

      expect(cued).toBeNull();
      expect(spotlights.length).toBe(0);
      expect(headline).toBeTruthy();
    });

    test("ヒントを押すと、次に止まるマスに印を付けて、その手を決めるルールの一言を出し、指のしぐさは出さないこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "ヒント" }));

      const cued = getCuedCell();
      const headline = screen.queryByText("駒は岩か壁にぶつかるまで 滑ります");
      const swipe = getSwipeCue();

      expect(cued).toBe(firstFreePlayStop);
      expect(headline).not.toBeNull();
      expect(swipe).toBeNull();
    });

    test("1マスも動けない向きへ滑らせると、駒を動かさず、本番と同じ動けなかった音を鳴らすこと", () => {
      slide("up");

      const position = getPiecePosition();
      const sounds = getPlayedSoundNames();

      expect(position).toBe(steps[3].target);
      expect(sounds).toEqual(["blocked.flac"]);
    });

    test("手順の分だけ進み具合を進めておくこと", () => {
      const progress = getProgressValue();

      expect(progress).toBe("80");
    });

    describe("ヒントで示した場合", () => {
      beforeEach(() => {
        fireEvent.click(screen.getByRole("button", { name: "ヒント" }));
      });

      test("次の手で印を消すこと", () => {
        slide("left");

        const cued = getCuedCell();

        expect(cued).toBeNull();
      });
    });
  });

  describe("ゴールで止める最後の1手を残した場合", () => {
    beforeEach(() => {
      renderTutorial(beforeLastMoveProgress);
    });

    test("ゴールで止めると、完成の演出を終えてから、完成を伝えて終えたときの操作を出すこと", () => {
      slide("right");
      advanceTime(nextStepCueEnoughMs);

      const headline = screen.queryByText("完成です");
      const finish = screen.queryByRole("button", { name: "レベル 3を遊ぶ" });

      expect(headline).not.toBeNull();
      expect(finish).not.toBeNull();
    });
  });

  describe("動きを減らす設定で、ゴールで止める最後の1手を残した場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      renderTutorial(beforeLastMoveProgress);
    });

    test("ゴールで止めると、終えたときの操作を出すこと", () => {
      slide("right");
      advanceTime(nextStepCueEnoughMs);

      const finish = screen.queryByRole("button", { name: "レベル 3を遊ぶ" });

      expect(finish).not.toBeNull();
    });
  });

  describe("ゲームのホームから開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("完成を伝え、覚えたルールを並べ、進み具合を満たすこと", () => {
      const headline = screen.getByText("完成です");
      const detail = screen.getByText("ほかの仕掛けは 「遊び方」で見られます");
      const recap = within(
        within(getScreen()).getByRole("list", { name: "覚えたルール" }),
      )
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      expect(headline).toBeTruthy();
      expect(detail).toBeTruthy();
      expect(recap).toEqual(iceFloorMazeTutorialRecap);
      expect(getProgressValue()).toBe("100");
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、そのレベルを始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "レベル 3を遊ぶ" }));

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(screen.getByRole("button", { name: "もう一度" }));
      advanceTime(0);

      const position = getPiecePosition();
      const cued = getCuedCell();
      const startButton = queryStartButton();

      expect(position).toBe(start);
      expect(cued).toBe(steps[0].target);
      expect(startButton).toBeNull();
      expect(getProgressValue()).toBe("0");
    });
  });

  describe("プレイ中に開いて解き終えた場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress, { fromHome: false });
    });

    test("ほかの仕掛けは遊び方で見られると伝え、プレイに戻る操作で閉じること", () => {
      const detail = screen.getByText("ほかの仕掛けは 「遊び方」で見られます");
      fireEvent.click(screen.getByRole("button", { name: "プレイに戻る" }));

      expect(detail).toBeTruthy();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("手順の途中の場合", () => {
    const midwayProgress = progressAfterSteps(1);
    let rerenderTutorial: (open: boolean) => void;

    beforeEach(() => {
      const { rerender } = renderTutorial(midwayProgress);
      rerenderTutorial = function rerenderTutorial(open) {
        rerender(
          <IceFloorMazeTutorial
            open={open}
            playStart={playStart}
            onClose={onClose}
          />,
        );
      };
    });

    test("Escapeを押すと、閉じる操作を知らせること", () => {
      fireEvent.keyDown(getScreen(), { key: "Escape" });

      expect(onClose).toHaveBeenCalledOnce();
    });

    describe("Escapeを押して閉じた場合", () => {
      beforeEach(() => {
        fireEvent.keyDown(getScreen(), { key: "Escape" });
        rerenderTutorial(false);
      });

      test("開き直すと、入口から、ゴールの盤面で始まること", () => {
        rerenderTutorial(true);

        const startButton = queryStartButton();
        const position = getPiecePosition();

        expect(startButton).not.toBeNull();
        expect(position).toBe(goal);
        expect(getProgressValue()).toBe("0");
      });
    });
  });
});
