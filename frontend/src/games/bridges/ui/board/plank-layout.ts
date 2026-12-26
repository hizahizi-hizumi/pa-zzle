import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { getBridgeLineOffsets } from "@/games/bridges/ui/board/board-geometry";

/** 図の寸法はマス幅を1とする。 */
export type PlankLayout = {
  single: number;
  double: number;
  spacing: number;
};

/** 小さい盤面では、橋1本と2本を形で見分けられるよう板の幅と間隔を広げる。 */
export const plankLayouts = {
  regular: { single: 0.26, double: 0.13, spacing: 0.26 },
  compact: { single: 0.28, double: 0.15, spacing: 0.29 },
} as const satisfies Record<string, PlankLayout>;

export function getPlankWidth(count: BridgeCount, layout: PlankLayout): number {
  return count === 2 ? layout.double : layout.single;
}

export function getPlankOffsets(
  count: BridgeCount,
  layout: PlankLayout,
): readonly number[] {
  return getBridgeLineOffsets(count, layout.spacing);
}

export function getFootprintHalfWidth(
  count: BridgeCount,
  layout: PlankLayout,
): number {
  const offsets = getPlankOffsets(count, layout);
  return Math.max(...offsets.map(Math.abs)) + getPlankWidth(count, layout) / 2;
}
