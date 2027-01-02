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

import {
  createLoopPuzzleResult,
  type LoopPuzzleResult,
} from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import { createLoopPuzzleEnclosingLines } from "@/games/loop-puzzle/puzzle/loop";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleInputMode } from "@/games/loop-puzzle/puzzle/transitions";
import { STATE_MARK_DELAY_MS } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { LoopPuzzlePlay } from "@/games/loop-puzzle/ui/LoopPuzzlePlay";
import type { GameProgress } from "@/games/play";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const board = parseLoopPuzzleBoard([".1.", "101", ".1."]);
const empty = createEmptyLoopPuzzleEdgeStates(board);
const twoLoops = createLoopPuzzleEnclosingLines(board, [0, 8]);

/** 基準時間 01:11 の問題を、その2倍の時間・待った1回・盤面を戻す2回で解いた結果。 */
const result = createLoopPuzzleResult(
  { elapsedMs: 142_000, restartCount: 2, undoCount: 1, inputCount: 14 },
  { lineCount: 30, basicStallCount: 1, lookaheadStallCount: 0 },
);

const unfinishedLoopMessage = "線が1つの輪になっていません";

afterEach(cleanup);

describe("LoopPuzzlePlay", () => {
  const callbacks = {
    onToggleCrossInput: vi.fn(),
    onPressEdge: vi.fn(),
    onBeginStroke: vi.fn(),
    onMoveStroke: vi.fn(),
    onEndStroke: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onBackToAppHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
  };

  function renderPlay(
    progress: GameProgress,
    edgeStates: LoopPuzzleEdgeStates,
    {
      playResult = null,
      inputMode = "line",
    }: {
      playResult?: LoopPuzzleResult | null;
      inputMode?: LoopPuzzleInputMode;
    } = {},
  ) {
    render(
      <LoopPuzzlePlay
        difficulty="1"
        board={board}
        edgeStates={edgeStates}
        boardStatus={inspectLoopPuzzleBoard(board, edgeStates)}
        operations={[]}
        inputMode={inputMode}
        progress={progress}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing", empty);
    });

    test("表示名と経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "ループパズル" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("輪の知らせを読み上げないこと", () => {
      const status = screen.getByRole("status");

      expect(status.textContent).toBe("");
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    test("×を付ける切り替えをオフで見せ、押すと切り替えを通知すること", () => {
      const toggle = screen.getByRole("button", { name: "×を付ける" });
      fireEvent.click(toggle);

      expect(toggle.getAttribute("aria-pressed")).toBe("false");
      expect(callbacks.onToggleCrossInput).toHaveBeenCalledOnce();
    });

    test("戻るボタンでゲームのホームへの移動を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(callbacks.onOpenGameHome).toHaveBeenCalledOnce();
    });

    describe("メニューを開いた場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
          { button: 0, ctrlKey: false },
        );
      });

      test.each([
        ["盤面を戻す", "onRestart"],
        ["リセット", "onReplay"],
        ["別の問題", "onStartNewProblem"],
        ["問題選択", "onOpenGameHome"],
        ["パズル選択", "onBackToAppHome"],
        ["遊び方", "onOpenHowToPlay"],
      ] as const)(
        "%s で対応する操作を通知すること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );
    });
  });

  describe("×を付ける切り替えがオンの場合", () => {
    beforeEach(() => {
      renderPlay("playing", empty, { inputMode: "cross" });
    });

    test("オンの姿で見せること", () => {
      const toggle = screen.getByRole("button", { name: "×を付ける" });

      expect(toggle.getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", createLoopPuzzleEnclosingLines(board, [4]));
    });

    test("×を付ける切り替えを押せなくすること", () => {
      const toggle = screen.getByRole<HTMLButtonElement>("button", {
        name: "×を付ける",
      });

      expect(toggle.disabled).toBe(true);
    });
  });

  describe("数字は全部合うが、輪が2つある盤面の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      renderPlay("playing", twoLoops);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("線が1つの輪になっていないことを知らせること", () => {
      act(() => vi.advanceTimersByTime(STATE_MARK_DELAY_MS));

      const status = screen.getByRole("status");

      expect(status.textContent).toBe(unfinishedLoopMessage);
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", createLoopPuzzleEnclosingLines(board, [4]), {
        playResult: result,
      });
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));
    });

    test("採点内訳に、速さの点と、点に入らない待った・盤面を戻した回数を示すこと", () => {
      const items = within(screen.getByRole("dialog"))
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items.slice(0, 3)).toEqual([
        "速さ 57 / 100",
        "待った 1回",
        "盤面を戻す 2回",
      ]);
    });
  });
});
