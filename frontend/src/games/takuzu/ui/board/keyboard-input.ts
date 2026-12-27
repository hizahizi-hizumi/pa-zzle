import type { TakuzuCell } from "@/games/takuzu/puzzle/board";

export type TakuzuPlacementKey = {
  key: string;
  cell: TakuzuCell;
};

export type TakuzuArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

export const takuzuPlacementKeys: readonly TakuzuPlacementKey[] = [
  { key: "0", cell: "a" },
  { key: "1", cell: "b" },
  { key: "Delete", cell: null },
  { key: "Backspace", cell: null },
];

export const takuzuArrowKeys: readonly TakuzuArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];
