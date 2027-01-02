import {
  findRopeAtHole,
  listEmptyHoles,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { findRopeEndBlock } from "@/games/rope-untangle/puzzle/rules";

/** 端を空いた穴へ動かし、そのロープをいちばん上に乗せる。動かせなければ `null`。 */
export function moveRopeEnd(
  board: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
  fromHole: number,
  toHole: number,
): RopeUntangleRopes | null {
  const rope = findRopeAtHole(ropes, fromHole);
  if (
    rope === null ||
    findRopeEndBlock(board, ropes, fromHole) !== null ||
    !listEmptyHoles(board, ropes).includes(toHole)
  ) {
    return null;
  }
  const [first, second] = rope.holes;
  return [
    ...ropes.filter(({ id }) => id !== rope.id),
    {
      ...rope,
      holes: first === fromHole ? [toHole, second] : [first, toHole],
    },
  ];
}
