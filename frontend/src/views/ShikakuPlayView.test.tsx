import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { shikakuCatalogEntry } from "@/app/game-integration/shikaku/shikaku-catalog-entry";
import { testPlayUrl } from "@/testing/play-url";
import { ShikakuPlayView } from "@/views/ShikakuPlayView";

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
    <MemoryRouter initialEntries={[testPlayUrl(shikakuCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/shikaku/play/:problemId"
          element={<ShikakuPlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ShikakuPlayView", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/shikaku/play/5");
    });

    test("10×10 の盤面を持つプレイ画面を表示すること", () => {
      const board = screen.getByRole("group", {
        name: "四角に切れ盤面 10行10列",
      });

      expect(board).toBeTruthy();
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/shikaku/play/2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
      expect(within(dialog).getByText(/^7行×7列 \//)).toBeTruthy();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/shikaku/play/9");
    });

    test("選べない問題であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/shikaku");
    });
  });
});
