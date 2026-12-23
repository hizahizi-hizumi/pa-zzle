import { useEffectEvent, useLayoutEffect } from "react";

import type { Make24WorldEvent } from "@/games/make-24/ui/worlds/world-contract";

/** 新しいことが起きた描画の直後に、`run` を1回だけ呼ぶ。返した関数は、次のことが起きる前に呼ばれるので、動きを止めるのに使う。 */
export function useWorldEventEffect(
  event: Make24WorldEvent | null,
  run: (event: Make24WorldEvent) => undefined | (() => void),
): void {
  const runLatest = useEffectEvent(run);
  const eventId = event?.id ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 同じことでもう一度流さないよう、番号の変化だけで呼ぶ
  useLayoutEffect(() => {
    return event ? runLatest(event) : undefined;
  }, [eventId]);
}
