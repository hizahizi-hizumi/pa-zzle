import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { getCellCenter } from "@/games/pearl-loop/ui/board/board-geometry";
import { getThreadPath } from "@/games/pearl-loop/ui/board/thread-path";

/** 輪を、真珠から次の真珠までの線に分ける。`loopCells` は、輪をたどった順のマス。 */
function listLinesBetweenPearls(
  { pearls }: PearlLoopBoard,
  loopCells: readonly number[],
): number[][] {
  const start = loopCells.findIndex((cell) => pearls[cell] !== null);
  if (start < 0) {
    return [];
  }
  const cells = [...loopCells.slice(start), ...loopCells.slice(0, start + 1)];
  const lines: number[][] = [];
  let line: number[] = [];
  for (const cell of cells) {
    line.push(cell);
    if (line.length > 1 && pearls[cell] !== null) {
      lines.push(line);
      line = [cell];
    }
  }
  return lines;
}

/** 星座図の線。どの線も、両端の真珠の中心から `gap` だけ手前で途切れる。 */
export function getConstellationPath(
  board: PearlLoopBoard,
  loopCells: readonly number[],
  gap: number,
): string {
  return listLinesBetweenPearls(board, loopCells)
    .map((line) =>
      getThreadPath(
        line.map((cell) => getCellCenter(board, cell)),
        false,
        gap,
      ),
    )
    .join("");
}

export const _private = { listLinesBetweenPearls };
