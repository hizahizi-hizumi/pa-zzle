import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { numberSnakeCatalogEntry } from "@/app/game-integration/number-snake/number-snake-catalog-entry";
import {
  _private,
  PlayableNumberSnake,
} from "@/app/game-integration/number-snake/PlayableNumberSnake";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createNumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import { NUMBER_SNAKE_GENERATOR_VERSION } from "@/games/number-snake/problem/problem";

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
  renderPlayable(PlayableNumberSnake, "number-snake", {
    difficulty,
    problemId: numberSnakeCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayableNumberSnake", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    test("8×8 の盤面を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "ナンバースネーク盤面" }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(64);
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
      expect(within(dialog).getByText(/^6×6 \//)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    hiddenNumberCount: 39,
    cellReadingCount: 1,
    immediateContradictionCount: 3,
    lookaheadCount: 1,
    heldNumberCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: "7",
      conditions: { size: 8, keepRatio: 0.4, hiddenRunLimit: 5 },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createNumberSnakeResult(
      {
        elapsedMs: 220_000,
        correctionCount: 1,
        undoCount: 1,
        restartCount: 0,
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
