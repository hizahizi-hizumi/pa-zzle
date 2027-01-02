import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { PlayableTsumeReversi } from "@/app/game-integration/tsume-reversi/PlayableTsumeReversi";
import { tsumeReversiCatalogEntry } from "@/app/game-integration/tsume-reversi/tsume-reversi-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { selectTsumeReversiProblemById } from "@/games/tsume-reversi/problem-selection";
import { getTsumeReversiCellPosition } from "@/games/tsume-reversi/puzzle/board";
import { listTsumeReversiMoves } from "@/games/tsume-reversi/puzzle/rules";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));

vi.mock("@/lib/internal-diagnostics", () => ({
  get internalDiagnosticsAvailable() {
    return internalDiagnostics.available;
  },
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  internalDiagnostics.available = false;
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function selectFirstProblem(difficulty: DifficultyLevel) {
  const [problemId] = tsumeReversiCatalogEntry.listPoolProblemIds(difficulty);
  return {
    problemId: problemId!,
    ...selectTsumeReversiProblemById(difficulty, problemId!)!,
  };
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableTsumeReversi, "tsume-reversi", {
    difficulty,
    problemId: selectFirstProblem(difficulty).problemId,
  });
}

describe("PlayableTsumeReversi", () => {
  describe("レベル 5 の問題の場合", () => {
    const [firstMove] = listTsumeReversiMoves(
      selectFirstProblem("5").problem.initialBoard,
      "black",
    );
    const { row, column } = getTsumeReversiCellPosition(firstMove!.cellIndex);
    const placeableCellName = `${row + 1}行${column + 1}列`;

    beforeEach(() => {
      renderPlay("5");
    });

    test("盤の全部のマスを表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "詰めリバーシ盤面" }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(36);
    });

    test("置けるマスを押すと黒が置かれ、待ったを押せるようになること", () => {
      const cell = screen.getByRole("button", {
        name: `${placeableCellName} 空き`,
      });
      fireEvent.click(cell);

      const undo = screen.getByRole<HTMLButtonElement>("button", {
        name: "待った",
      });

      expect(cell.getAttribute("aria-label")).toBe(`${placeableCellName} 黒`);
      expect(undo.disabled).toBe(false);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { emptyCount } = selectFirstProblem("4").identity.conditions;

    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("4");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 4")).toBeTruthy();
      expect(
        within(dialog).getByText(`空いているマス ${emptyCount}`),
      ).toBeTruthy();
    });
  });
});
