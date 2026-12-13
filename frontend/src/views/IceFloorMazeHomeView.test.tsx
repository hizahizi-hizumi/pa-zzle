import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { iceFloorMazeCatalogEntry } from "@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { IceFloorMazeHomeView } from "@/views/IceFloorMazeHomeView";

vi.mock(
  "@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry",
  async (importOriginal) => {
    const { iceFloorMazeCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/ice-floor-maze/ice-floor-maze-catalog-entry")
      >();
    return {
      iceFloorMazeCatalogEntry: {
        ...iceFloorMazeCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return iceFloorMazeCatalogEntry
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

describe("IceFloorMazeHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/ice-floor-maze", element: <IceFloorMazeHomeView /> },
        {
          path: "/puzzles/ice-floor-maze/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/ice-floor-maze?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/ice-floor-maze/play/",
      "",
    );

    expect(iceFloorMazeCatalogEntry.listPoolProblemIds("3")).toContain(
      problemId,
    );
  });
});
