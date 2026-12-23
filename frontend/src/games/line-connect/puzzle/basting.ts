import {
  areLineConnectCellsAdjacent,
  findLineConnectTerminalLine,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  findLineConnectRoute,
  haveSameLineConnectCells,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";

/**
 * どの組の線かを決めないまま、線の通る所だけを仮に残すしつけ糸。2マス以上続き、向きは持たない。
 * マスを埋めたことには数えず、しつけ糸どうしも、線とも、同じマスを通らない。
 */
export type LineConnectBasting = readonly number[];

export type LineConnectBastings = readonly LineConnectBasting[];

/** しつけ糸の握った所。 */
export type LineConnectBastingGrip = {
  line: null;
  /** 引き始めのマスから、握っている端まで。空いたマスから引き始めたときは、そのマスだけ。 */
  path: readonly number[];
  /** 握ったときの `path`。 */
  gripped: readonly number[];
  /** 握っていないしつけ糸。途中を握って分けた残りも含む。 */
  others: LineConnectBastings;
};

export function haveSameLineConnectBastings(
  left: LineConnectBastings,
  right: LineConnectBastings,
): boolean {
  return (
    left.length === right.length &&
    left.every((basting, index) =>
      haveSameLineConnectCells(basting, right[index]!),
    )
  );
}

export function findLineConnectBastingAt(
  bastings: LineConnectBastings,
  cell: number,
): LineConnectBasting | null {
  return bastings.find((basting) => basting.includes(cell)) ?? null;
}

/** 端が `cell` のしつけ糸を、`cell` から始まる向きで返す。途中のマスなら `null`。 */
export function orientLineConnectBastingFrom(
  bastings: LineConnectBastings,
  cell: number,
): readonly number[] | null {
  const basting = findLineConnectBastingAt(bastings, cell);
  if (basting === null) {
    return null;
  }
  if (basting[0] === cell) {
    return basting;
  }
  return basting.at(-1) === cell ? basting.toReversed() : null;
}

/** 通られたマスで切れたしつけ糸。1マスだけの切れ端は残さない。 */
export function cutLineConnectBastings(
  bastings: LineConnectBastings,
  crossedCells: ReadonlySet<number>,
): LineConnectBastings {
  if (!bastings.flat().some((cell) => crossedCells.has(cell))) {
    return bastings;
  }
  return bastings.flatMap(function cut(basting) {
    if (!basting.some((cell) => crossedCells.has(cell))) {
      return [basting];
    }
    const pieces: number[][] = [[]];
    for (const cell of basting) {
      if (crossedCells.has(cell)) {
        pieces.push([]);
      } else {
        pieces.at(-1)!.push(cell);
      }
    }
    return pieces.filter((piece) => piece.length >= 2);
  });
}

/** 途中を握ったしつけ糸の、どちらの端の側を握るか。糸に沿って動いたら、その向きへ縮む側。離れたら長い側。 */
function gripsStartSide(
  basting: LineConnectBasting,
  index: number,
  toward: number | null,
): boolean {
  // 角を斜めになぞると、糸に沿って2つ先のマスへ移る。
  for (const distance of [1, 2]) {
    if (toward !== null && toward === basting[index - distance]) {
      return true;
    }
    if (toward !== null && toward === basting[index + distance]) {
      return false;
    }
  }
  return index >= basting.length - 1 - index;
}

/** `cell` のしつけ糸か、空いた `cell` を握る。`toward` は、これから進むマス。 */
export function gripLineConnectBasting(
  bastings: LineConnectBastings,
  cell: number,
  toward: number | null,
): LineConnectBastingGrip {
  const basting = findLineConnectBastingAt(bastings, cell);
  if (basting === null) {
    return { line: null, path: [cell], gripped: [cell], others: bastings };
  }
  const index = basting.indexOf(cell);
  const isEnd = index === 0 || index === basting.length - 1;
  const fromStart = isEnd ? index > 0 : gripsStartSide(basting, index, toward);
  const path = fromStart
    ? basting.slice(0, index + 1)
    : basting.slice(index).reverse();
  const rest = fromStart ? basting.slice(index + 1) : basting.slice(0, index);
  return {
    line: null,
    path,
    gripped: path,
    others: [
      ...bastings.filter((other) => other !== basting),
      ...(rest.length >= 2 ? [rest] : []),
    ],
  };
}

/** 握っているしつけ糸を、ほかのしつけ糸を通ったマスで切りながら引いた姿。1マスに縮めば残さない。 */
export function drawLineConnectBastingGrip({
  path,
  others,
}: LineConnectBastingGrip): LineConnectBastings {
  const rest = cutLineConnectBastings(others, new Set(path));
  return path.length >= 2 ? [...rest, path] : rest;
}

/** しつけ糸の端をつなげる、色の糸の先端。まだ引いていない側は、丸が先端になる。 */
export type LineConnectOpenTip = {
  line: number;
  side: 0 | 1;
  path: readonly number[];
  otherPath: readonly number[];
};

export function findLineConnectOpenTip(
  board: LineConnectBoard,
  lines: LineConnectLines,
  cell: number,
): LineConnectOpenTip | null {
  for (const [line, pair] of board.pairs.entries()) {
    if (findLineConnectRoute(board, lines, line) !== null) {
      continue;
    }
    const [first, second] = lines[line]!.map((path, side) =>
      path.length > 0 ? path : [pair[side]!],
    ) as [readonly number[], readonly number[]];
    if (first.at(-1) === cell) {
      return { line, side: 0, path: first, otherPath: second };
    }
    if (second.at(-1) === cell) {
      return { line, side: 1, path: second, otherPath: first };
    }
  }
  return null;
}

export type LineConnectBastingStep =
  | { kind: "extended" | "retracted"; path: readonly number[] }
  /** 色の糸の先端に入り、しつけ糸がその色の糸の続きになった。 */
  | { kind: "joined"; tip: LineConnectOpenTip }
  | {
      kind: "rejected";
      reason: "not-adjacent" | "own-line" | "other-terminal" | "stitched-line";
    };

export function stepLineConnectBastingGrip(
  board: LineConnectBoard,
  lines: LineConnectLines,
  grip: LineConnectBastingGrip,
  cell: number,
): LineConnectBastingStep {
  const { path, others } = grip;
  if (path.at(-2) === cell) {
    return { kind: "retracted", path: path.slice(0, -1) };
  }
  if (!areLineConnectCellsAdjacent(board, path.at(-1)!, cell)) {
    return { kind: "rejected", reason: "not-adjacent" };
  }
  if (path.includes(cell)) {
    return { kind: "rejected", reason: "own-line" };
  }
  const tip = findLineConnectOpenTip(board, lines, cell);
  if (tip !== null) {
    return {
      kind: "joined",
      tip: { ...tip, path: [...tip.path, ...path.toReversed()] },
    };
  }
  if (findLineConnectTerminalLine(board, cell) !== null) {
    return { kind: "rejected", reason: "other-terminal" };
  }
  if (lines.flat(2).includes(cell)) {
    return { kind: "rejected", reason: "stitched-line" };
  }
  const joined = orientLineConnectBastingFrom(
    cutLineConnectBastings(others, new Set(path)),
    cell,
  );
  return { kind: "extended", path: [...path, ...(joined ?? [cell])] };
}
