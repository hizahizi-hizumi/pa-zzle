import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  _private,
  PlayableHitofudePuzzle,
} from "@/app/game-integration/hitofude-puzzle/PlayableHitofudePuzzle";
import { renderPlayable } from "@/app/game-integration/playable-game.test-support";
import type { DifficultyLevel } from "@/games/difficulty";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import { createHitofudePuzzleResult } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import { generateHitofudePuzzleProblem } from "@/games/hitofude-puzzle/problem/generator";
import { createHitofudePuzzleProblemIdentity } from "@/games/hitofude-puzzle/problem/problem";
import { selectHitofudePuzzleProblemForDifficulty } from "@/games/hitofude-puzzle/problem-selection";
import {
  createHitofudePuzzleSession,
  extendHitofudePuzzleSessionPath,
} from "@/games/hitofude-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";

const internalDiagnostics = vi.hoisted(() => ({ available: false }));
const problemSeed = "hitofude-puzzle-play-view";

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
  window.sessionStorage.clear();
});

function renderPlay(difficulty: DifficultyLevel): void {
  renderPlayable(PlayableHitofudePuzzle, "hitofude-puzzle", {
    difficulty,
    problemId: createProblemId(
      selectHitofudePuzzleProblemForDifficulty(difficulty, problemSeed)
        .identity,
    ),
  });
}

function listCells(): HTMLElement[] {
  return within(
    screen.getByRole("group", {
      name: new RegExp(`^${HITOFUDE_PUZZLE_DISPLAY_NAME}盤面 `),
    }),
  ).getAllByRole("button");
}

const boardWidth = 300;

function getCellCenter(size: number, cell: number) {
  const cellWidth = boardWidth / size;
  return {
    clientX: ((cell % size) + 0.5) * cellWidth,
    clientY: (Math.floor(cell / size) + 0.5) * cellWidth,
  };
}

function dragThrough(size: number, [pressed, ...cells]: readonly number[]) {
  const surface = screen.getByRole("group", {
    name: new RegExp(`^${HITOFUDE_PUZZLE_DISPLAY_NAME}盤面 `),
  });
  const touch = { pointerId: 1, pointerType: "touch", isPrimary: true };
  fireEvent.pointerDown(surface, {
    ...touch,
    ...getCellCenter(size, pressed!),
  });
  for (const cell of cells) {
    fireEvent.pointerMove(surface, { ...touch, ...getCellCenter(size, cell) });
  }
  fireEvent.pointerUp(surface, touch);
}

function openMenu(): void {
  fireEvent.pointerDown(screen.getByRole("button", { name: "その他の操作" }), {
    button: 0,
    ctrlKey: false,
  });
}

describe("PlayableHitofudePuzzle", () => {
  describe("定義済みの難易度の場合", () => {
    const { problem, identity } = selectHitofudePuzzleProblemForDifficulty(
      "1",
      problemSeed,
    );
    const { solution } = generateHitofudePuzzleProblem(identity);

    beforeEach(() => {
      renderPlay("1");
    });

    test("選んだ問題の盤面を示すこと", () => {
      const cells = listCells();

      expect(cells).toHaveLength(problem.size * problem.size);
      expect(cells[problem.start]?.getAttribute("aria-label")).toContain(
        "始点",
      );
    });

    describe("盤面の大きさが決まっている場合", () => {
      beforeEach(() => {
        vi.spyOn(
          screen.getByRole("group", {
            name: new RegExp(`^${HITOFUDE_PUZZLE_DISPLAY_NAME}盤面 `),
          }),
          "getBoundingClientRect",
        ).mockReturnValue(new DOMRect(0, 0, boardWidth, boardWidth));
      });

      test("盤面を指でなぞると、指の通ったマスへ道を延ばすこと", () => {
        dragThrough(problem.size, solution.slice(0, 5));

        const head = listCells().findIndex((cell) =>
          cell.getAttribute("aria-label")?.includes("先端"),
        );

        expect(head).toBe(solution[4]);
      });
    });
  });

  describe("道を1歩引いたプレイを読み戻した場合", () => {
    const { problem, identity, workload } =
      selectHitofudePuzzleProblemForDifficulty("1", problemSeed);
    const { solution } = generateHitofudePuzzleProblem(identity);

    beforeEach(() => {
      const startedAt = Date.now();
      const { session } = extendHitofudePuzzleSessionPath(
        createHitofudePuzzleSession(problem, startedAt),
        solution[1]!,
        startedAt + 1_000,
      );
      savePlayState("hitofude-puzzle", createProblemId(identity), {
        problemIdentity: identity,
        workload,
        session,
        progress: "playing",
        blockedMove: null,
        pathNotice: null,
      });
      renderPlay("1");
    });

    test("待ったを押すと、引いた道を取り消して始点を先端に戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const head = listCells().findIndex((cell) =>
        cell.getAttribute("aria-label")?.includes("先端"),
      );

      expect(head).toBe(problem.start);
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderPlay("3");
      openMenu();
    });

    test("メニューの検証情報から、出題中の問題を分析し直した検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      expect(dialog.getAllByText("レベル 3")).toHaveLength(2);
      expect(dialog.getByText(/^一意（探索 \d+節点）$/)).toBeTruthy();
    });
  });
});

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    openCellCount: 55,
    assumptionCount: 3,
    refutationStepCount: 22,
    longestRefutationLength: 9,
    fatalBranchCount: 12,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: createHitofudePuzzleProblemIdentity(8, 4, 16),
    startedAt: 1_000,
    completedAt: 129_500,
    result: createHitofudePuzzleResult(
      {
        elapsedMs: 128_500,
        backtrackCount: 3,
        retractedCellCount: 20,
        undoCount: 2,
        restartCount: 1,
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
