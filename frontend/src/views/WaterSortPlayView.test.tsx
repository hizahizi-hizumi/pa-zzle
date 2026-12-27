import { createProblemId } from "@pa-zzle/shared/problem-id";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { waterSortCatalogEntry } from "@/app/game-integration/water-sort/water-sort-catalog-entry";
import { selectWaterSortProblemForDifficulty } from "@/games/water-sort/problem-selection";
import { testPlayUrl } from "@/testing/play-url";
import { WaterSortPlayView } from "@/views/WaterSortPlayView";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

type PlayRouter = ReturnType<typeof createMemoryRouter>;

function renderRouterAt(path: string): PlayRouter {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/water-sort/play/:problemId",
        element: <WaterSortPlayView />,
      },
    ],
    { initialEntries: [testPlayUrl(waterSortCatalogEntry, path)] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe("WaterSortPlayView", () => {
  describe("問題集にある問題IDで開いた場合", () => {
    const poolProblemId = createProblemId(
      selectWaterSortProblemForDifficulty("1", "game-home-navigation").identity,
    );
    let router: PlayRouter;

    beforeEach(() => {
      router = renderRouterAt(
        `/puzzles/water-sort/play/1?problem=${poolProblemId}`,
      );
    });

    test("その問題で始めURLを置き換えないこと", () => {
      const { historyAction, location } = router.state;

      expect(location.pathname).toBe(
        `/puzzles/water-sort/play/${poolProblemId}`,
      );
      expect(location.search).toBe("");
      expect(historyAction).toBe("POP");
    });
  });

  describe("未定義の難易度の場合", () => {
    beforeEach(() => {
      renderRouterAt("/puzzles/water-sort/play/9");
    });

    test("選べない難易度であることを示しゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は遊べません");
      const backLink = screen.getByRole("link", {
        name: "問題選択へ戻る",
      });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/water-sort");
    });
  });
});
