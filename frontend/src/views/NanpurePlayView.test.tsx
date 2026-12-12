import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { nanpureCatalogEntry } from "@/app/game-integration/nanpure/nanpure-catalog-entry";
import { selectNanpureProblemForDifficulty } from "@/games/nanpure/problem-selection";
import { createProblemId } from "@/games/problem-id";
import { testPlayUrl } from "@/testing/play-url";
import { NanpurePlayView } from "@/views/NanpurePlayView";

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
      initialEntries={[
        testPlayUrl(nanpureCatalogEntry, path, (difficulty) =>
          createProblemId(
            selectNanpureProblemForDifficulty(difficulty, "nanpure-play-view")
              .identity,
          ),
        ),
      ]}
    >
      <Routes>
        <Route
          path="/puzzles/nanpure/play/:problemId"
          element={<NanpurePlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("NanpurePlayView", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nanpure/play/5");
    });

    test("9×9 の盤面を持つプレイ画面を表示すること", () => {
      const cells = screen.getAllByRole("button", { name: /^\d行\d列、/ });

      expect(cells).toHaveLength(81);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/nanpure/play/4");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(dialog.textContent).toContain("レベル 4");
      expect(dialog.textContent).toMatch(/np-/);
    });
  });

  const invalidCases = ["9", "normal"] as const;

  describe.each(invalidCases)("未定義の難易度 %s の場合", (difficulty) => {
    beforeEach(() => {
      renderAt(`/puzzles/nanpure/play/${difficulty}`);
    });

    test("選べない難易度であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", {
        name: "問題選択へ戻る",
      });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/nanpure");
    });
  });
});
