import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { make24CatalogEntry } from "@/app/game-integration/make-24/make-24-catalog-entry";
import { testPlayUrl } from "@/testing/play-url";
import { Make24PlayView } from "@/views/Make24PlayView";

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

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[testPlayUrl(make24CatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/make-24/play/:problemId"
          element={<Make24PlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Make24PlayView", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/make-24/play/5");
    });

    test("式と4つの数を持つプレイ画面を表示すること", () => {
      const formula = screen.getByRole("region", { name: "式" });
      const numbers = within(
        screen.getByRole("group", { name: "数" }),
      ).getAllByRole("button");

      expect(formula.textContent).toContain("24");
      expect(numbers).toHaveLength(4);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/make-24/play/2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/make-24/play/9");
    });

    test("選べない問題であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/make-24");
    });
  });
});
