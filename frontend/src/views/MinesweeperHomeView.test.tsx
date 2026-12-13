import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { minesweeperCatalogEntry } from "@/app/game-integration/minesweeper/minesweeper-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { MinesweeperHomeView } from "@/views/MinesweeperHomeView";

vi.mock(
  "@/app/game-integration/minesweeper/minesweeper-catalog-entry",
  async (importOriginal) => {
    const { minesweeperCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/minesweeper/minesweeper-catalog-entry")
      >();
    return {
      minesweeperCatalogEntry: {
        ...minesweeperCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return minesweeperCatalogEntry
            .listPoolProblemIds(difficulty)
            .slice(0, 3);
        },
      },
    };
  },
);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.ResizeObserver = vi.fn(function ResizeObserver() {
    return { observe() {}, unobserve() {}, disconnect() {} };
  }) as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "ResizeObserver");
});

describe("MinesweeperHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/minesweeper", element: <MinesweeperHomeView /> },
        {
          path: "/puzzles/minesweeper/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/minesweeper?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/minesweeper/play/",
      "",
    );

    expect(minesweeperCatalogEntry.listPoolProblemIds("3")).toContain(
      problemId,
    );
  });
});
