import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { nanpureCatalogEntry } from "@/app/game-integration/nanpure/nanpure-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { NanpureHomeView } from "@/views/NanpureHomeView";

vi.mock(
  "@/app/game-integration/nanpure/nanpure-catalog-entry",
  async (importOriginal) => {
    const { nanpureCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/nanpure/nanpure-catalog-entry")
      >();
    return {
      nanpureCatalogEntry: {
        ...nanpureCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return nanpureCatalogEntry.listPoolProblemIds(difficulty).slice(0, 3);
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

describe("NanpureHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/nanpure", element: <NanpureHomeView /> },
        {
          path: "/puzzles/nanpure/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/nanpure?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/nanpure/play/",
      "",
    );

    expect(nanpureCatalogEntry.listPoolProblemIds("3")).toContain(problemId);
  });
});
