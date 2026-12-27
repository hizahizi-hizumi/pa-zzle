import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { loopPuzzleCatalogEntry } from "@/app/game-integration/loop-puzzle/loop-puzzle-catalog-entry";
import {
  _private,
  PlayableLoopPuzzle,
} from "@/app/game-integration/loop-puzzle/PlayableLoopPuzzle";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createLoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import { LOOP_PUZZLE_GENERATOR_VERSION } from "@/games/loop-puzzle/problem/problem";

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
  renderPlayable(PlayableLoopPuzzle, "loop-puzzle", {
    difficulty,
    problemId: loopPuzzleCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableLoopPuzzle", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("その問題の広さの盤面を持つプレイ画面を表示すること", () => {
      const board = screen.getByRole("group", {
        name: /^ループパズル盤面 (9行7列|10行8列)$/,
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
      expect(within(dialog).getByText(/^[78]行×6列 \//)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    lineCount: 68,
    basicStallCount: 13,
    lookaheadStallCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
      seed: "4000011",
      conditions: {
        columns: 7,
        rows: 9,
        enclosedRatio: 0.65,
        clueRemovalCheck: "two-steps",
        clueRatio: 0.4,
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createLoopPuzzleResult(
      {
        elapsedMs: 220_000,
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
