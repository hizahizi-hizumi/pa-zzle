import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import {
  createPearlLoopResult,
  type PearlLoopResult,
} from "@/games/pearl-loop/play/use-pearl-loop-play";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { inspectPearlLoopBoard } from "@/games/pearl-loop/puzzle/rules";
import type { PearlLoopInputMode } from "@/games/pearl-loop/puzzle/transitions";
import { PearlLoopPlay } from "@/games/pearl-loop/ui/PearlLoopPlay";
import type { GameProgress } from "@/games/play";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const board = parsePearlLoopBoard(["B..", "..W", "..."]);
const edgeStates = createEmptyPearlLoopEdgeStates(board);

/** 基準時間 01:09 の問題を、その2倍の時間・待った1回・盤面を戻す2回で解いた結果。 */
const result = createPearlLoopResult(
  { elapsedMs: 138_000, restartCount: 2, undoCount: 1 },
  {
    threadCount: 28,
    pearlCount: 10,
    roundCount: 10,
    stallCount: 2,
    lookaheadCount: 0,
  },
);

afterEach(cleanup);

describe("PearlLoopPlay", () => {
  const callbacks = {
    onToggleCrossInput: vi.fn(),
    onCycleEdge: vi.fn(),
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
    {
      playResult = null,
      inputMode = "thread",
    }: {
      playResult?: PearlLoopResult | null;
      inputMode?: PearlLoopInputMode;
    } = {},
  ) {
    render(
      <PearlLoopPlay
        difficulty="1"
        board={board}
        edgeStates={edgeStates}
        boardOrigin="returned"
        boardStatus={inspectPearlLoopBoard(board, edgeStates)}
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
      renderPlay("playing");
    });

    test("表示名と経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "真珠つなぎ" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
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
      renderPlay("playing", { inputMode: "cross" });
    });

    test("オンの姿で見せること", () => {
      const toggle = screen.getByRole("button", { name: "×を付ける" });

      expect(toggle.getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("クリア演出の途中の場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true })),
      );
      renderPlay("clearing", { playResult: result });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("×を付ける切り替えを押せなくすること", () => {
      const toggle = screen.getByRole<HTMLButtonElement>("button", {
        name: "×を付ける",
      });

      expect(toggle.disabled).toBe(true);
    });

    test("画面を押すと演出を飛ばすこと", () => {
      const finishedBefore =
        callbacks.onClearAnimationComplete.mock.calls.length;
      fireEvent.click(screen.getByRole("button", { name: "演出を飛ばす" }));

      expect(finishedBefore).toBe(0);
      expect(callbacks.onClearAnimationComplete).toHaveBeenCalledOnce();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", { playResult: result });
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));
    });

    test("採点内訳に、速さの点と、点に入らない待った・盤面を戻した回数を示すこと", () => {
      const items = within(screen.getByRole("dialog"))
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items.slice(0, 3)).toEqual([
        "速さ 50 / 100",
        "待った 1回",
        "盤面を戻す 2回",
      ]);
    });
  });
});
