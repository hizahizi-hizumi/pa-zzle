import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { nurikabeCatalogEntry } from "@/app/game-integration/nurikabe/nurikabe-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { NurikabeHomeView } from "@/views/NurikabeHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/nurikabe/nurikabe-catalog-entry",
  async (importOriginal) => {
    const { nurikabeCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/nurikabe/nurikabe-catalog-entry")
      >();
    return {
      nurikabeCatalogEntry: {
        ...nurikabeCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return nurikabeCatalogEntry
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

describe("NurikabeHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/nurikabe", element: <NurikabeHomeView /> },
        {
          path: "/puzzles/nurikabe/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/nurikabe?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/nurikabe/play/",
      "",
    );

    expect(nurikabeCatalogEntry.listPoolProblemIds("3")).toContain(problemId);
  });
});
