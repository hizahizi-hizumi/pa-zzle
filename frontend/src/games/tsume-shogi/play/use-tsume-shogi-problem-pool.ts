import { useCallback, useEffect, useLayoutEffect, useState } from "react";

import {
  isTsumeShogiProblemPoolLoaded,
  loadTsumeShogiProblemPool,
} from "@/games/tsume-shogi/problem/problem-pool";

export type TsumeShogiProblemPoolStatus = "loading" | "loaded" | "failed";

type TsumeShogiProblemPoolLoading = {
  status: TsumeShogiProblemPoolStatus;
  load: () => Promise<TsumeShogiProblemPoolStatus>;
};

export function useTsumeShogiProblemPool(): TsumeShogiProblemPoolLoading {
  const [status, setStatus] = useState<TsumeShogiProblemPoolStatus>(() =>
    isTsumeShogiProblemPoolLoaded() ? "loaded" : "loading",
  );

  const load = useCallback(async () => {
    setStatus("loading");
    const loaded = await loadTsumeShogiProblemPool().then(
      () => "loaded" as const,
      () => "failed" as const,
    );
    setStatus(loaded);
    return loaded;
  }, []);

  useEffect(() => {
    if (!isTsumeShogiProblemPoolLoaded()) void load();
  }, [load]);

  // 読み込めなかったと出してから通信の復帰を待ち始めるまでに間があると、その間の復帰を逃す。
  useLayoutEffect(() => {
    if (status !== "failed") return;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [status, load]);

  return { status, load };
}
