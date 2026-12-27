import type { DataRouter } from "react-router";

let homeOriginGameId: string | null = null;

function isHome(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === "";
}

function findGameIdOfPath(pathname: string): string | null {
  return /^\/puzzles\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

/** ブラウザの戻る・進むでホームへ来たときも捉えるため、ルーターの遷移を見る。 */
export function followHomeOrigin(
  router: Pick<DataRouter, "state" | "subscribe">,
): () => void {
  let pathname = router.state.location.pathname;
  return router.subscribe(({ location }) => {
    if (location.pathname === pathname) return;
    homeOriginGameId = isHome(location.pathname)
      ? findGameIdOfPath(pathname)
      : null;
    pathname = location.pathname;
  });
}

export function readHomeOriginGameId(): string | null {
  return homeOriginGameId;
}

function resetForTest(): void {
  homeOriginGameId = null;
}

export const _private = { resetForTest };
