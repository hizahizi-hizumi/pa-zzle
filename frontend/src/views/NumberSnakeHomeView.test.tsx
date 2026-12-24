import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { numberSnakeCatalogEntry } from "@/app/game-integration/number-snake/number-snake-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { NumberSnakeHomeView } from "@/views/NumberSnakeHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/number-snake/number-snake-catalog-entry",
  async (importOriginal) => {
    const { numberSnakeCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/number-snake/number-snake-catalog-entry")
      >();
    return {
      numberSnakeCatalogEntry: {
        ...numberSnakeCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return numberSnakeCatalogEntry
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
describe("NumberSnakeHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/number-snake", element: <NumberSnakeHomeView /> },
        {
          path: "/puzzles/number-snake/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/number-snake?level=5"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/number-snake/play/",
      "",
    );

    expect(numberSnakeCatalogEntry.listPoolProblemIds("5")).toContain(
      problemId,
    );
  });
});
