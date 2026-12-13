const SLIDE_BASE_MS = 45;
const SLIDE_PER_CELL_MS = 32;
const SLIDE_MAX_MS = 400;

export function getIceFloorMazeSlideDurationMs(distance: number): number {
  return Math.min(SLIDE_MAX_MS, SLIDE_BASE_MS + SLIDE_PER_CELL_MS * distance);
}

export function getIceFloorMazeSlideProgressMs(
  distance: number,
  cells: number,
): number {
  return (getIceFloorMazeSlideDurationMs(distance) * cells) / distance;
}

export function getIceFloorMazeCrackDelayMs(
  { from, path }: { from: number; path: readonly number[] },
  cellIndex: number,
): number {
  const cellsFromStart = cellIndex === from ? 0 : path.indexOf(cellIndex) + 1;
  return getIceFloorMazeSlideProgressMs(path.length, cellsFromStart + 0.5);
}

export function getIceFloorMazeSnowPushDelayMs({
  path,
}: {
  path: readonly number[];
}): number {
  return getIceFloorMazeSlideProgressMs(path.length, path.length - 1);
}

export function getIceFloorMazeBlockContactMs(
  { path }: { path: readonly number[] },
  blockFrom: number,
): number {
  return getIceFloorMazeSlideProgressMs(path.length, path.indexOf(blockFrom));
}
