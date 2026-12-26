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

/** 庭ごとに、囲む壁のどれかへ光が届いた次の順番。`seaWaveSteps` で順番の無いマスを庭とみなす。 */
export function listGardenWaveSteps(
  width: number,
  height: number,
  seaWaveSteps: readonly (number | null)[],
): (number | null)[] {
  const steps: (number | null)[] = seaWaveSteps.map(() => null);
  seaWaveSteps.forEach((seaStep, start) => {
    if (seaStep !== null || steps[start] !== null) {
      return;
    }
    const garden = new Set([start]);
    const surroundingSteps: number[] = [];
    for (const cell of garden) {
      for (const neighbor of listNurikabeNeighbors(width, height, cell)) {
        const neighborStep = seaWaveSteps[neighbor] ?? null;
        if (neighborStep === null) {
          garden.add(neighbor);
        } else {
          surroundingSteps.push(neighborStep);
        }
      }
    }
    for (const cell of garden) {
      steps[cell] = Math.min(...surroundingSteps) + 1;
    }
  });
  return steps;
}
