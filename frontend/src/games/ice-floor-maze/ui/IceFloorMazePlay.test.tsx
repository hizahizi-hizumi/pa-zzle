import {
  act,
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import type {
  IceFloorMazeLastSlide,
  IceFloorMazeResult,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import { parseIceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import { createIceFloorMazeInitialState } from "@/games/ice-floor-maze/puzzle/state";
import { IceFloorMazePlay } from "@/games/ice-floor-maze/ui/IceFloorMazePlay";
import type { GameProgress } from "@/games/play";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

/** 結果画面はブランドの帯とパズル選択からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const board = parseIceFloorMazeBoard([
  "#.#..",
  "...##",
  "..###",
  ".....",
  "#...#",
]);

const result: IceFloorMazeResult = {
  elapsedMs: 51_000,
  moveCount: 9,
  undoCount: 2,
  restartCount: 1,
  speedReference: { drawnCellCount: 130, elementCount: 0 },
  optimalMoveCount: 6,
  moveDelta: 3,
  speedRule: { fullScoreMs: 41_000, zeroScoreMs: 82_000 },
  timeDeltaMs: 10_000,
  score: { total: 70, breakdown: { efficiency: 40, speed: 30 } },
};

afterEach(() => {
  cleanup();
  delete (Element.prototype as { animate?: Element["animate"] }).animate;
});

describe("IceFloorMazePlay", () => {
  const callbacks = {
    onSlide: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  type RenderOptions = {
    progress?: GameProgress;
    isTrapped?: boolean;
    lastSlide?: IceFloorMazeLastSlide | null;
  };

  function createPlay({
    progress = "playing",
    isTrapped = false,
    lastSlide = null,
  }: RenderOptions = {}) {
    return (
      <IceFloorMazePlay
        difficulty="4"
        progress={progress}
        result={progress === "result" ? result : null}
        recordFeedback={{ kind: "none" }}
        elapsedMs={65_000}
        board={board}
        cells={createIceFloorMazeInitialState(board, 17).cells}
        blocks={[]}
        goal={18}
        position={17}
        moveCount={7}
        isTrapped={isTrapped}
        lastSlide={lastSlide}
        blockedInput={null}
        canUndo
        canRestart
        {...callbacks}
      />
    );
  }

  function renderPlay(options?: RenderOptions) {
    return render(createPlay(options));
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay();
    });

    test("ゲーム名と手数・経過時間を表示すること", () => {
      const heading = screen.getByRole("heading", { name: "アイスフロア迷路" });
      const moveCount = screen.getByText("手数").parentElement;
      const elapsedTime = screen.getByText("時間").parentElement;

      expect(heading).toBeTruthy();
      expect(moveCount?.textContent).toBe("手数7");
      expect(elapsedTime?.textContent).toBe("時間01:05");
    });

    test("盤面を表示すること", () => {
      const boardImage = screen.getByRole("img", { name: "盤面" });

      expect(boardImage).toBeTruthy();
    });

    test("滑らせる向きを選ぶボタンを置かないこと", () => {
      const directionButtons = screen.queryAllByRole("button", {
        name: /滑らせる/,
      });

      expect(directionButtons).toHaveLength(0);
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    const arrowKeyCases = [
      ["ArrowUp", "up"],
      ["ArrowDown", "down"],
      ["ArrowLeft", "left"],
      ["ArrowRight", "right"],
    ] as const;

    test.each(arrowKeyCases)(
      "%s キーで押した向きへ滑らせる操作を通知すること",
      (key, direction) => {
        fireEvent.keyDown(document.body, { key });

        expect(callbacks.onSlide).toHaveBeenCalledWith(direction);
      },
    );

    test("修飾キー付きの矢印キーは盤面へ流さないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowLeft", altKey: true });

      expect(callbacks.onSlide).not.toHaveBeenCalled();
    });

    test("押し続けたときの繰り返しの矢印キーでは滑らせないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowLeft", repeat: true });

      expect(callbacks.onSlide).not.toHaveBeenCalled();
    });

    describe("盤面の領域でのスワイプ", () => {
      test("スワイプで、判定した向きへ滑らせる操作を1回だけ通知すること", () => {
        const area = screen.getAllByRole("main").at(-1)!;

        fireEvent.pointerDown(area, {
          pointerId: 1,
          isPrimary: true,
          button: 0,
          clientX: 100,
          clientY: 100,
        });
        fireEvent.pointerMove(area, {
          pointerId: 1,
          clientX: 100 - 10,
          clientY: 100 - 24,
        });
        fireEvent.pointerMove(area, {
          pointerId: 1,
          clientX: 100 - 20,
          clientY: 100 - 48,
        });
        fireEvent.pointerUp(area, { pointerId: 1 });

        expect(callbacks.onSlide).toHaveBeenCalledExactlyOnceWith("up");
      });

      function swipeRightFrom(target: Element): void {
        fireEvent.pointerDown(target, {
          pointerId: 1,
          isPrimary: true,
          button: 0,
          clientX: 100,
          clientY: 100,
        });
        fireEvent.pointerMove(target, {
          pointerId: 1,
          clientX: 140,
          clientY: 100,
        });
        fireEvent.pointerUp(target, { pointerId: 1 });
      }

      test("盤面の下の操作欄から始めたスワイプでも滑らせること", () => {
        const footer = screen
          .getByRole("button", { name: PLAY_OPERATION_LABELS.undo })
          .closest("footer")!;

        swipeRightFrom(footer);

        expect(callbacks.onSlide).toHaveBeenCalledExactlyOnceWith("right");
      });

      test("ボタンから始めた指の動きでは滑らせないこと", () => {
        const undoButton = screen.getByRole("button", {
          name: PLAY_OPERATION_LABELS.undo,
        });

        swipeRightFrom(undoButton);

        expect(callbacks.onSlide).not.toHaveBeenCalled();
      });

      test("閾値に届かない指の動きでは滑らせないこと", () => {
        const area = screen.getAllByRole("main").at(-1)!;

        fireEvent.pointerDown(area, {
          pointerId: 1,
          isPrimary: true,
          button: 0,
          clientX: 100,
          clientY: 100,
        });
        fireEvent.pointerMove(area, {
          pointerId: 1,
          clientX: 112,
          clientY: 110,
        });
        fireEvent.pointerUp(area, { pointerId: 1 });

        expect(callbacks.onSlide).not.toHaveBeenCalled();
      });
    });

    test("もうゴールに止まれないことを知らせないこと", () => {
      const notice = screen.queryByText("もうゴールに止まれない");

      expect(notice).toBeNull();
    });

    const menuCases = [
      ["盤面を戻す", "onRestart"],
      ["リセット", "onReplay"],
      ["別の問題", "onStartNewProblem"],
      ["問題選択", "onOpenGameHome"],
      ["パズル選択", "onBackToAppHome"],
      ["遊び方", "onOpenHowToPlay"],
    ] as const;

    test.each(menuCases)(
      "メニューの %s で対応する操作を通知すること",
      (itemName, callbackName) => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
          { button: 0, ctrlKey: false },
        );
        fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );
  });

  describe("もうゴールに止まれないことを知らせる場合", () => {
    const touchPointer = {
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
    } as const;
    let rerenderPlay: (options: RenderOptions) => void;

    beforeEach(() => {
      const { rerender } = renderPlay({ isTrapped: true });
      rerenderPlay = (options) => rerender(createPlay(options));
    });

    test("もうゴールに止まれないことを知らせ、待ったと盤面を戻すへ導くこと", () => {
      const notice = screen.getByRole("status");

      fireEvent.click(within(notice).getByRole("button", { name: "待った" }));
      fireEvent.click(
        within(notice).getByRole("button", { name: "盤面を戻す" }),
      );

      expect(within(notice).getByText("もうゴールに止まれない")).toBeTruthy();
      expect(callbacks.onUndo).toHaveBeenCalledOnce();
      expect(callbacks.onRestart).toHaveBeenCalledOnce();
    });

    describe("知らせの待ったに指を置いた場合", () => {
      let noticeUndoButton: HTMLElement;

      beforeEach(() => {
        noticeUndoButton = screen.getByRole("button", { name: "待った" });
        vi.spyOn(noticeUndoButton, "getBoundingClientRect").mockReturnValue(
          new DOMRect(80, 580, 110, 44),
        );
        fireEvent.pointerDown(noticeUndoButton, {
          ...touchPointer,
          clientX: 90,
          clientY: 600,
        });
      });

      test("ボタンの上を横へなぞって離しても、待ったを通知しないこと", () => {
        fireEvent.pointerUp(noticeUndoButton, {
          ...touchPointer,
          clientX: 125,
          clientY: 600,
        });

        expect(callbacks.onUndo).not.toHaveBeenCalled();
      });

      test("その場で離すと、待ったを1回だけ通知し、知らせが消えた後に届く click を、入れ替わりに現れた待ったで受けないこと", () => {
        fireEvent.pointerUp(noticeUndoButton, {
          ...touchPointer,
          clientX: 92,
          clientY: 600,
        });
        rerenderPlay({ isTrapped: false });
        fireEvent.click(screen.getByRole("button", { name: "待った" }), {
          detail: 1,
        });

        expect(callbacks.onUndo).toHaveBeenCalledOnce();
      });
    });
  });

  describe("駒が滑って見えている場合", () => {
    let finishSlideAnimation: () => void;
    let rerenderPlay: (options: RenderOptions) => void;

    beforeEach(() => {
      const slideAnimationFinished = new Promise<void>((resolve) => {
        finishSlideAnimation = resolve;
      });
      Object.defineProperty(Element.prototype, "animate", {
        configurable: true,
        value: vi.fn(
          () =>
            ({
              finished: slideAnimationFinished,
              cancel: vi.fn(),
            }) as unknown as Animation,
        ),
      });
    });

    describe("知らせ始める滑りの場合", () => {
      const lastSlide: IceFloorMazeLastSlide = {
        id: 1,
        direction: "right",
        from: 17,
        to: 19,
        path: [18, 19],
        crumbledRock: null,
        crackedIce: [],
        pushedSnow: null,
        movedBlock: null,
        stoppedOnFloor: false,
        passedGoal: true,
        isClearingMove: false,
        entersTrap: true,
      };

      beforeEach(() => {
        const { rerender } = renderPlay();
        rerenderPlay = (options) => rerender(createPlay(options));
      });

      test("駒が滑り着くまで知らせず、滑り着いてから知らせること", async () => {
        rerenderPlay({ isTrapped: true, lastSlide });
        const noticeWhileSliding = screen.queryByText("もうゴールに止まれない");
        await act(async () => finishSlideAnimation());

        const noticeAfterSliding = screen.queryByText("もうゴールに止まれない");

        expect(noticeWhileSliding).toBeNull();
        expect(noticeAfterSliding).not.toBeNull();
      });
    });

    describe("知らせた後に滑る場合", () => {
      const lastSlide: IceFloorMazeLastSlide = {
        id: 2,
        direction: "left",
        from: 19,
        to: 15,
        path: [18, 17, 16, 15],
        crumbledRock: null,
        crackedIce: [],
        pushedSnow: null,
        movedBlock: null,
        stoppedOnFloor: false,
        passedGoal: true,
        isClearingMove: false,
        entersTrap: false,
      };
      let notice: HTMLElement;

      beforeEach(() => {
        const { rerender } = renderPlay({ isTrapped: true });
        rerenderPlay = (options) => rerender(createPlay(options));
        notice = screen.getByRole("status");
      });

      test("知らせを出し続けること", () => {
        rerenderPlay({ isTrapped: true, lastSlide });

        const noticeWhileSliding = screen.getByRole("status");

        expect(noticeWhileSliding).toBe(notice);
        expect(Element.prototype.animate).toHaveBeenCalled();
      });
    });
  });

  describe("直前に滑らせた場合", () => {
    const lastSlide: IceFloorMazeLastSlide = {
      id: 1,
      direction: "right",
      from: 15,
      to: 17,
      path: [16, 17],
      crumbledRock: null,
      crackedIce: [],
      pushedSnow: null,
      movedBlock: null,
      stoppedOnFloor: false,
      passedGoal: false,
      isClearingMove: false,
      entersTrap: false,
    };

    beforeEach(() => {
      renderPlay({ lastSlide });
    });

    test("通った跡を盤面に残すこと", () => {
      const trail = screen
        .getByRole("img", { name: "盤面" })
        .querySelector("[data-trail]");

      expect(trail).not.toBeNull();
    });
  });

  describe("完成演出中の場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "clearing" });
    });

    test("スワイプを盤面へ流さないこと", () => {
      const area = screen.getAllByRole("main").at(-1)!;

      fireEvent.pointerDown(area, {
        pointerId: 1,
        isPrimary: true,
        button: 0,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerMove(area, { pointerId: 1, clientX: 140, clientY: 100 });

      expect(callbacks.onSlide).not.toHaveBeenCalled();
    });

    test("矢印キーを盤面へ流さないこと", () => {
      fireEvent.keyDown(document.body, { key: "ArrowLeft" });

      expect(callbacks.onSlide).not.toHaveBeenCalled();
    });
  });

  describe("クリアして結果表示へ進んだ場合", () => {
    beforeEach(() => {
      renderPlay({ progress: "result" });
    });

    test("スコアと手数・時間を基準との差つきで表示すること", () => {
      const score = screen.getByText("70点（100点満点）");
      const moveCount = screen.getByText("9手");
      const moveDelta = screen.getByLabelText("最短手数より多い +3手");
      const elapsedTime = screen.getByText("00:51");
      const timeDelta = screen.getByLabelText("基準時間より長い +00:10");

      expect(score).toBeTruthy();
      expect(moveCount).toBeTruthy();
      expect(moveDelta).toBeTruthy();
      expect(elapsedTime).toBeTruthy();
      expect(timeDelta).toBeTruthy();
    });

    test("盤面を表示しないこと", () => {
      const boardImage = screen.queryByRole("img", { name: "盤面" });

      expect(boardImage).toBeNull();
    });

    const actionCases = [
      ["次の問題", "onStartNewProblem"],
      ["もう一度", "onReplay"],
      ["問題選択", "onOpenGameHome"],
    ] as const;

    test.each(actionCases)(
      "%s ボタンで対応する操作を通知すること",
      (buttonName, callbackName) => {
        fireEvent.click(screen.getByRole("button", { name: buttonName }));

        expect(callbacks[callbackName]).toHaveBeenCalledOnce();
      },
    );

    test("スコアの内訳と、待った・盤面を戻すの回数、採点基準を開けること", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const efficiency = screen.getByText("40 / 60");
      const speed = screen.getByText("30 / 40");
      const undoCount = screen.getByText("待った").parentElement;
      const restartCount = screen.getByText("盤面を戻す").parentElement;
      const efficiencyCriteria = screen.getByText(
        /最短6手で60点.*22手で30点。総手数には「待った」で取り消した手と「盤面を戻す」前の手も含む/,
      );
      const speedCriteria = screen.getByText(
        /基準時間は盤面130マス × 0\.2秒 \+ 最短6手 × 2\.5秒/,
      );

      expect(efficiency).toBeTruthy();
      expect(speed).toBeTruthy();
      expect(undoCount?.textContent).toContain("2回");
      expect(restartCount?.textContent).toContain("1回");
      expect(efficiencyCriteria).toBeTruthy();
      expect(speedCriteria).toBeTruthy();
    });
  });
});
