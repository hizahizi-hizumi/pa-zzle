import type { TentsPlacement } from "@/games/tents/puzzle/board";

export type TentsPlacementKey = {
  key: string;
  placement: TentsPlacement;
};

export type TentsArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const tentsPlacementKeys: readonly TentsPlacementKey[] = [
  { key: "Delete", placement: null },
  { key: "Backspace", placement: null },
];

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const tentsArrowKeys: readonly TentsArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];
