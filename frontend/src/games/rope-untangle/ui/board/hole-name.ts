import {
  findRopeAtHole,
  type RopeUntangleBoard,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import { findRopeEndBlock } from "@/games/rope-untangle/puzzle/rules";

function getRopeName(id: number): string {
  return `ロープ${id + 1}`;
}

function describeEnd(
  board: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
  hole: number,
): string {
  const block = findRopeEndBlock(board, ropes, hole);
  if (block === null) {
    return "動かせる";
  }
  return block.reason === "pinned"
    ? "留めてある"
    : `上に${block.coveringRopeIds.map(getRopeName).join("・")}`;
}

/** 画面を読み上げる人が、穴ごとに、どのロープの端かと、動かせるかを聞き分けるための名前。 */
export function getHoleName(
  board: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
  hole: number,
): string {
  const rope = findRopeAtHole(ropes, hole);
  const position = `穴${hole + 1}`;
  return rope === null
    ? `${position} 空き`
    : `${position} ${getRopeName(rope.id)}の端 ${describeEnd(board, ropes, hole)}`;
}
