import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { fleetPuzzleCatalogEntry } from "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { FleetPuzzleHomeView } from "@/views/FleetPuzzleHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry",
  async (importOriginal) => {
    const { fleetPuzzleCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/fleet-puzzle/fleet-puzzle-catalog-entry")
      >();
    return {
      fleetPuzzleCatalogEntry: {
        ...fleetPuzzleCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return fleetPuzzleCatalogEntry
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

// 見出し・レベルのカード・戻るリンク・遊び方への移動は GameHomeScreen.test.tsx が確かめるので、ここではこのゲームの問題集とプレイ画面へのつなぎを確かめる。
describe("FleetPuzzleHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/fleet-puzzle", element: <FleetPuzzleHomeView /> },
        {
          path: "/puzzles/fleet-puzzle/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/fleet-puzzle?level=5"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/fleet-puzzle/play/",
      "",
    );

    expect(fleetPuzzleCatalogEntry.listPoolProblemIds("5")).toContain(
      problemId,
    );
  });
});
