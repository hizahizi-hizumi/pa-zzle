import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { fukumenzanCatalogEntry } from "@/app/game-integration/fukumenzan/fukumenzan-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { FukumenzanHomeView } from "@/views/FukumenzanHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らないので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/fukumenzan/fukumenzan-catalog-entry",
  async (importOriginal) => {
    const { fukumenzanCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/fukumenzan/fukumenzan-catalog-entry")
      >();
    return {
      fukumenzanCatalogEntry: {
        ...fukumenzanCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return fukumenzanCatalogEntry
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
describe("FukumenzanHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/fukumenzan", element: <FukumenzanHomeView /> },
        {
          path: "/puzzles/fukumenzan/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/fukumenzan?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/fukumenzan/play/",
      "",
    );

    expect(fukumenzanCatalogEntry.listPoolProblemIds("3")).toContain(problemId);
  });
});
