import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayablePackingPuzzle,
} from "@/app/game-integration/packing-puzzle/PlayablePackingPuzzle";
import { packingPuzzleCatalogEntry } from "@/app/game-integration/packing-puzzle/packing-puzzle-catalog-entry";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createPackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import {
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  listPackingPuzzlePoolEntries,
  toPackingPuzzlePooledProblem,
} from "@/games/packing-puzzle/problem/problem-pool";
import { measurePackingPuzzleHandlingWorkload } from "@/games/packing-puzzle/problem/workload";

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
  renderPlayable(PlayablePackingPuzzle, "packing-puzzle", {
    difficulty,
    problemId: packingPuzzleCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayablePackingPuzzle", () => {
  describe("レベル 5 の問題の場合", () => {
    const { workload } = toPackingPuzzlePooledProblem(
      listPackingPuzzlePoolEntries("5")[0]!,
    );

    beforeEach(() => {
      renderPlay("5");
    });

    test("全部のピースを手元に持つプレイ画面を表示すること", () => {
      const pieces = within(
        screen.getByRole("group", { name: "詰め込みパズル盤面" }),
      ).getAllByRole("button", { name: /手元$/ });

      expect(pieces).toHaveLength(workload.pieceCount);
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
      expect(within(dialog).getByText(/^始めの向き /)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const problemIdentity: PackingPuzzleProblemIdentity = {
    generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
    seed: "AAAB#/AABBB/DD##C/DDCCC",
    conditions: { initialRotations: [3, 2, 1, 0] },
  };
  const workload = {
    ...measurePackingPuzzleHandlingWorkload(problemIdentity),
    lookaheadStepCount: 0,
    imaginedPlacementCount: 0,
  };
  const completed = {
    difficulty: "1",
    problemIdentity,
    startedAt: 1_000,
    completedAt: 61_000,
    result: createPackingPuzzleResult(
      { elapsedMs: 60_000, placeCount: 4, returnCount: 0, restartCount: 0 },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
