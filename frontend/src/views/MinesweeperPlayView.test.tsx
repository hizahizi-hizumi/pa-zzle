import { cleanup, render, screen } from "@testing-library/react";
import {
  createMemoryRouter,
  type InitialEntry,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router";
import { minesweeperCatalogEntry } from "@/app/game-integration/minesweeper/minesweeper-catalog-entry";
import { selectMinesweeperProblemForDifficulty } from "@/games/minesweeper/problem-selection";
import { createProblemId } from "@/games/problem-id";
import { testPlayUrl } from "@/testing/play-url";
import { MinesweeperPlayView } from "@/views/MinesweeperPlayView";

afterEach(() => {
  cleanup();
});

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[testPlayUrl(minesweeperCatalogEntry, path)]}>
      <Routes>
        <Route
          path="/puzzles/minesweeper/play/:problemId"
          element={<MinesweeperPlayView />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

type PlayRouter = ReturnType<typeof createMemoryRouter>;

function renderRouterAt(entry: InitialEntry): PlayRouter {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/minesweeper/play/:problemId",
        element: <MinesweeperPlayView />,
      },
    ],
    {
      initialEntries: [
        typeof entry === "string"
          ? testPlayUrl(minesweeperCatalogEntry, entry)
          : {
              ...entry,
              pathname: testPlayUrl(
                minesweeperCatalogEntry,
                `${entry.pathname ?? ""}${entry.search ?? ""}`,
              ),
              search: "",
            },
      ],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function readProblemId(router: PlayRouter): string | null {
  return router.state.location.pathname.split("/").at(-1) ?? null;
}

describe("MinesweeperPlayView", () => {
  describe("定義済みの難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/minesweeper/play/1");
    });

    test("プレイ画面を表示すること", () => {
      const backButton = screen.getByRole("button", {
        name: "問題選択へ戻る",
      });

      expect(backButton).toBeTruthy();
      expect(screen.queryByText("この問題は現在遊べません")).toBeNull();
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/minesweeper/play/9");
    });

    test("選べない難易度であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は現在遊べません");
      const backLink = screen.getByRole("link", {
        name: "問題選択へ戻る",
      });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/minesweeper");
    });
  });

  describe("問題IDのクエリ", () => {
    const poolProblemId = createProblemId(
      selectMinesweeperProblemForDifficulty("1", "problem-id-query").identity,
    );
    let router: PlayRouter;

    describe("問題集にある問題IDで開いた場合", () => {
      beforeEach(() => {
        router = renderRouterAt(
          `/puzzles/minesweeper/play/1?problem=${poolProblemId}`,
        );
      });

      test("その問題で始めURLを置き換えないこと", () => {
        const problemId = readProblemId(router);

        expect(problemId).toBe(poolProblemId);
        expect(router.state.historyAction).toBe("POP");
      });
    });

    describe("存在しない問題IDで開いた場合", () => {
      beforeEach(() => {
        router = renderRouterAt("/puzzles/minesweeper/play/1?problem=invalid");
      });

      test("別問題へ置き換えず、開けないことを伝えること", () => {
        expect(screen.getByText("この問題は現在遊べません")).toBeTruthy();
        expect(readProblemId(router)).toBe("invalid");
        expect(router.state.historyAction).toBe("POP");
      });
    });
  });
});
