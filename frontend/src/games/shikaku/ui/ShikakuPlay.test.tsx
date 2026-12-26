import {
  cleanup,
  fireEvent,
  render as renderWithoutRouter,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";

import type { GameProgress } from "@/games/play";
import {
  createShikakuResult,
  type ShikakuResult,
} from "@/games/shikaku/play/use-shikaku-play";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import { ShikakuPlay } from "@/games/shikaku/ui/ShikakuPlay";

/** 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。 */
function render(ui: ReactElement) {
  return renderWithoutRouter(ui, { wrapper: MemoryRouter });
}

const board = parseShikakuBoard(["2.", ".2"]);
const result = createShikakuResult(
  {
    elapsedMs: 120_000,
    misplacedRectangleCount: 2,
    moveCount: 14,
    restartCount: 1,
    undoCount: 1,
  },
  {
    clueCount: 10,
    basicReadingCount: 4,
    oneAheadCount: 0,
    deepLookaheadCount: 0,
  },
);

afterEach(cleanup);

describe("ShikakuPlay", () => {
  const callbacks = {
    onDrawRectangle: vi.fn(),
    onRemoveRectangle: vi.fn(),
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
    playResult: ShikakuResult | null = null,
  ) {
    render(
      <ShikakuPlay
        difficulty="1"
        board={board}
        rectangles={[]}
        history={[]}
        operation={null}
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

  function tapBoard() {
    const group = screen.getByRole("group", { name: /盤面/ });
    vi.spyOn(group, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 200, 200),
    );
    fireEvent.pointerDown(group, { isPrimary: true, pointerId: 1 });
    fireEvent.pointerUp(group, { pointerId: 1 });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と経過時間を見出しに表示し、答えを漏らす置き違いを出さないこと", () => {
      const header = screen.getByRole("heading", { name: "四角に切れ" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
      expect(screen.queryByText("置き違い")).toBeNull();
    });

    test("盤面のタップを通知すること", () => {
      tapBoard();

      expect(callbacks.onRemoveRectangle).toHaveBeenCalledOnce();
    });

    test("待ったボタンで待ったを通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
    });

    test("戻るボタンでゲームのホームへの移動を通知すること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(callbacks.onOpenGameHome).toHaveBeenCalledOnce();
      expect(callbacks.onBackToAppHome).not.toHaveBeenCalled();
    });

    describe("メニューを開いた場合", () => {
      beforeEach(() => {
        fireEvent.pointerDown(
          screen.getByRole("button", { name: "その他の操作" }),
          { button: 0, ctrlKey: false },
        );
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
        "%s で対応する操作を通知すること",
        (itemName, callbackName) => {
          fireEvent.click(screen.getByRole("menuitem", { name: itemName }));

          expect(callbacks[callbackName]).toHaveBeenCalledOnce();
        },
      );
    });
  });

  describe("完成演出の間の場合", () => {
    beforeEach(() => {
      renderPlay("clearing", result);
    });

    test("盤面のタップを通知しないこと", () => {
      tapBoard();

      expect(callbacks.onRemoveRectangle).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("結果画面で置き違いを主な成績に示すこと", () => {
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(definitions).toContain("2回");
    });

    test("採点内訳に、点に効く事実だけを示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const terms = screen.getAllByRole("term").map((term) => term.textContent);

      expect(terms).toEqual(
        expect.arrayContaining(["正確さ", "置き違い", "速さ", "基準時間"]),
      );
      expect(terms).not.toContain("待った");
      expect(terms).not.toContain("盤面を戻す");
    });
  });
});
