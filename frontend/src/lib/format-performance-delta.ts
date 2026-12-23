import { formatElapsedTime } from "@/lib/format-elapsed-time";

export function formatElapsedTimeDelta(timeDeltaMs: number): string {
  if (timeDeltaMs === 0) {
    return "±00:00";
  }

  // 経過時間は1秒未満を切り捨てて表示するので、比べる時間が整数秒のとき、並べて引いた差と合うよう、差も小さいほうの秒へ丸める。
  const deltaSeconds = Math.floor(timeDeltaMs / 1_000);
  const sign = deltaSeconds >= 0 ? "+" : "-";
  return `${sign}${formatElapsedTime(Math.abs(deltaSeconds) * 1_000)}`;
}

export function formatCountDelta(countDelta: number): string {
  return countDelta === 0 ? "±0" : `${countDelta > 0 ? "+" : ""}${countDelta}`;
}
