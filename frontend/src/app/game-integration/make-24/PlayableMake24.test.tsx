import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { make24CatalogEntry } from "@/app/game-integration/make-24/make-24-catalog-entry";
import {
  _private,
  PlayableMake24,
} from "@/app/game-integration/make-24/PlayableMake24";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createMake24Result } from "@/games/make-24/play/use-make-24-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";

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
  renderPlayable(PlayableMake24, "make-24", {
    difficulty,
    problemId: make24CatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableMake24", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("式と4つの数を持つプレイ画面を表示すること", () => {
      const formula = screen.getByRole("region", { name: "式" });
      const numbers = within(
        screen.getByRole("group", { name: "数" }),
      ).getAllByRole("button");

      expect(formula.textContent).toContain("24");
      expect(numbers).toHaveLength(4);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("2");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 2")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    formStage: 3,
    averageFirstCalculationMisses: 7,
    writtenTokenCount: 9,
  } as const;
  const completed = {
    difficulty: "4",
    problemIdentity: createMake24ProblemIdentity({ numbers: [1, 3, 8, 10] }),
    startedAt: 1_000,
    completedAt: 41_000,
    result: createMake24Result(
      {
        expression: {
          kind: "operation",
          left: {
            kind: "operation",
            left: {
              kind: "operation",
              left: { kind: "number", value: 10 },
              operator: "subtract",
              right: { kind: "number", value: 1 },
            },
            operator: "multiply",
            right: { kind: "number", value: 8 },
          },
          operator: "divide",
          right: { kind: "number", value: 3 },
        },
        elapsedMs: 40_000,
        missedTargetCount: 1,
        restartCount: 0,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
