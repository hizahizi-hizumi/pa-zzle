import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { hakoiriMusumeCatalogEntry } from "@/app/game-integration/hakoiri-musume/hakoiri-musume-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { HakoiriMusumeHomeView } from "@/views/HakoiriMusumeHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/hakoiri-musume/hakoiri-musume-catalog-entry",
  async (importOriginal) => {
    const { hakoiriMusumeCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/hakoiri-musume/hakoiri-musume-catalog-entry")
      >();
    return {
      hakoiriMusumeCatalogEntry: {
        ...hakoiriMusumeCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return hakoiriMusumeCatalogEntry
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

describe("HakoiriMusumeHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/hakoiri-musume", element: <HakoiriMusumeHomeView /> },
        {
          path: "/puzzles/hakoiri-musume/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/hakoiri-musume?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/hakoiri-musume/play/",
      "",
    );

    expect(hakoiriMusumeCatalogEntry.listPoolProblemIds("3")).toContain(
      problemId,
    );
  });
});
