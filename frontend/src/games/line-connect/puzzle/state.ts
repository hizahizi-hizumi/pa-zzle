import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";

/**
 * 線の番号の順に、引いてある線が通るマスの並び。
 * 引いていない線は空で、引いてある線は組のどちらかの丸から始まり、2マス以上ある。
 */
export type LineConnectLines = readonly (readonly number[])[];

export function createInitialLineConnectLines({
  pairs,
}: Pick<LineConnectBoard, "pairs">): LineConnectLines {
  return pairs.map(() => []);
}

/** `path` が始まる丸の、相手の丸のマス。 */
export function getLineConnectGoalCell(
  { pairs }: Pick<LineConnectBoard, "pairs">,
  line: number,
  path: readonly number[],
): number {
  const [first, second] = pairs[line]!;
  return path[0] === first ? second : first;
}

export function isLineConnectPathConnected(
  board: Pick<LineConnectBoard, "pairs">,
  line: number,
  path: readonly number[],
): boolean {
  return (
    path.length >= 2 &&
    path.at(-1) === getLineConnectGoalCell(board, line, path)
  );
}

export function haveSameLineConnectCells(
  left: readonly number[],
  right: readonly number[],
): boolean {
  return (
    left.length === right.length &&
    left.every((cell, index) => right[index] === cell)
  );
}

export function haveSameLineConnectLines(
  left: LineConnectLines,
  right: LineConnectLines,
): boolean {
  return (
    left.length === right.length &&
    left.every((path, line) => haveSameLineConnectCells(path, right[line]!))
  );
}
