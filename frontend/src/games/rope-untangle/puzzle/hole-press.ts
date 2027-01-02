import {
  findRopeAtHole,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import {
  findRopeEndBlock,
  type RopeUntangleEndBlock,
} from "@/games/rope-untangle/puzzle/rules";

export type RopeUntangleHolePress =
  | { type: "ignored" }
  | { type: "selected" }
  | { type: "deselected" }
  | { type: "blocked"; block: RopeUntangleEndBlock }
  | { type: "move-requested"; fromHole: number };

/** 押した穴が何を意味するか。`selected` と `move-requested` のほかは、どの端も選んでいない状態になる。 */
export function interpretHolePress(
  board: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
  selectedHole: number | null,
  pressedHole: number,
): RopeUntangleHolePress {
  const block = findRopeEndBlock(board, ropes, pressedHole);
  if (block !== null) {
    return { type: "blocked", block };
  }
  if (findRopeAtHole(ropes, pressedHole) !== null) {
    return { type: pressedHole === selectedHole ? "deselected" : "selected" };
  }
  return selectedHole === null
    ? { type: "ignored" }
    : { type: "move-requested", fromHole: selectedHole };
}
