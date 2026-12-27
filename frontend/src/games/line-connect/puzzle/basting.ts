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
 * どの組の線かを決めないまま、線の通る所だけを仮に残す下書きの線。2マス以上続き、向きは持たない。
 * マスを埋めたことには数えず、下書きの線どうしも、線とも、同じマスを通らない。
 */
export type LineConnectBasting = readonly number[];

export type LineConnectBastings = readonly LineConnectBasting[];

/** 下書きの線の握った所。 */
export type LineConnectBastingGrip = {
  line: null;
  /** 引き始めのマスから、握っている端まで。空いたマスから引き始めたときは、そのマスだけ。 */
  path: readonly number[];
  /** 握ったときの `path`。 */
  gripped: readonly number[];
  /** 握っていない下書きの線。途中を握って分けた残りも含む。 */
  others: LineConnectBastings;
  /** 途中を握ったときの、握ったマスの隣から反対の端まで。 */
  splitTail?: readonly number[];
};

/** 並ぶ順と、どちらの端から並べたかは比べない。 */
export function haveSameLineConnectBastings(
  left: LineConnectBastings,
  right: LineConnectBastings,
): boolean {
  return (
    left.length === right.length &&
    left.every((basting) =>
      right.some(
        (other) =>
          haveSameLineConnectCells(basting, other) ||
          haveSameLineConnectCells(basting, other.toReversed()),
      ),
    )
  );
}

export function findLineConnectBastingAt(
  bastings: LineConnectBastings,
  cell: number,
): LineConnectBasting | null {
  return bastings.find((basting) => basting.includes(cell)) ?? null;
}

/** 端が `cell` の下書きの線を、`cell` から始まる向きで返す。途中のマスなら `null`。 */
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

/**
 * `path` が下書きの線の端から入り、線に沿って先端まで来ているときの、先端より先に残る線。つながっていなければ空。
 * 線から離れれば空に戻るので、途中を横切ったときと同じに、通ったマスだけで線が切れる。
 */
export function findLineConnectJoinedTail(
  bastings: LineConnectBastings,
  path: readonly number[],
): readonly number[] {
  const head = path.at(-1)!;
  const basting = findLineConnectBastingAt(bastings, head);
  if (basting === null) {
    return [];
  }
  for (const oriented of [basting, basting.toReversed()]) {
    const headIndex = oriented.indexOf(head);
    let entryIndex = headIndex;
    let entryPathIndex = path.length - 1;
    while (
      entryIndex > 0 &&
      oriented[entryIndex - 1] === path[entryPathIndex - 1]
    ) {
      entryIndex -= 1;
      entryPathIndex -= 1;
    }
    const passedCells = new Set(path.slice(0, entryPathIndex));
    const entersAtEnd =
      entryIndex === 0 || passedCells.has(oriented[entryIndex - 1]!);
    const ahead = oriented.slice(headIndex + 1);
    const cutIndex = ahead.findIndex((cell) => passedCells.has(cell));
    const tail = cutIndex < 0 ? ahead : ahead.slice(0, cutIndex);
    if (entersAtEnd && tail.length > 0) {
      return tail;
    }
  }
  return [];
}

/** 通られたマスで切れた下書きの線。1マスだけの切れ端は残さない。 */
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

/** 途中を握った下書きの線の、どちらの端の側を握るか。線に沿って動いたら、つながる前の線と同じに、動いた先が続きになる側。離れたら長い側。 */
function gripsStartSide(
  basting: LineConnectBasting,
  index: number,
  toward: number | null,
): boolean {
  // 角を斜めになぞると、線に沿って2つ先のマスへ移る。
  for (const distance of [1, 2]) {
    if (toward !== null && toward === basting[index - distance]) {
      return false;
    }
    if (toward !== null && toward === basting[index + distance]) {
      return true;
    }
  }
  return index >= basting.length - 1 - index;
}

/** `cell` の下書きの線か、空いた `cell` を握る。`toward` は、これから進むマス。 */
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
    splitTail: fromStart ? rest : rest.toReversed(),
  };
}

/** 握っている先端より先に、そのまま続いている線。続きが無ければ空。 */
export function findLineConnectBastingGripTail({
  path,
  gripped,
  others,
  splitTail = [],
}: LineConnectBastingGrip): readonly number[] {
  return haveSameLineConnectCells(path, gripped)
    ? splitTail
    : findLineConnectJoinedTail(others, path);
}

/** 握っている下書きの線を、ほかの下書きの線を通ったマスで切りながら引いた姿。1マスに縮めば残さない。 */
export function drawLineConnectBastingGrip({
  path,
  others,
}: LineConnectBastingGrip): LineConnectBastings {
  const rest = cutLineConnectBastings(others, new Set(path));
  return path.length >= 2 ? [...rest, path] : rest;
}

/** 下書きの線の端をつなげる、線の先端。まだ引いていない側は、丸が先端になる。 */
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
  /** 線の先端に入り、下書きの線がその線の続きになった。 */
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
  const { path } = grip;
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
  return { kind: "extended", path: [...path, cell] };
}
