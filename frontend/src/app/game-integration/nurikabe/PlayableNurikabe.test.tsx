import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayableNurikabe,
} from "@/app/game-integration/nurikabe/PlayableNurikabe";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import { createNurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import { NURIKABE_GENERATOR_VERSION } from "@/games/nurikabe/problem/problem";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "nurikabe-play-view";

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
  renderPlayable(PlayableNurikabe, "nurikabe", {
    difficulty,
    problemId: createProblemId(
      selectNurikabeProblemForDifficulty(difficulty, problemSeed).identity,
    ),
  });
}

describe("PlayableNurikabe", () => {
  describe("定義済みの難易度の場合", () => {
    const { problem } = selectNurikabeProblemForDifficulty("1", problemSeed);

    beforeEach(() => {
      renderPlay("1");
    });

    test("その難易度の問題の盤面を持つプレイ画面を表示すること", () => {
      const cells = within(
        screen.getByRole("group", {
          name: `${NURIKABE_DISPLAY_NAME}盤面 ${problem.height}行${problem.width}列`,
        }),
      ).getAllByRole("button");

      expect(cells).toHaveLength(problem.width * problem.height);
    });
  });

  describe("内部診断を使える環境の場合", () => {
    const { identity } = selectNurikabeProblemForDifficulty("2", problemSeed);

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
      expect(within(dialog).getByText(identity.seed)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = { seaCellCount: 34, roundCount: 10, hardRoundCount: 2 };
  const completed = {
    difficulty: "2",
    problemIdentity: {
      generatorVersion: NURIKABE_GENERATOR_VERSION,
      seed: "..........5.2.........1.........1..1..2.3........",
      conditions: { width: 7, height: 7 },
    },
    startedAt: 1_000,
    completedAt: 131_000,
    result: createNurikabeResult(
      {
        elapsedMs: 130_000,
        seaErasureCount: 2,
        restartCount: 0,
        undoCount: 1,
        strokeCount: 40,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
