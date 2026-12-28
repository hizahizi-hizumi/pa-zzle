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

function getFirstConditions(difficulty: DifficultyLevel) {
  const [entry] = listLightsOffPoolEntries(difficulty);
  return toLightsOffPooledProblem(entry!).identity.conditions;
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableLightsOff, "lights-off", {
    difficulty,
    problemId: lightsOffCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableLightsOff", () => {
  describe("レベル 5 の問題の場合", () => {
    const { size, holeCount } = getFirstConditions("5");

    beforeEach(() => {
      renderPlay("5");
    });

    test("盤から穴を除いた、押せるマスを表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "消灯パズル盤面" }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(size * size - holeCount);
    });

    test("マスを押すと、そのマスの明かりが入れ替わること", () => {
      const cell = screen.getByRole("button", { name: /^1行1列 / });
      const before = cell.getAttribute("aria-label");
      fireEvent.click(cell);

      const after = cell.getAttribute("aria-label");

      expect(after).not.toBe(before);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { size, holeCount, pressCount } = getFirstConditions("4");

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
          `盤面 ${size}×${size} / 穴 ${holeCount} / 押すマス ${pressCount}`,
        ),
      ).toBeTruthy();
    });
  });
});
