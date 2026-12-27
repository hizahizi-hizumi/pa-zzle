import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  _private,
  PlayableSkyscrapers,
} from "@/app/game-integration/skyscrapers/PlayableSkyscrapers";
import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { createSkyscrapersResult } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { SKYSCRAPERS_GENERATOR_VERSION } from "@/games/skyscrapers/problem/problem";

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
  renderPlayable(PlayableSkyscrapers, "skyscrapers", {
    difficulty,
    problemId: skyscrapersCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableSkyscrapers", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("7×7 の街を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "ビルディングパズルの盤面" }),
      ).getAllByRole("button", { name: /^\d行\d列 / });

      expect(cells).toHaveLength(49);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("5");
      fireEvent.pointerDown(
        screen.getByRole("button", { name: "その他の操作" }),
        { button: 0, ctrlKey: false },
      );
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getByText("レベル 5")).toBeTruthy();
      expect(within(dialog).getByText(/^7×7 \//)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    buildingCount: 49,
    lightStallCount: 10,
    heavyStallCount: 7,
    crossCheckCount: 2,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: {
      generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
      seed: "5000132",
      conditions: {
        size: 7,
        readingWeightLimit: 24,
        crossCheckRounds: 1,
        clueKeepRatio: 0,
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createSkyscrapersResult(
      {
        elapsedMs: 220_000,
        retractionCount: 1,
        restartCount: 0,
        undoCount: 1,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
