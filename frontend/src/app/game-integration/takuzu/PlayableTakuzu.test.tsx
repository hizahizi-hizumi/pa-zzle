import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  _private,
  PlayableTakuzu,
} from "@/app/game-integration/takuzu/PlayableTakuzu";
import type { DifficultyLevel } from "@/games/difficulty";
import { createTakuzuResult } from "@/games/takuzu/play/use-takuzu-play";
import { createTakuzuProblemIdentity } from "@/games/takuzu/problem/problem";
import { selectTakuzuProblemForDifficulty } from "@/games/takuzu/problem-selection";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "takuzu-play-view";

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
  renderPlayable(PlayableTakuzu, "takuzu", {
    difficulty,
    problemId: createProblemId(
      selectTakuzuProblemForDifficulty(difficulty, problemSeed).identity,
    ),
  });
}

describe("PlayableTakuzu", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderPlay("1");
    });

    test("8×8 の盤面を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", { name: "バイナリパズル盤面" }),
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
      expect(within(dialog).getByText(/^tk-/)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    emptyCellCount: 46,
    roundCount: 18,
    lineReadingRoundCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: createTakuzuProblemIdentity("duplicate-avoidance", 2, 160),
    startedAt: 1_000,
    completedAt: 221_000,
    result: createTakuzuResult(
      {
        elapsedMs: 220_000,
        correctionCount: 1,
        restartCount: 0,
        undoCount: 1,
        inputCount: 70,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
