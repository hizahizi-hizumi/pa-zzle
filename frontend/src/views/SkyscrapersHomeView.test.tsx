import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { skyscrapersCatalogEntry } from "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { SkyscrapersHomeView } from "@/views/SkyscrapersHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/skyscrapers/skyscrapers-catalog-entry",
  async (importOriginal) => {
    const { skyscrapersCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/skyscrapers/skyscrapers-catalog-entry")
      >();
    return {
      skyscrapersCatalogEntry: {
        ...skyscrapersCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return skyscrapersCatalogEntry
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
describe("SkyscrapersHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/skyscrapers", element: <SkyscrapersHomeView /> },
        {
          path: "/puzzles/skyscrapers/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/skyscrapers?level=5"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/skyscrapers/play/",
      "",
    );

    expect(skyscrapersCatalogEntry.listPoolProblemIds("5")).toContain(
      problemId,
    );
  });
});
