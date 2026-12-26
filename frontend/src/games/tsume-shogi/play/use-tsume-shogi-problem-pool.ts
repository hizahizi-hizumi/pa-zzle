import { useCallback, useEffect, useState } from "react";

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

  useEffect(() => {
    if (status !== "failed") return;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [status, load]);

  return { status, load };
}

export function usePreloadTsumeShogiProblemPool(): void {
  useEffect(() => {
    // 読み込めなくても知らせず、プレイ画面を開いたときに読み込み直す。
    loadTsumeShogiProblemPool().catch(function ignorePreloadFailure() {});
  }, []);
}
