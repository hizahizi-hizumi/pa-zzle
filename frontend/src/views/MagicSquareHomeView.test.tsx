import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { magicSquareCatalogEntry } from "@/app/game-integration/magic-square/magic-square-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { MagicSquareHomeView } from "@/views/MagicSquareHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らないので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/magic-square/magic-square-catalog-entry",
  async (importOriginal) => {
    const { magicSquareCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/magic-square/magic-square-catalog-entry")
      >();
    return {
      magicSquareCatalogEntry: {
        ...magicSquareCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return magicSquareCatalogEntry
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
describe("MagicSquareHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/magic-square", element: <MagicSquareHomeView /> },
        {
          path: "/puzzles/magic-square/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/magic-square?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/magic-square/play/",
      "",
    );

    expect(magicSquareCatalogEntry.listPoolProblemIds("3")).toContain(
      problemId,
    );
  });
});
