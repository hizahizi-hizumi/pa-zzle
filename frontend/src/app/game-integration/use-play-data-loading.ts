import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { LoadableJson } from "@/lib/loadable-json";

export type PlayDataStatus = "loading" | "loaded" | "failed";

/** 遊ぶのに要り、要るときに取りに行くデータ。描画ごとに作り直さない値を渡す。 */
export type LoadablePlayData = Pick<LoadableJson<unknown>, "load" | "isLoaded">;

type PlayDataLoading = {
  status: PlayDataStatus;
  load: () => Promise<PlayDataStatus>;
};

export function usePlayDataLoading(data: LoadablePlayData): PlayDataLoading {
  const [status, setStatus] = useState<PlayDataStatus>(() =>
    data.isLoaded() ? "loaded" : "loading",
  );

  const load = useCallback(async () => {
    setStatus("loading");
    const loaded = await data.load().then(
      () => "loaded" as const,
      () => "failed" as const,
    );
    setStatus(loaded);
    return loaded;
  }, [data]);

  // 始めの描画の後に先読みが終わっていても、読み込み済みへ替える。
  useEffect(() => {
    if (status === "loading") void load();
  }, [status, load]);

  // 読み込めなかったと出してから通信の復帰を待ち始めるまでに間があると、その間の復帰を逃す。
  useLayoutEffect(() => {
    if (status !== "failed") return;
    window.addEventListener("online", load);
    return () => window.removeEventListener("online", load);
  }, [status, load]);

  return { status, load };
}
