import { cleanup, screen } from "@testing-library/react";
import {
  _private,
  PlayableParkingJam,
} from "@/app/game-integration/parking-jam/PlayableParkingJam";
import { parkingJamCatalogEntry } from "@/app/game-integration/parking-jam/parking-jam-catalog-entry";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createParkingJamResult } from "@/games/parking-jam/play/use-parking-jam-play";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
});

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableParkingJam, "parking-jam", {
    difficulty,
    problemId: parkingJamCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableParkingJam", () => {
  describe("定義済みのレベルの場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("プレイ画面を表示すること", () => {
      const message = screen.queryByText("この問題は遊べません");
      const cars = screen.queryAllByRole("button", { name: /向きの車/ });

      expect(message).toBeNull();
      expect(cars.length).toBeGreaterThan(0);
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const speedReference = { vehicleCount: 14, initialBlockedVehicleCount: 6 };
  const completed = {
    difficulty: "3",
    problemIdentity: {
      generatorVersion: "2",
      seed: "record-seed",
      conditions: {
        width: 8,
        height: 8,
        vehicleCount: 14,
        roadOpeningCount: 4,
        roadOpeningSpan: 2,
        fixedAreaCount: 2,
        fixedAreaLength: 2,
        blockingPlacementProbability: 0,
      },
      generationAttempt: 2,
    },
    startedAt: 1_000,
    completedAt: 91_000,
    result: createParkingJamResult(
      {
        elapsedMs: 90_000,
        moveAttemptCount: 16,
        successfulMoveCount: 15,
        failedMoveCount: 1,
        undoCount: 1,
        restartCount: 0,
      },
      speedReference,
    ),
  } as const;

  test("結果の速さの基準から、はじめに塞がれていた車の数を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.problemFacts).toEqual({
      initialBlockedVehicleCount: 6,
    });
  });
});
