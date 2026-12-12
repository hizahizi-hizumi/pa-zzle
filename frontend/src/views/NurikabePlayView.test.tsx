import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";

import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";
import { readPlayRecords } from "@/features/records/storage";
import { solveNurikabeLikeHuman } from "@/games/nurikabe/problem/generation/human-solver";
import {
  listNurikabePoolEntries,
  toNurikabePooledProblem,
} from "@/games/nurikabe/problem/problem-pool";
import { testPlayUrl } from "@/testing/play-url";
import { NurikabePlayView } from "@/views/NurikabePlayView";
import { PlayResultView } from "@/views/PlayResultView";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

/** レベル1 を開くと遊ぶ、問題集の先頭の問題と、その答えの海。 */
const { problem } = toNurikabePooledProblem(listNurikabePoolEntries("1")[0]!);
const answerSeaCells = solveNurikabeLikeHuman(problem).cells.flatMap(
  (cell, cellIndex) => (cell === "sea" ? [cellIndex] : []),
);
const firstBlankCell = problem.clues.findIndex((clue) => clue === null);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[testPlayUrl(nurikabeCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/nurikabe/play/:problemId"
          element={<NurikabePlayView />}
        />
        <Route path="/puzzles/nurikabe" element={<p>ゲームのホーム画面</p>} />
        <Route
          path="/puzzles/:game/result/:recordId"
          element={<PlayResultView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

// マスは押しても同じ DOM ノードのまま残るので、一連の操作の間は一度引いた盤面のマスを押し続ける。
function boardCells(): HTMLElement[] {
  return within(
    screen.getByRole("group", {
      name: `ぬりかべ盤面 ${problem.height}行${problem.width}列`,
    }),
  ).getAllByRole("button");
}

describe("NurikabePlayView", () => {
  describe("レベル 1 の問題の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nurikabe/play/1");
    });

    test("問題集の先頭の問題の盤面を持つプレイ画面を表示すること", () => {
      const cells = boardCells();

      expect(cells).toHaveLength(problem.width * problem.height);
    });

    test("戻るボタンでゲームのホーム画面へ移ること", () => {
      fireEvent.click(screen.getByRole("button", { name: "問題選択へ戻る" }));

      expect(screen.getByText("ゲームのホーム画面")).toBeTruthy();
    });
  });

  describe("問題集に無い問題 ID の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nurikabe/play/unknown");
    });

    test("遊べないことを知らせること", () => {
      const notice = screen.getByText("この問題は現在遊べません");

      expect(notice).toBeTruthy();
    });
  });

  describe("海を1マス塗って消してから解いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/nurikabe/play/1");
      const cells = boardCells();
      fireEvent.click(cells[firstBlankCell] as HTMLElement);
      fireEvent.click(screen.getByRole("button", { name: "待った" }));
      for (const cellIndex of answerSeaCells) {
        fireEvent.click(cells[cellIndex] as HTMLElement);
      }
    });

    test("結果画面で消した海のマスの数を示すこと", () => {
      const heading = screen.getByRole("heading", { name: "プレイ結果" });
      const definitions = screen
        .getAllByRole("definition")
        .map((definition) => definition.textContent);

      expect(heading).toBeTruthy();
      expect(definitions).toContain("1マス");
    });

    test("遊んだ問題とプレイの事実を記録へ保存すること", () => {
      const records = readPlayRecords();

      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        gameId: "nurikabe",
        payload: {
          difficulty: "1",
          performance: {
            seaErasureCount: 1,
            undoCount: 1,
            restartCount: 0,
            strokeCount: answerSeaCells.length + 1,
          },
        },
      });
    });
  });
});
