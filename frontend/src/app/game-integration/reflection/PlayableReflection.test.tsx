import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import {
  _private,
  PlayableReflection,
} from "@/app/game-integration/reflection/PlayableReflection";
import type { DifficultyLevel } from "@/games/difficulty";
import { REFLECTION_DISPLAY_NAME } from "@/games/reflection/display-name";
import { createReflectionResult } from "@/games/reflection/play/use-reflection-play";
import { createReflectionProblemIdentity } from "@/games/reflection/problem/problem";
import { selectReflectionProblemForDifficulty } from "@/games/reflection/problem-selection";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "reflection-play-view";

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
  renderPlayable(PlayableReflection, "reflection", {
    difficulty,
    problemId: createProblemId(
      selectReflectionProblemForDifficulty(difficulty, problemSeed).identity,
    ),
  });
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

function getBoardCells(): HTMLElement[] {
  return within(
    screen.getByRole("group", { name: `${REFLECTION_DISPLAY_NAME}盤面` }),
  ).getAllByRole("button");
}

describe("PlayableReflection", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderPlay("1");
    });

    test("空の盤面とストックを持つプレイ画面を表示すること", () => {
      const cells = getBoardCells();
      const stock = within(
        screen.getByRole("group", { name: "ストック" }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(25);
      expect(cells.every((cell) => cell.textContent === "")).toBe(true);
      expect(stock.length).toBeGreaterThan(0);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("3");
      openMenu();
    });

    test("メニューの検証情報から出題中の問題の検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = screen.getByRole("dialog", { name: "検証情報" });

      expect(within(dialog).getAllByText("レベル 3")).toHaveLength(2);
      expect(within(dialog).getByText(/^rf-/)).toBeTruthy();
      expect(within(dialog).getByText(/^v4 \/ 3-\d+$/)).toBeTruthy();
      expect(within(dialog).getByText("L3")).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    pieceCount: 11,
    clueCount: 24,
    propagationRoundCount: 15,
    assumptionTestCount: 8,
    trialMoveCount: null,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: createReflectionProblemIdentity(6, 11, 3),
    startedAt: 1_000,
    completedAt: 120_000,
    result: createReflectionResult(
      {
        elapsedMs: 119_000,
        relocationCount: 2,
        restartCount: 0,
        laserCheckCount: 12,
        inputCount: 30,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
