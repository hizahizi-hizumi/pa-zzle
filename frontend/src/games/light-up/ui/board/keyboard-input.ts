import type { LightUpPlacement } from "@/games/light-up/puzzle/board";

/** 盤面のマスへキーボードで直接置くキーと、置くもの。 */
export type LightUpPlacementKey = {
  key: string;
  placement: LightUpPlacement;
};

/** 盤面の中でフォーカスを動かす矢印キーと、動かす向き。 */
export type LightUpArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

/** キーボードで直接置くキー。盤面の入力と遊び方のキーの表が、この並びをそのまま使う。 */
export const lightUpPlacementKeys: readonly LightUpPlacementKey[] = [
  { key: "Delete", placement: null },
  { key: "Backspace", placement: null },
];

/** 矢印キー。盤面の入力と遊び方のキーの表が、この並びをそのまま使う。 */
export const lightUpArrowKeys: readonly LightUpArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];
