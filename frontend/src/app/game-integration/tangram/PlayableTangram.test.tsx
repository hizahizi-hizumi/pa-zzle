import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { PlayableTangram } from "@/app/game-integration/tangram/PlayableTangram";
import { tangramCatalogEntry } from "@/app/game-integration/tangram/tangram-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";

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

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableTangram, "tangram", {
    difficulty,
    problemId: tangramCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableTangram", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("7枚のピースを、手元に表示すること", () => {
      const pieces = within(
        screen.getByRole("group", { name: "タングラム盤面" }),
      ).getAllByRole("button", { name: /手元$/ });

      expect(pieces).toHaveLength(7);
    });
  });

  describe("内部診断を使える環境の場合", () => {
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
      expect(within(dialog).getByText(/^始めの向き /)).toBeTruthy();
    });
  });
});
