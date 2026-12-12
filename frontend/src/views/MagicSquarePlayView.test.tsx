import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { magicSquareCatalogEntry } from "@/app/game-integration/magic-square/magic-square-catalog-entry";
import { listMagicSquarePoolProblemIds } from "@/games/magic-square/problem/problem-pool";
import { testPlayUrl } from "@/testing/play-url";
import { MagicSquarePlayView } from "@/views/MagicSquarePlayView";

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

const [levelOneProblemId] = listMagicSquarePoolProblemIds("1");

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[testPlayUrl(magicSquareCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/magic-square/play/:problemId"
          element={<MagicSquarePlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("MagicSquarePlayView", () => {
  describe("問題集にある問題IDで開いた場合", () => {
    beforeEach(() => {
      renderAt(`/puzzles/magic-square/play/${levelOneProblemId}`);
    });

    test("4×4 の盤面と 1〜16 の数の欄を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "魔方陣の盤面" }),
      ).getAllByRole("button");
      const values = within(
        screen.getByRole("group", { name: "盤面の下に並んだ数" }),
      )
        .getAllByRole("button")
        .filter((button) => /^\d+$/.test(button.textContent ?? ""));

      expect([cells.length, values.length]).toEqual([16, 16]);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt(`/puzzles/magic-square/play/${levelOneProblemId}`);
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("4×4")).toBeTruthy();
    });
  });

  describe("問題集に無い問題IDで開いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/magic-square/play/unknown");
    });

    test("遊べないことを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backHref = screen
        .getByRole("link", { name: "問題選択へ戻る" })
        .getAttribute("href");

      expect(message).toBeTruthy();
      expect(backHref).toBe("/puzzles/magic-square");
    });
  });
});
