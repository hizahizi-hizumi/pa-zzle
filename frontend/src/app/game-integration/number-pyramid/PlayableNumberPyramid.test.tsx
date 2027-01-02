import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { numberPyramidCatalogEntry } from "@/app/game-integration/number-pyramid/number-pyramid-catalog-entry";
import { PlayableNumberPyramid } from "@/app/game-integration/number-pyramid/PlayableNumberPyramid";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import {
  listNumberPyramidPoolEntries,
  toNumberPyramidPooledProblem,
} from "@/games/number-pyramid/problem/problem-pool";
import { countNumberPyramidCells } from "@/games/number-pyramid/puzzle/board";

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
  const [entry] = listNumberPyramidPoolEntries(difficulty);
  return toNumberPyramidPooledProblem(entry!).identity.conditions;
}

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableNumberPyramid, "number-pyramid", {
    difficulty,
    problemId: numberPyramidCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: "数字ピラミッド盤面" });
}

describe("PlayableNumberPyramid", () => {
  describe("レベル 5 の問題の場合", () => {
    const { baseSize, clueCount } = getFirstConditions("5");

    beforeEach(() => {
      renderPlay("5");
    });

    test("盤の全部のマスと、最初からある数を表示すること", () => {
      const cells = within(getBoard()).getAllByRole("button");
      const clues = within(getBoard()).getAllByRole("button", {
        name: /最初からある数$/,
      });

      expect(cells).toHaveLength(countNumberPyramidCells(baseSize));
      expect(clues).toHaveLength(clueCount);
    });

    test("空いたマスを押すと、数字を押せるようになること", () => {
      const digitPad = screen.getByRole("group", { name: "数字入力" });
      const one = within(digitPad).getByRole<HTMLButtonElement>("button", {
        name: "1",
      });
      const disabledBefore = one.disabled;
      fireEvent.click(
        within(getBoard()).getAllByRole("button", { name: /空き$/ })[0]!,
      );

      const disabledAfter = one.disabled;

      expect([disabledBefore, disabledAfter]).toEqual([true, false]);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { baseSize, clueCount } = getFirstConditions("4");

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
          `下の段 ${baseSize}マス / 最初の数 ${clueCount}個`,
        ),
      ).toBeTruthy();
    });
  });
});
