import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { lightsOffCatalogEntry } from "@/app/game-integration/lights-off/lights-off-catalog-entry";
import { PlayableLightsOff } from "@/app/game-integration/lights-off/PlayableLightsOff";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import {
  listLightsOffPoolEntries,
  toLightsOffPooledProblem,
} from "@/games/lights-off/problem/problem-pool";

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
  const [entry] = listLightsOffPoolEntries(difficulty);
  return toLightsOffPooledProblem(entry!);
}

function listBoardCells(): HTMLElement[] {
  return within(
    screen.getByRole("group", { name: "ライツアウト盤面" }),
  ).getAllByRole("button");
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableLightsOff, "lights-off", {
    difficulty,
    problemId: lightsOffCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableLightsOff", () => {
  describe("レベル 5 の問題の場合", () => {
    const { size, holeCellIndices } = getFirstProblem("5").problem.board;

    beforeEach(() => {
      renderPlay("5");
    });

    test("盤の、穴を除いた全部のマスを表示すること", () => {
      const cells = listBoardCells();

      expect(holeCellIndices.length).toBeGreaterThan(0);
      expect(cells).toHaveLength(size * size - holeCellIndices.length);
    });

    test("マスを押すと、そのマスの明かりが入れ替わること", () => {
      const cell = listBoardCells()[0]!;
      const before = cell.getAttribute("aria-label");
      fireEvent.click(cell);

      const after = cell.getAttribute("aria-label");

      expect(after).not.toBe(before);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { size, pressCount } = getFirstProblem("4").identity.conditions;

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
          `盤面 ${size}×${size} / 押すマス ${pressCount}`,
        ),
      ).toBeTruthy();
    });
  });
});
