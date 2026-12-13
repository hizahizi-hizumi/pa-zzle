import {
  getWaterSortPourAmount,
  listWaterSortLegalMoves,
} from "@/games/water-sort/puzzle/rules";
import {
  isCompleteWaterSortBottle,
  WATER_SORT_BOTTLE_CAPACITY,
  type WaterSortMove,
  type WaterSortState,
} from "@/games/water-sort/puzzle/state";

export type WaterSortBottleSelection =
  | { type: "source-selected" | "source-deselected"; bottleIndex: number }
  | { type: "invalid"; bottleIndex: number }
  | { type: "pour"; move: WaterSortMove };

export type WaterSortRejection =
  | "empty"
  | "complete"
  | "no-destination"
  | "full"
  | "different-color";

export function listWaterSortSourceRejections(
  state: WaterSortState,
  bottleIndex: number,
): WaterSortRejection[] {
  const bottle = state[bottleIndex] ?? [];
  if (bottle.length === 0) {
    return ["empty"];
  }
  if (isCompleteWaterSortBottle(bottle)) {
    return ["complete"];
  }
  return listWaterSortLegalMoves(state).some(
    (move) => move.sourceBottleIndex === bottleIndex,
  )
    ? []
    : ["no-destination"];
}

/**
 * 注ぎ先へ注げないわけを、当てはまるものすべて返す。注げるなら空。
 * 前提: `move` の注ぐボトルと注ぎ先は違うボトルで、どちらも `state` にある。注ぐボトルに選べるか（1色で満杯か・注げる先があるか）は見ない。
 */
export function listWaterSortPourRejections(
  state: WaterSortState,
  move: WaterSortMove,
): WaterSortRejection[] {
  if (getWaterSortPourAmount(state, move) > 0) {
    return [];
  }
  const source = state[move.sourceBottleIndex] ?? [];
  const destination = state[move.destinationBottleIndex] ?? [];
  const rejections: WaterSortRejection[] = [];
  if (source.length === 0) {
    rejections.push("empty");
  }
  if (destination.length >= WATER_SORT_BOTTLE_CAPACITY) {
    rejections.push("full");
  }
  if (
    source.length > 0 &&
    destination.length > 0 &&
    destination.at(-1) !== source.at(-1)
  ) {
    rejections.push("different-color");
  }
  return rejections;
}

export function selectWaterSortBottle(
  state: WaterSortState,
  sourceBottleIndex: number | null,
  bottleIndex: number,
): WaterSortBottleSelection {
  if (sourceBottleIndex === null) {
    return listWaterSortSourceRejections(state, bottleIndex).length === 0
      ? { type: "source-selected", bottleIndex }
      : { type: "invalid", bottleIndex };
  }
  if (sourceBottleIndex === bottleIndex) {
    return { type: "source-deselected", bottleIndex };
  }
  const move = { sourceBottleIndex, destinationBottleIndex: bottleIndex };
  return getWaterSortPourAmount(state, move) > 0
    ? { type: "pour", move }
    : { type: "invalid", bottleIndex };
}
