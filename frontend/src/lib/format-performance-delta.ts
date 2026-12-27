import { formatElapsedTime } from "@/lib/format-elapsed-time";

/** 経過時間は1秒未満を切り捨てて表示するので、比べる時間が整数秒のとき、並べて引いた差と合うよう、差も小さいほうの秒へ丸める。 */
export function floorTimeDeltaToSecond(timeDeltaMs: number): number {
  return Math.floor(timeDeltaMs / 1_000) * 1_000;
}

export function formatElapsedTimeDelta(timeDeltaMs: number): string {
  if (timeDeltaMs === 0) {
    return "±00:00";
  }

  const wholeSecondsMs = floorTimeDeltaToSecond(timeDeltaMs);
  const sign = wholeSecondsMs >= 0 ? "+" : "-";
  return `${sign}${formatElapsedTime(Math.abs(wholeSecondsMs))}`;
}

export function formatCountDelta(countDelta: number): string {
  return countDelta === 0 ? "±0" : `${countDelta > 0 ? "+" : ""}${countDelta}`;
}
