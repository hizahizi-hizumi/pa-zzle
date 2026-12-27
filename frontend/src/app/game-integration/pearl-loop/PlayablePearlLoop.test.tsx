import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayablePearlLoop,
} from "@/app/game-integration/pearl-loop/PlayablePearlLoop";
import { pearlLoopCatalogEntry } from "@/app/game-integration/pearl-loop/pearl-loop-catalog-entry";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { createPearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { PEARL_LOOP_GENERATOR_VERSION } from "@/games/pearl-loop/problem/problem";
import {
  listPearlLoopPoolEntries,
  toPearlLoopPooledProblem,
} from "@/games/pearl-loop/problem/problem-pool";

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
  renderPlayable(PlayablePearlLoop, "pearl-loop", {
    difficulty,
    problemId: pearlLoopCatalogEntry.listPoolProblemIds(difficulty)[0]!,
  });
}

describe("PlayablePearlLoop", () => {
  describe("レベル 5 の問題の場合", () => {
    beforeEach(() => {
      renderPlay("5");
    });

    const [firstEntry] = listPearlLoopPoolEntries("5");

    test("問題集のその問題の盤面を持つプレイ画面を表示すること", () => {
      const { rows, columns } = toPearlLoopPooledProblem(firstEntry!).problem
        .board;

      const board = screen.getByRole("group", {
        name: `真珠つなぎ盤面 ${rows}行${columns}列`,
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
      expect(within(dialog).getByText("8行×7列")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    threadCount: 54,
    pearlCount: 17,
    roundCount: 24,
    stallCount: 6,
    lookaheadCount: 1,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
      seed: "40015027",
      conditions: { columns: 8, rows: 9 },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createPearlLoopResult(
      { elapsedMs: 220_000, restartCount: 0, undoCount: 1 },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
