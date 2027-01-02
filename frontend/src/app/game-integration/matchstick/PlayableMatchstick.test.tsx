import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { matchstickCatalogEntry } from "@/app/game-integration/matchstick/matchstick-catalog-entry";
import { PlayableMatchstick } from "@/app/game-integration/matchstick/PlayableMatchstick";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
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

function listBoardTargets(): HTMLElement[] {
  return within(
    screen.getByRole("group", { name: "マッチ棒パズル盤面" }),
  ).getAllByRole("button");
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableMatchstick, "matchstick", {
    difficulty,
    problemId: matchstickCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableMatchstick", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("棒を押すと、へこんだ場所が選べるようになること", () => {
      fireEvent.click(listBoardTargets()[0]!);

      const places = listBoardTargets().filter((target) =>
        target.getAttribute("aria-label")?.endsWith("へこんだ場所"),
      );

      expect(places.length).toBeGreaterThan(0);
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
      expect(within(dialog).getByText("動かす棒 2本")).toBeTruthy();
    });
  });
});
