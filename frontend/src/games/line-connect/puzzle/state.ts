import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";

/**
 * 1つの組の、それぞれの丸から引いた線。並びは組の丸と同じ順で、引いていない側は空、引いてある側は丸から2マス以上続く。
 * つながった線は、1つ目の側が相手の丸まで続き、2つ目の側は空になる。
 */
export type LineConnectLine = readonly [readonly number[], readonly number[]];

/** 線の番号の順の線。 */
export type LineConnectLines = readonly LineConnectLine[];

export function createInitialLineConnectLines({
  pairs,
}: Pick<LineConnectBoard, "pairs">): LineConnectLines {
  return pairs.map(() => [[], []]);
}

/** `route` は、組の1つ目の丸から2つ目の丸までの道筋。 */
export function createConnectedLineConnectLine(
  route: readonly number[],
): LineConnectLine {
  return [route, []];
}

/** つながった線の道筋。1つ目の丸から始まる向きで返し、つながっていなければ `null`。 */
export function findLineConnectRoute(
  { pairs }: Pick<LineConnectBoard, "pairs">,
  lines: LineConnectLines,
  line: number,
): readonly number[] | null {
  const [path] = lines[line]!;
  return path.at(-1) === pairs[line]![1] ? path : null;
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

export function haveSameLineConnectLine(
  left: LineConnectLine,
  right: LineConnectLine,
): boolean {
  return (
    haveSameLineConnectCells(left[0], right[0]) &&
    haveSameLineConnectCells(left[1], right[1])
  );
}

export function haveSameLineConnectLines(
  left: LineConnectLines,
  right: LineConnectLines,
): boolean {
  return (
    left.length === right.length &&
    left.every((path, line) => haveSameLineConnectLine(path, right[line]!))
  );
}
