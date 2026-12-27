import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { fleetPuzzleCatalogEntry } from "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry";
import {
  _private,
  PlayableFleetPuzzle,
} from "@/app/game-integration/fleet-puzzle/PlayableFleetPuzzle";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createFleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { FLEET_PUZZLE_GENERATOR_VERSION } from "@/games/fleet-puzzle/problem/problem";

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
  renderPlayable(PlayableFleetPuzzle, "fleet-puzzle", {
    difficulty,
    problemId: fleetPuzzleCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableFleetPuzzle", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("10×10 の盤面を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "戦艦パズル盤面" }),
      ).getAllByRole("button", { name: /^\d+行\d+列 / });

      expect(cells).toHaveLength(100);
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
      expect(within(dialog).getByText("7×7")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    hiddenCellCount: 96,
    stallCount: 2,
    fleetReadingCount: 1,
    lookaheadCount: 0,
    deepLookaheadCount: 0,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: {
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      seed: "5000028",
      conditions: {
        size: 10,
        fleet: "5433222111",
        revealPolicy: "any",
        hardestTier: "placement",
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createFleetPuzzleResult(
      {
        elapsedMs: 220_000,
        retractedShipCount: 1,
        restartCount: 0,
        undoCount: 1,
        inputCount: 40,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
