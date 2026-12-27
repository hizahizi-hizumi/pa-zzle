import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  _private,
  PlayableShikaku,
} from "@/app/game-integration/shikaku/PlayableShikaku";
import { shikakuCatalogEntry } from "@/app/game-integration/shikaku/shikaku-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { createShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import { SHIKAKU_GENERATOR_VERSION } from "@/games/shikaku/problem/problem";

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
  renderPlayable(PlayableShikaku, "shikaku", {
    difficulty,
    problemId: shikakuCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableShikaku", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("10×10 の盤面を持つプレイ画面を表示すること", () => {
      const board = screen.getByRole("group", {
        name: "四角に切れ盤面 10行10列",
      });

      expect(board).toBeTruthy();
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
      expect(within(dialog).getByText(/^7行×7列 \//)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    clueCount: 14,
    basicReadingCount: 4,
    oneAheadCount: 1,
    deepLookaheadCount: 0,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: SHIKAKU_GENERATOR_VERSION,
      seed: "4001970",
      conditions: { rows: 10, columns: 10, areaProfile: "large" },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createShikakuResult(
      {
        elapsedMs: 220_000,
        misplacedRectangleCount: 1,
        moveCount: 40,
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
