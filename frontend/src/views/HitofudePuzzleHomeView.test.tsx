import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { hitofudePuzzleCatalogEntry } from "@/app/game-integration/hitofude-puzzle/hitofude-puzzle-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { HitofudePuzzleHomeView } from "@/views/HitofudePuzzleHomeView";

vi.mock(
  "@/app/game-integration/hitofude-puzzle/hitofude-puzzle-catalog-entry",
  async (importOriginal) => {
    const { hitofudePuzzleCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/hitofude-puzzle/hitofude-puzzle-catalog-entry")
      >();
    return {
      hitofudePuzzleCatalogEntry: {
        ...hitofudePuzzleCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return hitofudePuzzleCatalogEntry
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

describe("HitofudePuzzleHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        {
          path: "/puzzles/hitofude-puzzle",
          element: <HitofudePuzzleHomeView />,
        },
        {
          path: "/puzzles/hitofude-puzzle/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/hitofude-puzzle?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/hitofude-puzzle/play/",
      "",
    );

    expect(hitofudePuzzleCatalogEntry.listPoolProblemIds("3")).toContain(
      problemId,
    );
  });
});
