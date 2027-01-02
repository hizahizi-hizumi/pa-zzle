import {
  hasPeg,
  listNextPositions,
  listPegHoles,
  type PegPosition,
  pegLines,
  toPegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import { findPegSolitaireHole } from "@/games/peg-solitaire/puzzle/board";
import { pegSolitaireCrossBoard } from "@/games/peg-solitaire/puzzle/cross-board";

const { holes } = pegSolitaireCrossBoard;

/** 2つの量を、前の量を先に比べる1つの数にまとめる。後の量は、穴どうしの距離が8までなので、13個のペグでも 78 × 8 を超えない。 */
const SECONDARY_SCALE = 1000;

/** 1つの穴の周り8つの穴。 */
const surroundingHoles = holes.map(({ row, column }, holeIndex) =>
  holes.flatMap((hole, index) =>
    index !== holeIndex &&
    Math.abs(hole.row - row) <= 1 &&
    Math.abs(hole.column - column) <= 1
      ? [index]
      : [],
  ),
);

const surroundingMasks = surroundingHoles.map((surrounding) => ({
  low: toPegPosition(surrounding) | 0,
  hasLast: surrounding.includes(holes.length - 1),
}));

/** 縦と横の差の和。 */
export const holeDistances = holes.map(({ row, column }) =>
  holes.map(
    (hole) => Math.abs(hole.row - row) + Math.abs(hole.column - column),
  ),
);

const edgeHoles: ReadonlySet<number> = new Set(
  holes.flatMap(({ row, column }, holeIndex) =>
    [
      { row: row + 1, column },
      { row: row - 1, column },
      { row, column: column + 1 },
      { row, column: column - 1 },
    ].some(
      (neighbor) =>
        findPegSolitaireHole(pegSolitaireCrossBoard, neighbor) === null,
    )
      ? [holeIndex]
      : [],
  ),
);

/** 右か下に隣り合う穴の組。 */
const adjacentHoles = holes.flatMap(({ row, column }, holeIndex) =>
  [
    { row, column: column + 1 },
    { row: row + 1, column },
  ].flatMap((neighbor) => {
    const other = findPegSolitaireHole(pegSolitaireCrossBoard, neighbor);
    return other === null ? [] : [[holeIndex, other] as const];
  }),
);

/** 周り8つの穴にペグが無い、離れたペグの数。 */
function countLonelyPegs(position: PegPosition): number {
  const low = position | 0;
  const hasLast = hasPeg(position, holes.length - 1);
  return listPegHoles(position).filter((holeIndex) => {
    const surrounding = surroundingMasks[holeIndex]!;
    return (low & surrounding.low) === 0 && !(surrounding.hasLast && hasLast);
  }).length;
}

export function sumPegDistances(position: PegPosition): number {
  const pegHoles = listPegHoles(position);
  let sum = 0;
  for (let index = 1; index < pegHoles.length; index += 1) {
    const distances = holeDistances[pegHoles[index]!]!;
    for (let other = 0; other < index; other += 1) {
      sum += distances[pegHoles[other]!]!;
    }
  }
  return sum;
}

/** ペグごとの、最も近いほかのペグまでの距離の和。 */
function sumNearestPegDistances(position: PegPosition): number {
  const pegHoles = listPegHoles(position);
  if (pegHoles.length === 1) {
    return 0;
  }
  return pegHoles.reduce((sum, holeIndex) => {
    const distances = holeDistances[holeIndex]!;
    return (
      sum +
      Math.min(
        ...pegHoles.map((other) =>
          other === holeIndex ? Number.POSITIVE_INFINITY : distances[other]!,
        ),
      )
    );
  }, 0);
}

function measureFrameArea(position: PegPosition): number {
  const pegs = listPegHoles(position).map((holeIndex) => holes[holeIndex]!);
  const rows = pegs.map(({ row }) => row);
  const columns = pegs.map(({ column }) => column);
  return (
    (Math.max(...rows) - Math.min(...rows) + 1) *
    (Math.max(...columns) - Math.min(...columns) + 1)
  );
}

function countAdjacentPairs(position: PegPosition): number {
  return adjacentHoles.filter(
    ([first, second]) => hasPeg(position, first) && hasPeg(position, second),
  ).length;
}

function countEdgePegs(position: PegPosition): number {
  return listPegHoles(position).filter((holeIndex) => edgeHoles.has(holeIndex))
    .length;
}

/** 跳べる先が1つ以上あるペグの数。 */
function countMovablePegs(position: PegPosition): number {
  return new Set(
    pegLines
      .filter(
        ({ from, over, to }) =>
          hasPeg(position, from) &&
          hasPeg(position, over) &&
          !hasPeg(position, to),
      )
      .map(({ from }) => from),
  ).size;
}

/** 跳んだペグが、跳ぶ前に、ほかのペグから離れていた距離の和。 */
function sumJumperDistances(before: PegPosition, after: PegPosition): number {
  const { from } = pegLines.find(
    ({ from, over, to }) => 2 ** to - 2 ** from - 2 ** over === after - before,
  )!;
  return listPegHoles(before).reduce(
    (sum, holeIndex) => sum + holeDistances[from]![holeIndex]!,
    0,
  );
}

/** 跳ぶ前と後の並びから求める、自然さ。小さいほど、先に選びたくなる手とみなす。 */
type ReadingStyle = (before: PegPosition, after: PegPosition) => number;

/**
 * 手の選び方。`natural`（離れたペグを減らし、同じならペグどうしを近づける）を読みの深さの基準にし、ほかは、別の見方をする人だけが
 * 浅く解ける問題を見つけるために使う。
 * - `gather`: ペグどうしを近づける。
 * - `lonely`: 離れたペグだけを減らす。
 * - `nearest`: どのペグも、最も近いペグの近くに置く。同じならペグどうしを近づける。
 * - `frame`: ペグを囲む四角を狭くする。
 * - `pairs`: 隣り合う組を多く残す。
 * - `moves`: 跳べる手を多く残す。
 * - `movers`: 跳べるペグを多く残す。同じならペグどうしを近づける。
 * - `edge`: 端の穴のペグを減らす。
 * - `outer`: ほかのペグから最も離れたペグを跳ばす。
 */
export const readingStyles = {
  natural: (_, after) =>
    countLonelyPegs(after) * SECONDARY_SCALE + sumPegDistances(after),
  gather: (_, after) => sumPegDistances(after),
  lonely: (_, after) => countLonelyPegs(after),
  nearest: (_, after) =>
    sumNearestPegDistances(after) * SECONDARY_SCALE + sumPegDistances(after),
  frame: (_, after) => measureFrameArea(after),
  pairs: (_, after) => -countAdjacentPairs(after),
  moves: (_, after) => -listNextPositions(after).length,
  movers: (_, after) =>
    sumPegDistances(after) - countMovablePegs(after) * SECONDARY_SCALE,
  edge: (_, after) =>
    countEdgePegs(after) * SECONDARY_SCALE + sumPegDistances(after),
  outer: (before, after) => -sumJumperDistances(before, after),
} as const satisfies Record<string, ReadingStyle>;

export type ReadingStyleId = keyof typeof readingStyles;
