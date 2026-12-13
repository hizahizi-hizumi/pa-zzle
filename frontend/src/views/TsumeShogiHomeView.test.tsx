import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { tsumeShogiCatalogEntry } from "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry";
import type { DifficultyLevel } from "@/games/difficulty";
import { TsumeShogiHomeView } from "@/views/TsumeShogiHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock(
  "@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry",
  async (importOriginal) => {
    const { tsumeShogiCatalogEntry } =
      await importOriginal<
        typeof import("@/app/game-integration/tsume-shogi/tsume-shogi-catalog-entry")
      >();
    return {
      tsumeShogiCatalogEntry: {
        ...tsumeShogiCatalogEntry,
        listPoolProblemIds(difficulty: DifficultyLevel) {
          return tsumeShogiCatalogEntry
            .listPoolProblemIds(difficulty)
            .slice(0, 3);
        },
      },
    };
  },
);

let fetchProblemPool: ReturnType<typeof vi.fn>;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  window.ResizeObserver = vi.fn(function ResizeObserver() {
    return { observe() {}, unobserve() {}, disconnect() {} };
  }) as unknown as typeof ResizeObserver;
  fetchProblemPool = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetchProblemPool);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "ResizeObserver");
});

// 見出し・レベルのカード・戻るリンク・遊び方への移動は GameHomeScreen.test.tsx が確かめるので、ここではこのゲームの問題集とプレイ画面へのつなぎを確かめる。
describe("TsumeShogiHomeView", () => {
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: "/puzzles/tsume-shogi", element: <TsumeShogiHomeView /> },
        {
          path: "/puzzles/tsume-shogi/play/:problemId",
          element: <p>プレイ画面</p>,
        },
      ],
      { initialEntries: ["/puzzles/tsume-shogi?level=3"] },
    );
    render(<RouterProvider router={router} />);
  });

  test("開いたときに問題集の本体を読み込み始めること", () => {
    const requests = fetchProblemPool.mock.calls.length;

    expect(requests).toBe(1);
  });

  test("ランダムに遊ぶを押すと、開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
    fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

    const problemId = router.state.location.pathname.replace(
      "/puzzles/tsume-shogi/play/",
      "",
    );

    expect(tsumeShogiCatalogEntry.listPoolProblemIds("3")).toContain(problemId);
  });
});
