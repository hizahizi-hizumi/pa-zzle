import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { PlayableNanpure } from "@/app/game-integration/nanpure/PlayableNanpure";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { selectNanpureProblemForDifficulty } from "@/games/nanpure/problem-selection";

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

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableNanpure, "nanpure", {
    difficulty,
    problemId: createProblemId(
      selectNanpureProblemForDifficulty(difficulty, "nanpure-play-view")
        .identity,
    ),
  });
}

describe("PlayableNanpure", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("9×9 の盤面を持つプレイ画面を表示すること", () => {
      const cells = screen.getAllByRole("button", { name: /^\d行\d列、/ });

      expect(cells).toHaveLength(81);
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

      expect(dialog.textContent).toContain("レベル 4");
      expect(dialog.textContent).toMatch(/np-/);
    });
  });
});
