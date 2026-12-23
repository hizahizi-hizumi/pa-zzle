import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import {
  createMake24Result,
  type Make24Result,
} from "@/games/make-24/play/use-make-24-play";
import { createMake24Cards } from "@/games/make-24/puzzle/cards";
import { Make24Play } from "@/games/make-24/ui/Make24Play";
import type { GameProgress } from "@/games/play";

const cards = createMake24Cards([2, 5, 7, 10]);

const result = createMake24Result({
  elapsedMs: 90_000,
  combinationCount: 6,
  undoCount: 2,
  restartCount: 1,
});

afterEach(cleanup);

describe("Make24Play", () => {
  const callbacks = {
    onPressCard: vi.fn(),
    onPressOperator: vi.fn(),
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
    playResult: Make24Result | null = null,
  ) {
    render(
      <Make24Play
        difficulty="1"
        cards={cards}
        selection={null}
        operation={null}
        progress={progress}
        canUndo
        canRestart
        elapsedMs={65_000}
        result={playResult}
        recordFeedback={{ kind: "none" }}
        {...callbacks}
      />,
      // 結果画面はブランドの帯からホームへ戻るリンクを持つので、ルーターの中で描く。
      { wrapper: MemoryRouter },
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
      const header = screen.getByRole("heading", { name: "メイク24" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("札を押したことを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "10" }));

      expect(callbacks.onPressCard).toHaveBeenCalledExactlyOnceWith(3);
    });

    test("待ったボタンで待ったを知らせること", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      expect(callbacks.onUndo).toHaveBeenCalledOnce();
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
        "%s で対応する操作を知らせること",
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

    test("盤面を完成した姿にし、札を押しても知らせないこと", () => {
      const board = screen.getByRole("group", { name: "メイク24盤面" });
      fireEvent.click(within(board).getByRole("button", { name: "10" }));

      expect(board.hasAttribute("data-completed")).toBe(true);
      expect(callbacks.onPressCard).not.toHaveBeenCalled();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("採点内訳に、点に入らない待ったと盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toEqual(
        expect.arrayContaining(["待った 2回", "盤面を戻す 1回"]),
      );
    });
  });
});
