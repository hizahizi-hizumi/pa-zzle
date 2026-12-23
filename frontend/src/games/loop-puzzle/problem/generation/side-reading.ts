import {
  LINE,
  type LoopPuzzleReadingFindings,
  type LoopPuzzleReadingMarks,
  UNDECIDED,
} from "@/games/loop-puzzle/problem/generation/basic-reading";
import type { LoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";

class SideContradiction extends Error {}

/** 同じ側か反対側かが分かったマスどうしを1つの組にまとめる。組の中のマスは、代表と同じ側（0）か反対側（1）かを持つ。 */
class SideGroups {
  readonly #parents: number[];
  readonly #differs: number[];

  constructor(cellCount: number) {
    this.#parents = Array.from({ length: cellCount }, (_, cell) => cell);
    this.#differs = new Array<number>(cellCount).fill(0);
  }

  find(cell: number): { root: number; differs: number } {
    let root = cell;
    let differs = 0;
    while (this.#parents[root] !== root) {
      differs ^= this.#differs[root]!;
      root = this.#parents[root]!;
    }
    return { root, differs };
  }

  /** 新しく分かったことがあれば `true`。前に分かったことと食い違えば投げる。 */
  join(left: number, right: number, differs: number): boolean {
    const leftGroup = this.find(left);
    const rightGroup = this.find(right);
    const between = leftGroup.differs ^ rightGroup.differs;
    if (leftGroup.root === rightGroup.root) {
      if (between !== differs) {
        throw new SideContradiction();
      }
      return false;
    }
    this.#parents[rightGroup.root] = leftGroup.root;
    this.#differs[rightGroup.root] = between ^ differs;
    return true;
  }
}

/** 数字のマスの隣どうしが同じ側か反対側かから、残りの関係を読む。新しく分かったことがあれば `true`。 */
function readClueSides(
  groups: SideGroups,
  cell: number,
  clue: number,
  neighbors: readonly number[],
): boolean {
  const sides = neighbors.map((neighbor) => groups.find(neighbor));
  let changed = false;
  function join(left: number, right: number, differs: number): void {
    changed = groups.join(left, right, differs) || changed;
  }
  for (let first = 0; first < neighbors.length; first += 1) {
    for (let second = first + 1; second < neighbors.length; second += 1) {
      if (sides[first]!.root !== sides[second]!.root) {
        continue;
      }
      const [restFirst, restSecond] = neighbors.filter(
        (_, index) => index !== first && index !== second,
      ) as [number, number];
      const sameSide = sides[first]!.differs === sides[second]!.differs;
      if (clue === 2) {
        join(restFirst, restSecond, sameSide ? 0 : 1);
        if (sameSide) {
          join(restFirst, neighbors[first]!, 1);
        }
        continue;
      }
      // 1 と 3 では、同じ側の2辺は両方 × か両方線、反対側の2辺はちょうど1本なので、残りの2辺が決まる。
      const differs = clue === 3 ? 1 : 0;
      if (sameSide) {
        join(cell, neighbors[first]!, differs);
      } else {
        join(cell, restFirst, differs);
        join(cell, restSecond, differs);
      }
    }
  }
  return changed;
}

/**
 * 内と外の読み。線をまたぐと輪の内と外が入れ替わることから、離れたマスどうしの関係で辺を決める。
 * `usesClues` では、数字のマスの隣どうしの関係も使う。行き詰まりなら `null`。
 */
export function readLoopPuzzleSides(
  { grid, clues }: LoopPuzzleReadingBoard,
  marks: LoopPuzzleReadingMarks,
  usesClues: boolean,
): LoopPuzzleReadingFindings | null {
  const groups = new SideGroups(grid.cellCount + 1);
  try {
    grid.sidesByEdge.forEach(([left, right], edge) => {
      if (marks[edge] !== UNDECIDED) {
        groups.join(left, right, marks[edge] === LINE ? 1 : 0);
      }
    });
    let changed = usesClues;
    while (changed) {
      changed = false;
      for (let cell = 0; cell < grid.cellCount; cell += 1) {
        const clue = clues[cell]!;
        if (clue < 1) {
          continue;
        }
        const neighbors = grid.units[cell]!.map((edge) => {
          const [left, right] = grid.sidesByEdge[edge]!;
          return left === cell ? right : left;
        });
        changed = readClueSides(groups, cell, clue, neighbors) || changed;
      }
    }
  } catch (error) {
    if (error instanceof SideContradiction) {
      return null;
    }
    throw error;
  }

  const lines: number[] = [];
  const crosses: number[] = [];
  grid.sidesByEdge.forEach(([left, right], edge) => {
    if (marks[edge] !== UNDECIDED) {
      return;
    }
    const leftGroup = groups.find(left);
    const rightGroup = groups.find(right);
    if (leftGroup.root === rightGroup.root) {
      (leftGroup.differs === rightGroup.differs ? crosses : lines).push(edge);
    }
  });
  return { lines, crosses };
}
