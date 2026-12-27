import type { LightUpPlacement } from "@/games/light-up/puzzle/board";

export type LightUpPlacementKey = {
  key: string;
  placement: LightUpPlacement;
};

export type LightUpArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const lightUpPlacementKeys: readonly LightUpPlacementKey[] = [
  { key: "Delete", placement: null },
  { key: "Backspace", placement: null },
];

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const lightUpArrowKeys: readonly LightUpArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];
