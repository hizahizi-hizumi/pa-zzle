import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { getBridgeLineOffsets } from "@/games/bridges/ui/board/board-geometry";

/** 図の寸法はマス幅を1とする。 */
export type PlankLayout = {
  single: number;
  double: number;
  spacing: number;
  minSeamPitch: number;
};

/** 小さい盤面では、橋1本と2本を形で見分けられるよう板の幅と間隔を広げ、横木が細かい縞にならないよう1枚を長くする。 */
export const plankLayouts = {
  regular: { single: 0.26, double: 0.18, spacing: 0.3, minSeamPitch: 0 },
  compact: { single: 0.3, double: 0.2, spacing: 0.34, minSeamPitch: 0.24 },
} as const satisfies Record<string, PlankLayout>;

/** 橋の縁の線が、板の外へはみ出す太さ。盤面の大きさによらず画面の px でそろう。 */
export const RAIL_OVERHANG_PX = 0.65;

/** スマートフォンの画面での横木1枚の長さ。 */
const SEAM_PITCH_PX = 8.6;

export function getSeamPitch(
  { minSeamPitch }: PlankLayout,
  phoneCell: number,
): number {
  return Math.max(SEAM_PITCH_PX / phoneCell, minSeamPitch);
}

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

/** 盤面の大きさでどちらの寸法になっても収まる、橋の中心から外側の縁まで。 */
export function getWidestFootprintHalfWidth(count: BridgeCount): number {
  return Math.max(
    ...Object.values(plankLayouts).map((layout) =>
      getFootprintHalfWidth(count, layout),
    ),
  );
}
