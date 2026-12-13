import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { bridgesCatalogEntry } from "@/app/game-integration/bridges/bridges-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { BridgesHomeView } from "@/views/BridgesHomeView";

vi.mock(
  "@/app/game-integration/bridges/bridges-catalog-entry",
  async (importOriginal) => {
    const { bridgesCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/bridges/bridges-catalog-entry")
      >();
    return {
      bridgesCatalogEntry: {
        ...bridgesCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return bridgesCatalogEntry.listPoolProblemIds(difficulty).slice(0, 3);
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

describe("BridgesHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/bridges", element: <BridgesHomeView /> },
        {
          path: "/puzzles/bridges/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/bridges?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/bridges/play/",
      "",
    );

    expect(bridgesCatalogEntry.listPoolProblemIds("3")).toContain(problemId);
  });
});
