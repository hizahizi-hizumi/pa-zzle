import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  createBrowserRouter,
  type DataRouter,
  matchPath,
  type RouteObject,
} from "react-router";
import { createProblemIdSearch } from "@/app/navigation/problem-id-query";

type FindResultProblemId = (
  gameId: string,
  recordId: string,
  locationState: unknown,
) => ProblemId | null;

type LeftProblem = { gameId: string; problemId: ProblemId };

function findLeftProblem(
  { pathname, state }: DataRouter["state"]["location"],
  findResultProblemId: FindResultProblemId,
): LeftProblem | null {
  const play = matchPath("/puzzles/:game/play/:problemId", pathname)?.params;
  if (play?.game && play.problemId) {
    return { gameId: play.game, problemId: play.problemId };
  }
  const result = matchPath("/puzzles/:game/result/:recordId", pathname)?.params;
  if (!result?.game || !result.recordId) return null;
  const problemId = findResultProblemId(result.game, result.recordId, state);
  return problemId === null ? null : { gameId: result.game, problemId };
}

function requestProblemInUrl(problemId: ProblemId): void {
  window.history.replaceState(
    window.history.state,
    "",
    window.location.pathname + createProblemIdSearch(problemId),
  );
}

/**
 * プレイか結果から履歴をたどってゲームのホームへ移るとき、直前まで見ていた問題をその履歴の URL に指定する。
 * プレイ画面の「別の問題」で問題が替わるので、プレイを始めるときに指定しておいても、戻るときの問題と合わない。
 */
export function createAppRouter(
  routes: RouteObject[],
  findResultProblemId: FindResultProblemId,
): DataRouter {
  let router: DataRouter | null = null;
  // ルーターが URL を読んだ後に替えると、替える前の問題を選んだ姿が先に出る。window の popstate は登録した順に届くので、ルーターを作る前に受け始める。
  window.addEventListener("popstate", () => {
    const gameId = matchPath("/puzzles/:game", window.location.pathname)?.params
      .game;
    if (router === null || gameId === undefined) return;
    const left = findLeftProblem(router.state.location, findResultProblemId);
    if (left?.gameId === gameId) requestProblemInUrl(left.problemId);
  });
  router = createBrowserRouter(routes);
  return router;
}
