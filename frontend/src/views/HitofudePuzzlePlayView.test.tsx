import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { hitofudePuzzleCatalogEntry } from "@/app/game-integration/hitofude-puzzle/hitofude-puzzle-catalog-entry";
import { HITOFUDE_PUZZLE_DISPLAY_NAME } from "@/games/hitofude-puzzle/display-name";
import { generateHitofudePuzzleProblem } from "@/games/hitofude-puzzle/problem/generator";
import {
  selectHitofudePuzzleProblemById,
  selectHitofudePuzzleProblemForDifficulty,
} from "@/games/hitofude-puzzle/problem-selection";
import {
  createHitofudePuzzleSession,
  extendHitofudePuzzleSessionPath,
} from "@/games/hitofude-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { testPlayUrl } from "@/testing/play-url";
import { HitofudePuzzlePlayView } from "@/views/HitofudePuzzlePlayView";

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

function LocationSearch() {
  return <output aria-label="プレイURL">{useLocation().pathname}</output>;
}

function renderAt(path: string): void {
  render(
    <MemoryRouter
      initialEntries={[
        testPlayUrl(hitofudePuzzleCatalogEntry, path, (difficulty) =>
          createProblemId(
            selectHitofudePuzzleProblemForDifficulty(difficulty, problemSeed)
              .identity,
          ),
        ),
      ]}
    >
      <Routes>
        <Route
          path="/puzzles/hitofude-puzzle/play/:problemId"
          element={
            <>
              <HitofudePuzzlePlayView />
              <LocationSearch />
            </>
          }
        />
        <Route
          path="/puzzles/hitofude-puzzle"
          element={<p>ゲームのホーム画面</p>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function listCells(): HTMLElement[] {
  return within(
    screen.getByRole("group", {
      name: new RegExp(`^${HITOFUDE_PUZZLE_DISPLAY_NAME}盤面 `),
    }),
  ).getAllByRole("button");
}

function tapCell(cell: number): void {
  fireEvent.click(listCells()[cell] as HTMLElement);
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

describe("HitofudePuzzlePlayView", () => {
  describe("定義済みの難易度の場合", () => {
    const { problem, identity } = selectHitofudePuzzleProblemForDifficulty(
      "1",
      problemSeed,
    );
    const { solution } = generateHitofudePuzzleProblem(identity);

    beforeEach(() => {
      renderAt("/puzzles/hitofude-puzzle/play/1");
    });

    test("選んだ問題の盤面と、その問題 ID の URL を示すこと", () => {
      const cells = listCells();
      const search = screen.getByRole("status", { name: "プレイURL" });

      expect(cells).toHaveLength(problem.size * problem.size);
      expect(cells[problem.start]?.getAttribute("aria-label")).toContain(
        "始点",
      );
      expect(search.textContent).toBe(
        `/puzzles/hitofude-puzzle/play/${createProblemId(identity)}`,
      );
    });

    test("先端に隣り合うマスを押すと、そのマスへ道を延ばして先端にすること", () => {
      tapCell(solution[1]!);

      const label = listCells()[solution[1]!]?.getAttribute("aria-label");

      expect(label).toContain("先端");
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
      renderAt("/puzzles/hitofude-puzzle/play/1");
    });

    test("待ったを押すと、引いた道を取り消して始点を先端に戻すこと", () => {
      fireEvent.click(screen.getByRole("button", { name: "待った" }));

      const head = listCells().findIndex((cell) =>
        cell.getAttribute("aria-label")?.includes("先端"),
      );

      expect(head).toBe(problem.start);
    });
  });

  describe("URL の問題 ID で問題を指定した場合", () => {
    const { identity } = selectHitofudePuzzleProblemForDifficulty(
      "5",
      "requested-problem",
    );
    const problemId = createProblemId(identity);
    const requested = selectHitofudePuzzleProblemById("5", problemId)!;

    beforeEach(() => {
      renderAt(`/puzzles/hitofude-puzzle/play/5?problem=${problemId}`);
    });

    test("その問題で始めること", () => {
      const cells = listCells();
      const search = screen.getByRole("status", { name: "プレイURL" });

      expect(cells).toHaveLength(requested.problem.size ** 2);
      expect(
        cells[requested.problem.start]?.getAttribute("aria-label"),
      ).toContain("始点");
      expect(search.textContent).toBe(
        `/puzzles/hitofude-puzzle/play/${problemId}`,
      );
    });
  });

  describe("内部診断を使えるビルドの場合", () => {
    beforeEach(() => {
      internalDiagnostics.available = true;
      renderAt("/puzzles/hitofude-puzzle/play/3");
      openMenu();
    });

    test("メニューの検証情報から、出題中の問題を分析し直した検証情報を開けること", () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "検証情報" }));

      const dialog = within(screen.getByRole("dialog", { name: "検証情報" }));

      // 出題した難易度と、分析し直した判定。
      expect(dialog.getAllByText("レベル 3")).toHaveLength(2);
      expect(dialog.getByText(/^一意（探索 \d+節点）$/)).toBeTruthy();
    });
  });

  describe("定義されていない難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/hitofude-puzzle/play/9");
    });

    test("選べないことを示してゲームのホームへ戻れること", () => {
      fireEvent.click(screen.getByRole("link", { name: "問題選択へ戻る" }));

      expect(screen.getByText("ゲームのホーム画面")).toBeTruthy();
    });
  });
});
