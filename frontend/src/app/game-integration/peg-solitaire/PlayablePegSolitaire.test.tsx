import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { PlayablePegSolitaire } from "@/app/game-integration/peg-solitaire/PlayablePegSolitaire";
import { pegSolitaireCatalogEntry } from "@/app/game-integration/peg-solitaire/peg-solitaire-catalog-entry";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import {
  listPegSolitairePoolEntries,
  toPegSolitairePooledProblem,
} from "@/games/peg-solitaire/problem/problem-pool";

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

function getFirstConditions(difficulty: DifficultyLevel) {
  const [entry] = listPegSolitairePoolEntries(difficulty);
  return toPegSolitairePooledProblem(entry!).identity.conditions;
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayablePegSolitaire, "peg-solitaire", {
    difficulty,
    problemId: pegSolitaireCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayablePegSolitaire", () => {
  describe("レベル 5 の問題の場合", () => {
    const { pegCount } = getFirstConditions("5");

    beforeEach(() => {
      renderPlay("5");
    });

    test("十字の33穴の盤に、問題のペグを並べること", () => {
      const board = within(
        screen.getByRole("group", { name: "ペグソリティア盤面" }),
      );

      const holes = board.getAllByRole("button");
      const pegs = board.getAllByRole("button", { name: /ペグ$/ });

      expect(holes).toHaveLength(33);
      expect(pegs).toHaveLength(pegCount);
    });

    test("ペグを押すと、そのペグを選ぶこと", () => {
      const [peg] = screen.getAllByRole("button", { name: /列 ペグ$/ });
      fireEvent.click(peg!);

      const selected = peg!.getAttribute("aria-pressed");

      expect(selected).toBe("true");
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { pegCount } = getFirstConditions("4");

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
      expect(within(dialog).getByText(`ペグ ${pegCount}個`)).toBeTruthy();
    });
  });
});
