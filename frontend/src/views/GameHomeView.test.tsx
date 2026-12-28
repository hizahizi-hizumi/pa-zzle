import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import {
  findGameCatalogEntry,
  gameCatalog,
} from "@/app/game-integration/game-catalog";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { appTour } from "@/features/app-tour/app-tour";
import type { DifficultyLevel } from "@/games/difficulty";
import { GameHomeView } from "@/views/GameHomeView";

// 画面のつなぎを確かめるのに問題集の全問は要らず、全問の台紙を描くと重いので、各レベルの先頭の数問に絞る。
vi.mock("@/app/game-integration/game-catalog", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("@/app/game-integration/game-catalog")
    >();
  const games = original.gameCatalog.map(
    (game): GameCatalogEntry => ({
      ...game,
      listPoolProblemIds: (difficulty: DifficultyLevel) =>
        game.listPoolProblemIds(difficulty).slice(0, 3),
    }),
  );
  return {
    ...original,
    gameCatalog: games,
    findGameCatalogEntry: (gameId: string) =>
      games.find(({ id }) => id === gameId),
  };
});

let fetchProblemPool: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // 案内を終えた人に見せる画面を確かめる。
  appTour.close();
  Element.prototype.scrollIntoView = vi.fn();
  window.ResizeObserver = vi.fn(function ResizeObserver() {
    return { observe() {}, unobserve() {}, disconnect() {} };
  }) as unknown as typeof ResizeObserver;
  fetchProblemPool = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetchProblemPool);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "ResizeObserver");
});

function renderAt(path: string): ReturnType<typeof createMemoryRouter> {
  const router = createMemoryRouter(
    [
      { path: "/puzzles/:game", element: <GameHomeView /> },
      {
        path: "/puzzles/:game/play/:problemId",
        element: <p>プレイ画面</p>,
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

// 見出し・レベルのカード・戻るリンク・遊び方への移動は GameHomeScreen.test.tsx が確かめるので、ここではゲームの問題集とプレイ画面へのつなぎを確かめる。
describe("GameHomeView", () => {
  describe.each(gameCatalog.map(({ id }) => id))(
    "%s のホームを開いた場合",
    (gameId) => {
      let router: ReturnType<typeof renderAt>;

      beforeEach(() => {
        router = renderAt(`/puzzles/${gameId}?level=3`);
      });

      test("ランダムに遊ぶを押すと、そのゲームの開いているレベルの問題集の問題でプレイ画面へ進むこと", () => {
        fireEvent.click(screen.getByRole("button", { name: "ランダムに遊ぶ" }));

        const [, , game, , problemId] =
          router.state.location.pathname.split("/");

        expect(game).toBe(gameId);
        expect(findGameCatalogEntry(gameId)?.listPoolProblemIds("3")).toContain(
          problemId,
        );
      });
    },
  );

  describe("詰将棋のホームを開いた場合", () => {
    beforeEach(() => {
      renderAt("/puzzles/tsume-shogi");
    });

    test("開いたときに問題集の本体を読み込み始めること", () => {
      const requests = fetchProblemPool.mock.calls.length;

      expect(requests).toBe(1);
    });
  });

  describe("レベルを開いたまま別のゲームのホームへ移った場合", () => {
    let router: ReturnType<typeof renderAt>;

    beforeEach(() => {
      router = renderAt("/puzzles/takuzu");
      fireEvent.mouseDown(screen.getByRole("tab", { name: /^レベル 4/ }), {
        button: 0,
        ctrlKey: false,
      });
    });

    test("移った先のゲームでは、開いていたレベルを引き継がないこと", async () => {
      await act(() => router.navigate("/puzzles/nanpure"));

      const heading = screen.getByRole("heading", { level: 1 });
      const level = screen.getByRole("tab", { selected: true });

      expect(heading.textContent).toBe(findGameCatalogEntry("nanpure")?.name);
      expect(level.textContent).toMatch(/^レベル 1/);
    });
  });
});
