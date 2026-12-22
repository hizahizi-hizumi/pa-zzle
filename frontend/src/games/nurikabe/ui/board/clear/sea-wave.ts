import {
  listNurikabeNeighbors,
  type NurikabeCell,
} from "@/games/nurikabe/puzzle/board";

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

/** 波が岸に着いてから、島の中へ1マス進むごとに順番を1増やす。海のマスは `null` にする。 */
export function listBloomSteps(
  width: number,
  height: number,
  seaWaveSteps: readonly (number | null)[],
): (number | null)[] {
  const steps = [...seaWaveSteps];
  const isSea = seaWaveSteps.map((step) => step !== null);
  // 岸によって波の着く時が違うので、早い道が見つかるたびに順番を付け直す。
  const queue = isSea.flatMap((sea, cell) => (sea ? [cell] : []));
  for (const cell of queue) {
    const nextStep = (steps[cell] ?? 0) + 1;
    for (const neighbor of listNurikabeNeighbors(width, height, cell)) {
      if (
        !isSea[neighbor] &&
        nextStep < (steps[neighbor] ?? Number.POSITIVE_INFINITY)
      ) {
        steps[neighbor] = nextStep;
        queue.push(neighbor);
      }
    }
  }
  return steps.map((step, cell) => (isSea[cell] ? null : step));
}
