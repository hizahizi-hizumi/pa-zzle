import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { pearlLoopCatalogEntry } from "@/app/game-integration/pearl-loop/pearl-loop-catalog-entry";
import {
  listPearlLoopPoolEntries,
  toPearlLoopPooledProblem,
} from "@/games/pearl-loop/problem/problem-pool";
import { testPlayUrl } from "@/testing/play-url";
import { PearlLoopPlayView } from "@/views/PearlLoopPlayView";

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
    <MemoryRouter initialEntries={[testPlayUrl(pearlLoopCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/pearl-loop/play/:problemId"
          element={<PearlLoopPlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PearlLoopPlayView", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/pearl-loop/play/5");
    });

    const [firstEntry] = listPearlLoopPoolEntries("5");

    test("問題集のその問題の盤面を持つプレイ画面を表示すること", () => {
      const { rows, columns } = toPearlLoopPooledProblem(firstEntry!).problem
        .board;

      const board = screen.getByRole("group", {
        name: `真珠つなぎ盤面 ${rows}行${columns}列`,
      });

      expect(board).toBeTruthy();
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/pearl-loop/play/2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
      expect(within(dialog).getByText("8行×7列")).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/pearl-loop/play/9");
    });

    test("選べない問題であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/pearl-loop");
    });
  });
});
