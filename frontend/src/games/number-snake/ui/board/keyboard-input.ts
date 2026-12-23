import type { KeyboardEvent as ReactKeyboardEvent } from "react";

export type NumberSnakeArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const numberSnakeArrowKeys: readonly NumberSnakeArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];

/** 修飾キーを添えた矢印は、ブラウザの操作（Alt+← で戻るなど）に任せる。 */
export function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}
