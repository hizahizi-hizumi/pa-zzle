import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";

import {
  createPackingPuzzleResult,
  type PackingPuzzleResult,
} from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { selectPackingPuzzleProblemForDifficulty } from "@/games/packing-puzzle/problem-selection";
import { createInitialPackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { listTrayOrder } from "@/games/packing-puzzle/ui/board/board-geometry";
import { PackingPuzzlePlay } from "@/games/packing-puzzle/ui/PackingPuzzlePlay";
import type { GameProgress } from "@/games/play";

const { problem, workload } = selectPackingPuzzleProblemForDifficulty(
  "1",
  "play",
);
const result = createPackingPuzzleResult(
  { elapsedMs: 120_000, placeCount: 7, returnCount: 2, restartCount: 1 },
  workload,
);

afterEach(cleanup);

describe("PackingPuzzlePlay", () => {
  const callbacks = {
    onTapPiece: vi.fn(),
    onDropPiece: vi.fn(),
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
    playResult: PackingPuzzleResult | null = null,
  ) {
    render(
      <PackingPuzzlePlay
        difficulty="1"
        problem={problem}
        puzzleState={createInitialPackingPuzzleState(problem)}
        operation={null}
        progress={progress}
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

  function getFirstPiece() {
    return within(
      screen.getByRole("group", { name: "詰め込みパズル盤面" }),
    ).getByRole("button", { name: /^ピース1 / });
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("プレイ中の場合", () => {
    beforeEach(() => {
      renderPlay("playing");
    });

    test("表示名と経過時間を見出しに表示すること", () => {
      const header = screen.getByRole("heading", { name: "詰め込みパズル" })
        .parentElement as HTMLElement;

      expect(within(header).getByText("01:05")).toBeTruthy();
    });

    test("盤面のピースを押すと、押したピースを知らせること", () => {
      fireEvent.click(getFirstPiece());

      expect(callbacks.onTapPiece).toHaveBeenCalledWith(
        listTrayOrder(problem.pieces)[0],
      );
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

    test("盤面のピースを押しても知らせないこと", () => {
      fireEvent.click(getFirstPiece());

      expect(callbacks.onTapPiece).not.toHaveBeenCalled();
    });
  });

  describe("結果を受け取るまでの間の場合", () => {
    beforeEach(() => {
      renderPlay("result");
    });

    test("缶の蓋を閉めたままにすること", () => {
      const lid = document.querySelector("[data-tin-lid]");

      expect(lid).toBeTruthy();
    });
  });

  describe("結果の場合", () => {
    beforeEach(() => {
      renderPlay("result", result);
    });

    test("採点内訳に、点に入らない盤面を戻した回数を示すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "採点内訳" }));

      const items = screen
        .getAllByRole("term")
        .map((term) => `${term.textContent} ${term.nextSibling?.textContent}`);

      expect(items).toContain("盤面を戻す 1回");
    });
  });
});
