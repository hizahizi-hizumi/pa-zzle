import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import { PlayableRopeUntangle } from "@/app/game-integration/rope-untangle/PlayableRopeUntangle";
import { ropeUntangleCatalogEntry } from "@/app/game-integration/rope-untangle/rope-untangle-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import {
  listRopeUntanglePoolEntries,
  toRopeUntanglePooledProblem,
} from "@/games/rope-untangle/problem/problem-pool";
import { listEmptyHoles } from "@/games/rope-untangle/puzzle/board";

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

function getFirstProblem(difficulty: DifficultyLevel) {
  const [entry] = listRopeUntanglePoolEntries(difficulty);
  return toRopeUntanglePooledProblem(entry!);
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableRopeUntangle, "rope-untangle", {
    difficulty,
    problemId: ropeUntangleCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableRopeUntangle", () => {
  describe("レベル 1 の問題の場合", () => {
    const { board, initialRopes } = getFirstProblem("1").problem;
    const [topEnd] = initialRopes.at(-1)!.holes;
    const [emptyHole] = listEmptyHoles(board, initialRopes);

    function getHole(hole: number): HTMLElement {
      return within(
        screen.getByRole("group", { name: "ロープほどき盤面" }),
      ).getByRole("button", { name: new RegExp(`^穴${hole + 1} `) });
    }

    beforeEach(() => {
      renderPlay("1");
    });

    test("端を押してから空いた穴を押すと、そこへ動かし、手数を1つ増やすこと", () => {
      fireEvent.click(getHole(topEnd));
      fireEvent.click(getHole(emptyHole!));

      const summary = screen.getByRole("heading", {
        name: "ロープほどき",
      }).parentElement;

      expect(getHole(topEnd).getAttribute("aria-label")).toContain("空き");
      expect(summary?.textContent).toContain("手数1");
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { holeCount, ropeCount, pinnedEndCount } =
      getFirstProblem("4").identity.conditions;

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
      expect(
        within(dialog).getByText(
          `穴 ${holeCount} / ロープ ${ropeCount} / 動かせない端 ${pinnedEndCount}`,
        ),
      ).toBeTruthy();
    });
  });
});
