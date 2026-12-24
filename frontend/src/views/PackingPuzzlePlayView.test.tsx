import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { packingPuzzleCatalogEntry } from "@/app/game-integration/packing-puzzle/packing-puzzle-catalog-entry";
import {
  listPackingPuzzlePoolEntries,
  toPackingPuzzlePooledProblem,
} from "@/games/packing-puzzle/problem/problem-pool";
import { testPlayUrl } from "@/testing/play-url";
import { PackingPuzzlePlayView } from "@/views/PackingPuzzlePlayView";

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
});

function renderAt(path: string): void {
  render(
    <MemoryRouter
      initialEntries={[testPlayUrl(packingPuzzleCatalogEntry, path)]}
    >
      <Routes>
        <Route
          path="/puzzles/packing-puzzle/play/:problemId"
          element={<PackingPuzzlePlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PackingPuzzlePlayView", () => {
  describe("レベル 5 の問題の場合", () => {
    const { workload } = toPackingPuzzlePooledProblem(
      listPackingPuzzlePoolEntries("5")[0]!,
    );

    beforeEach(() => {
      renderAt("/puzzles/packing-puzzle/play/5");
    });

    test("全部のピースを手元に持つプレイ画面を表示すること", () => {
      const pieces = within(
        screen.getByRole("group", { name: "詰め込みパズル盤面" }),
      ).getAllByRole("button", { name: /手元$/ });

      expect(pieces).toHaveLength(workload.pieceCount);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/packing-puzzle/play/2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
      expect(within(dialog).getByText(/^始めの向き /)).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/packing-puzzle/play/9");
    });

    test("選べない問題であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/packing-puzzle");
    });
  });
});
