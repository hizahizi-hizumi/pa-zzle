import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { lightUpCatalogEntry } from "@/app/game-integration/light-up/light-up-catalog-entry";
import {
  _private,
  PlayableLightUp,
} from "@/app/game-integration/light-up/PlayableLightUp";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createLightUpResult } from "@/games/light-up/play/use-light-up-play";
import { LIGHT_UP_GENERATOR_VERSION } from "@/games/light-up/problem/problem";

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
  renderPlayable(PlayableLightUp, "light-up", {
    difficulty,
    problemId: lightUpCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableLightUp", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("10×10 の盤面を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "美術館盤面" }),
      ).getAllByRole("button");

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
      expect(within(dialog).getByText(/^7×7 \//)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    whiteCellCount: 58,
    basicRoundCount: 12,
    singleLookaheadStallCount: 1,
    chainStallCount: 1,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: LIGHT_UP_GENERATOR_VERSION,
      seed: "4001970",
      conditions: {
        size: 10,
        blackDensity: 0.25,
        pointSymmetric: true,
        clueRemovalCheck: "reading",
        clueKeepRatio: 0.3,
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createLightUpResult(
      {
        elapsedMs: 220_000,
        removedBulbCount: 1,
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
