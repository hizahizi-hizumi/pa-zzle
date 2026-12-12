import {
  listNurikabeNeighbors,
  type NurikabeCell,
} from "@/games/nurikabe/puzzle/board";

/**
 * クリアした盤面で、海の各マスが光る順番。起点の海のマスを 0 とし、つながった海を縦横に1マス進むごとに 1 増やす。
 * 起点は最後に塗ったマスにし、それが海でなければ行優先で最初の海のマスにする。海でないマスは `null`。
 */
export function listSeaWaveSteps(
  width: number,
  height: number,
  cells: readonly NurikabeCell[],
  lastPaintedCell: number | null,
): (number | null)[] {
  const steps: (number | null)[] = cells.map(() => null);
  const start =
    lastPaintedCell !== null && cells[lastPaintedCell] === "sea"
      ? lastPaintedCell
      : cells.indexOf("sea");
  if (start < 0) {
    return steps;
  }
  steps[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head] ?? start;
    const step = steps[cell] ?? 0;
    for (const neighbor of listNurikabeNeighbors(width, height, cell)) {
      if (cells[neighbor] === "sea" && steps[neighbor] === null) {
        steps[neighbor] = step + 1;
        queue.push(neighbor);
      }
    }
  }
  return steps;
}
