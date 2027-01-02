import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { PlayablePipePuzzle } from "@/app/game-integration/pipe-puzzle/PlayablePipePuzzle";
import { pipePuzzleCatalogEntry } from "@/app/game-integration/pipe-puzzle/pipe-puzzle-catalog-entry";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import {
  listPipePuzzlePoolEntries,
  toPipePuzzlePooledProblem,
} from "@/games/pipe-puzzle/problem/problem-pool";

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

function getFirstConditions(difficulty: DifficultyLevel) {
  const [entry] = listPipePuzzlePoolEntries(difficulty);
  return toPipePuzzlePooledProblem(entry!, difficulty).identity.conditions;
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayablePipePuzzle, "pipe-puzzle", {
    difficulty,
    problemId: pipePuzzleCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayablePipePuzzle", () => {
  describe("レベル 5 の問題の場合", () => {
    const { columns, rows } = getFirstConditions("5");

    beforeEach(() => {
      renderPlay("5");
    });

    test("盤の全部のマスを表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "パイプパズル盤面" }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(columns * rows);
    });

    test("マスを押すと、そのパイプの向きが変わること", () => {
      const cell = screen.getByRole("button", { name: /^1行1列 / });
      const before = cell.getAttribute("aria-label");
      fireEvent.click(cell);

      const after = cell.getAttribute("aria-label");

      expect(after).not.toBe(before);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { columns, rows } = getFirstConditions("4");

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
      expect(within(dialog).getByText(`${rows}行×${columns}列`)).toBeTruthy();
    });
  });
});
