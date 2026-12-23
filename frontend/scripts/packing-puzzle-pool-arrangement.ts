import { parsePackingPuzzleGrid } from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import {
  createPackingPuzzleShape,
  getPackingPuzzleRotationKey,
  type PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** 始めの盤面で見えるもの。問題どうしの似かたは、解かなくても分かるこれだけで比べる。 */
export type PackingPuzzleAppearance = {
  grid: string;
  /** 枠の短い辺×長い辺。 */
  sizeKey: string;
  /** 回転・裏返しの8通りのうち、`sizeKey` の向きの枠。マスの並びを `.` と `#` で表す。 */
  frameVariants: readonly string[];
  closedCellCount: number;
  holeCount: number;
  /** 回転・裏返しで重なる形を同じとみなした、ピースの形。 */
  shapeKeys: ReadonlySet<string>;
};

const quarterTurns = 4;
/** 枠の違いがこのマス数以下なら、並べて見ると同じ枠に見えるとみなす。 */
const closeFrameDifference = 2;
/** 枠も近い問題のうち、同じ形のピースがこの割合以上なら、ほとんど同じ問題とみなす。 */
const twinShapeShare = 0.75;
/** 続く2問で、同じ形のピースがこの割合以上なら、似て見えるとみなす。 */
const similarShapeShare = 0.5;

function rotateRows(rows: readonly string[]): string[] {
  return Array.from({ length: rows[0]!.length }, (_, column) =>
    rows
      .map((row) => row[column])
      .reverse()
      .join(""),
  );
}

function listFrameVariants({
  rowCount,
  columnCount,
  openCells,
}: PackingPuzzleFrame): string[] {
  const rows = Array.from({ length: rowCount }, (_, row) =>
    openCells
      .slice(row * columnCount, (row + 1) * columnCount)
      .map((isOpen) => (isOpen ? "." : "#"))
      .join(""),
  );
  const variants: string[] = [];
  for (const base of [rows, rows.map((row) => [...row].reverse().join(""))]) {
    let rotated = base;
    for (let turn = 0; turn < quarterTurns; turn += 1) {
      if (rotated.length >= rotated[0]!.length) {
        variants.push(rotated.join(""));
      }
      rotated = rotateRows(rotated);
    }
  }
  return variants.toSorted();
}

function countHoles({
  rowCount,
  columnCount,
  openCells,
}: PackingPuzzleFrame): number {
  const rest = new Set(
    openCells.flatMap((isOpen, index) => (isOpen ? [] : [index])),
  );
  let count = 0;
  for (const start of rest) {
    rest.delete(start);
    const lump = [start];
    let touchesSide = false;
    for (const cell of lump) {
      const row = Math.floor(cell / columnCount);
      const column = cell % columnCount;
      touchesSide ||=
        row === 0 ||
        row === rowCount - 1 ||
        column === 0 ||
        column === columnCount - 1;
      for (const neighbor of [
        cell - columnCount,
        cell + columnCount,
        ...(column > 0 ? [cell - 1] : []),
        ...(column < columnCount - 1 ? [cell + 1] : []),
      ]) {
        if (rest.delete(neighbor)) {
          lump.push(neighbor);
        }
      }
    }
    count += touchesSide ? 0 : 1;
  }
  return count;
}

function getShapeKey(shape: PackingPuzzleShape): string {
  const mirrored = createPackingPuzzleShape(
    shape.cells.map(({ row, column }) => ({ row, column: -column })),
  );
  return [shape, mirrored].map(getPackingPuzzleRotationKey).toSorted()[0]!;
}

export function describePackingPuzzleAppearance(
  grid: string,
): PackingPuzzleAppearance {
  const { frame, pieces } = parsePackingPuzzleGrid(grid);
  const { rowCount, columnCount, openCells } = frame;
  return {
    grid,
    sizeKey: `${Math.min(rowCount, columnCount)}x${Math.max(rowCount, columnCount)}`,
    frameVariants: listFrameVariants(frame),
    closedCellCount: openCells.filter((isOpen) => !isOpen).length,
    holeCount: countHoles(frame),
    shapeKeys: new Set(pieces.map(({ shape }) => getShapeKey(shape))),
  };
}

/** 枠の違うマスの数。回転・裏返しで最もよく重なる向きで比べる。広さが違えば無限大。 */
function countFrameDifference(
  first: PackingPuzzleAppearance,
  second: PackingPuzzleAppearance,
): number {
  if (first.sizeKey !== second.sizeKey) {
    return Number.POSITIVE_INFINITY;
  }
  const [base] = first.frameVariants;
  return Math.min(
    ...second.frameVariants.map((variant) => {
      let difference = 0;
      for (let index = 0; index < variant.length; index += 1) {
        difference += variant[index] === base![index] ? 0 : 1;
      }
      return difference;
    }),
  );
}

/** 同じ形のピースの数を、形の種類の少ない側の数で割ったもの。 */
function getSharedShapeRatio(
  { shapeKeys: first }: PackingPuzzleAppearance,
  { shapeKeys: second }: PackingPuzzleAppearance,
): number {
  const sharedCount = [...first].filter((key) => second.has(key)).length;
  return sharedCount / Math.min(first.size, second.size);
}

/** 同じレベルに並べない組か。枠が回転・裏返しで重なるか、枠が近くてほとんど同じ形のピースを使う。 */
export function isDuplicatePackingPuzzle(
  first: PackingPuzzleAppearance,
  second: PackingPuzzleAppearance,
): boolean {
  const difference = countFrameDifference(first, second);
  return (
    difference === 0 ||
    (difference <= closeFrameDifference &&
      getSharedShapeRatio(first, second) >= twinShapeShare)
  );
}

export function looksSimilarPackingPuzzle(
  first: PackingPuzzleAppearance,
  second: PackingPuzzleAppearance,
): boolean {
  return (
    countFrameDifference(first, second) <= closeFrameDifference ||
    getSharedShapeRatio(first, second) >= similarShapeShare
  );
}

/** 大きいほど、続けて見たときに似て見える。重みは、枠と形が似る組を最も避けるように置いた。 */
function getSimilarityPenalty(
  first: PackingPuzzleAppearance,
  second: PackingPuzzleAppearance,
): number {
  const difference = countFrameDifference(first, second);
  const sharedRatio = getSharedShapeRatio(first, second);
  const sameSize = first.sizeKey === second.sizeKey;
  return (
    (difference <= closeFrameDifference ? 4 : 0) +
    (difference <= closeFrameDifference * 2 ? 2 : 0) +
    (sharedRatio >= similarShapeShare ? 4 : 0) +
    sharedRatio +
    (sameSize && first.closedCellCount === second.closedCellCount ? 1 : 0) +
    (first.holeCount === second.holeCount ? 0.5 : 0)
  );
}

const lookaheadCount = 8;
const recentCount = 3;
const penaltyPrecision = 1_000_000;

/**
 * 広さの組を順に回し、各組の先頭 {@link lookaheadCount} 問から、直前の {@link recentCount} 問と最も似ていないものを出す
 * （同点は先頭に近いもの）。使うのは始めの盤面で見えるものだけなので、難しさは並びから読めない。
 */
export function arrangePackingPuzzles(
  groups: readonly (readonly PackingPuzzleAppearance[])[],
): PackingPuzzleAppearance[] {
  const queues = groups.map((group) => [...group]);
  const arranged: PackingPuzzleAppearance[] = [];
  while (queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      if (queue.length === 0) {
        continue;
      }
      const recent = arranged.slice(-recentCount).reverse();
      const penalties = queue.slice(0, lookaheadCount).map((appearance) => {
        const penalty = recent.reduce(
          (sum, previous, distance) =>
            sum + getSimilarityPenalty(appearance, previous) / (distance + 1),
          0,
        );
        // 足す順の丸め誤差で、同点の組に差が付かないようにする。
        return Math.round(penalty * penaltyPrecision);
      });
      const [next] = queue.splice(penalties.indexOf(Math.min(...penalties)), 1);
      arranged.push(next!);
    }
  }
  return arranged;
}
