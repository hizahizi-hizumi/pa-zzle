import { act, cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { gameCatalog } from "@/app/game-integration/game-catalog";
import { takuzuCatalogEntry } from "@/app/game-integration/takuzu/takuzu-catalog-entry";
import type { TsumeShogiProblemPoolStatus } from "@/games/tsume-shogi/play/use-tsume-shogi-problem-pool";
import { storeTsumeShogiProblemPool } from "@/games/tsume-shogi/problem/problem-pool";
import problemPoolJson from "@/games/tsume-shogi/problem/problem-pool.json";
import { GamePlayView } from "@/views/GamePlayView";

// 詰将棋の問題集の本体は画面を開いたときに読み込むので、ファイルの内容を先に置いておく。
storeTsumeShogiProblemPool(problemPoolJson);

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

const tsumeShogiProblemPool = vi.hoisted(() => ({
  status: "loaded" as TsumeShogiProblemPoolStatus,
}));

vi.mock("@/games/tsume-shogi/play/use-tsume-shogi-problem-pool", () => ({
  useTsumeShogiProblemPool: () => ({
    status: tsumeShogiProblemPool.status,
    load: async () => tsumeShogiProblemPool.status,
  }),
}));

afterEach(() => {
  cleanup();
  tsumeShogiProblemPool.status = "loaded";
  window.localStorage.clear();
  window.sessionStorage.clear();
});

type PlayRouter = ReturnType<typeof createMemoryRouter>;

function renderAt(path: string): PlayRouter {
  const router = createMemoryRouter(
    [{ path: "/puzzles/:game/play/:problemId", element: <GamePlayView /> }],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const games = gameCatalog.map((game) => [game.id, game] as const);

describe("GamePlayView", () => {
  describe.each(games)("%s の問題集にある問題 ID で開いた場合", (id, game) => {
    const path = `/puzzles/${id}/play/${game.listPoolProblemIds("1")[0]}`;
    let router: PlayRouter;

    beforeEach(() => {
      router = renderAt(path);
    });

    test("そのゲームのプレイ画面を、URL を置き換えずに出すこと", () => {
      const heading = screen.getByRole("heading", { name: game.name });
      const { historyAction, location } = router.state;

      expect(heading).toBeTruthy();
      expect(location.pathname).toBe(path);
      expect(historyAction).toBe("POP");
    });
  });

  describe("問題集に無い問題 ID で開いた場合", () => {
    const path = "/puzzles/takuzu/play/invalid";
    let router: PlayRouter;

    beforeEach(() => {
      router = renderAt(path);
    });

    test("別の問題へ置き換えず、開けないことを知らせてゲームのホームへ戻る導線を出すこと", () => {
      const message = screen.getByText("この問題は遊べません");
      const backLink = screen.getByRole("link", { name: "問題選択へ戻る" });

      expect(message).toBeTruthy();
      expect(backLink.getAttribute("href")).toBe("/puzzles/takuzu");
      expect(router.state.location.pathname).toBe(path);
    });
  });

  describe("詰将棋の問題集を読み込んでいる間に、問題集に無い問題 ID で開いた場合", () => {
    beforeEach(() => {
      tsumeShogiProblemPool.status = "loading";
      renderAt("/puzzles/tsume-shogi/play/invalid");
    });

    test("読み込んでいることを出し、開けないことはまだ知らせないこと", () => {
      const loading = screen.getByText("問題を読み込んでいます");
      const unavailable = screen.queryByText("この問題は遊べません");

      expect(loading).toBeTruthy();
      expect(unavailable).toBeNull();
    });
  });

  describe("プレイ中に同じゲームの別の問題へ移った場合", () => {
    const [firstId, secondId] = takuzuCatalogEntry.listPoolProblemIds("1");
    let router: PlayRouter;
    let firstBoard: HTMLElement;

    beforeEach(() => {
      router = renderAt(`/puzzles/takuzu/play/${firstId}`);
      firstBoard = screen.getByRole("group", { name: "バイナリパズル盤面" });
    });

    test("プレイ画面を作り直すこと", async () => {
      await act(() => router.navigate(`/puzzles/takuzu/play/${secondId}`));

      const secondBoard = screen.getByRole("group", {
        name: "バイナリパズル盤面",
      });

      expect(secondBoard).not.toBe(firstBoard);
    });
  });
});
