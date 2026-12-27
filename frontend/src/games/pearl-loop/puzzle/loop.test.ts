import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  countPearlLoopEdges,
  getPearlLoopEdgeCells,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";
import {
  findPearlLoopOnlyLoop,
  listPearlLoopBranchingCells,
  listPearlLoopStrands,
} from "@/games/pearl-loop/puzzle/loop";
import { parsePearlLoopThreads } from "@/games/pearl-loop/puzzle/thread-notation";

/** 辺の集まりを、辺の番号を桁とする2進数で表す。 */
type EdgeMask = number;

function listEdgeCells(grid: PearlLoopGrid) {
  return Array.from({ length: countPearlLoopEdges(grid) }, (_, edge) =>
    getPearlLoopEdgeCells(grid, edge),
  );
}

/** 同じマスを2度通らずに始めのマスへ戻る道を、しらみつぶしにたどって集める。 */
function enumerateLoops(grid: PearlLoopGrid): Map<EdgeMask, Set<number>> {
  const edgeCells = listEdgeCells(grid);
  const loops = new Map<EdgeMask, Set<number>>();

  function walk(start: number, cell: number, passed: number[], mask: EdgeMask) {
    edgeCells.forEach(function follow(cells, edge) {
      if (!cells.includes(cell) || (mask & (1 << edge)) !== 0) {
        return;
      }
      const next = cells[0] === cell ? cells[1] : cells[0];
      if (next === start) {
        loops.set(mask | (1 << edge), new Set(passed));
      } else if (!passed.includes(next)) {
        walk(start, next, [...passed, next], mask | (1 << edge));
      }
    });
  }

  for (let start = 0; start < grid.columns * grid.rows; start += 1) {
    walk(start, start, [start], 0);
  }
  return loops;
}

function toEdgeStates(mask: EdgeMask, edgeCount: number): PearlLoopEdgeStates {
  return Array.from({ length: edgeCount }, (_, edge) =>
    (mask & (1 << edge)) === 0 ? null : "thread",
  );
}

function countMismatches(grid: PearlLoopGrid) {
  const edgeCells = listEdgeCells(grid);
  const loops = enumerateLoops(grid);
  let onlyLoop = 0;
  let closedStrands = 0;
  for (let mask = 0; mask < 1 << edgeCells.length; mask += 1) {
    const edgeStates = toEdgeStates(mask, edgeCells.length);
    // 輪のマスに触れる糸が輪の外に無いものだけが、閉じたまとまりになる。
    const closedLoopCount = [...loops].filter(
      ([loop, cells]) =>
        (mask & loop) === loop &&
        edgeCells.every(
          ([one, other], edge) =>
            (mask & ~loop & (1 << edge)) === 0 ||
            (!cells.has(one) && !cells.has(other)),
        ),
    ).length;

    const foundOnlyLoop = findPearlLoopOnlyLoop(grid, edgeStates) !== null;
    const foundClosedCount = listPearlLoopStrands(grid, edgeStates).filter(
      ({ closed }) => closed,
    ).length;
    onlyLoop += foundOnlyLoop === loops.has(mask) ? 0 : 1;
    closedStrands += foundClosedCount === closedLoopCount ? 0 : 1;
  }
  return { onlyLoop, closedStrands };
}

describe("輪の判定", () => {
  test.each([
    ["3×3", { columns: 3, rows: 3 }],
    ["輪が2つ入る 5×2", { columns: 5, rows: 2 }],
  ])(
    "%s のマスの、すべての糸の引き方で、道をたどって集めた輪と一致すること",
    (_, grid) => {
      const mismatches = countMismatches(grid);

      expect(mismatches).toEqual({ onlyLoop: 0, closedStrands: 0 });
    },
  );
});

describe("findPearlLoopOnlyLoop", () => {
  const grid = { columns: 3, rows: 3 };

  test("輪のマスを、糸をたどった順に返すこと", () => {
    const cells = findPearlLoopOnlyLoop(
      grid,
      parsePearlLoopThreads(["┌─┐", "└┐│", "・└┘"]),
    );

    expect(cells).toEqual([0, 3, 4, 7, 8, 5, 2, 1]);
  });
});

describe("listPearlLoopBranchingCells", () => {
  const grid = { columns: 3, rows: 3 };

  test("糸が3本以上集まるマスだけを返すこと", () => {
    const cells = listPearlLoopBranchingCells(
      grid,
      parsePearlLoopThreads(["┌┬┐", "├┼┘", "╵╵・"]),
    );

    expect(cells).toEqual([1, 3, 4]);
  });
});
