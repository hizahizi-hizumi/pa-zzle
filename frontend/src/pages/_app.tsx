import { Outlet, type UIMatch, useLocation, useMatches } from "react-router";

// biome-ignore lint/style/noRestrictedImports: _app is the router root layout and hides the routes of games missing from the catalog.
import { findGameCatalogEntry } from "@/app/game-integration/game-catalog";
// biome-ignore lint/style/noRestrictedImports: _app is the router root layout and composes the application shell.
import { AppShell } from "@/app/shell/AppShell";
import { NotFoundView } from "@/views/NotFoundView";

export { AppErrorView as Catch } from "@/views/AppErrorView";

// generouted は 404.tsx を `path: "*"` のフォールバックルートとして登録するため、スプラットの一致で判定する。
function isNotFoundMatch(match: UIMatch | undefined): boolean {
  return match?.params["*"] !== undefined;
}

// generouted はページを持たないディレクトリ（`puzzles/[game]` など）にも ID の無いルートを作り、React Router が数字の ID を振る。

// 判定は React Router が ID の無いルートへ振る ID の形（位置の番号を `-` でつないだもの）に依るので、その形を変える React Router の更新で壊れる。
function isPagelessMatch(match: UIMatch | undefined): boolean {
  return match !== undefined && /^\d+(-\d+)*$/.test(match.id);
}

// ゲームのホームとプレイ画面はゲームごとにルートがあり、ルートの ID だけがゲームを表す。遊び方・チュートリアル・成績・結果は全ゲームで1つのルートを使い、params がゲームを表す。
function findMatchedGameId(match: UIMatch | undefined): string | undefined {
  const segment = /^puzzles\/([^/]+)\//.exec(match?.id ?? "")?.[1];
  return segment === "[game]" ? match?.params.game : segment;
}

function isUnavailableGameMatch(match: UIMatch | undefined): boolean {
  const gameId = findMatchedGameId(match);
  return gameId !== undefined && findGameCatalogEntry(gameId) === undefined;
}

function isViewportRoute(match: UIMatch | undefined): boolean {
  return match?.id !== undefined && /^puzzles\/[^/]+\/index$/.test(match.id);
}

export default function AppPage() {
  const location = useLocation();
  const matches = useMatches();
  const match = matches.at(-1);
  const showsNotFound = isPagelessMatch(match) || isUnavailableGameMatch(match);
  const contentLayout =
    isNotFoundMatch(match) || showsNotFound
      ? "fill"
      : isViewportRoute(match)
        ? "viewport"
        : location.pathname === "/"
          ? "full"
          : "contained";

  return (
    <AppShell contentLayout={contentLayout}>
      {showsNotFound ? <NotFoundView /> : <Outlet />}
    </AppShell>
  );
}
