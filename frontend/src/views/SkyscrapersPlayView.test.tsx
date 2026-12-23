import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";
import { testPlayUrl } from "@/testing/play-url";
import { SkyscrapersPlayView } from "@/views/SkyscrapersPlayView";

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
    <MemoryRouter initialEntries={[testPlayUrl(skyscrapersCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/skyscrapers/play/:problemId"
          element={<SkyscrapersPlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SkyscrapersPlayView", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/skyscrapers/play/5");
    });

    test("7×7 の街を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "ビルディングパズルの盤面" }),
      ).getAllByRole("button", { name: /^\d行\d列 / });

      expect(cells).toHaveLength(49);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/skyscrapers/play/5");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 5")).toBeTruthy();
      expect(within(dialog).getByText(/^7×7 \//)).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/skyscrapers/play/9");
    });

    test("選べない問題であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/skyscrapers");
    });
  });
});
