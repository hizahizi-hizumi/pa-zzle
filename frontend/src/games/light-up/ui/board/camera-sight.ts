import {
  getLightUpCellPosition,
  listLightUpSightIndices,
} from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

export type SightAxis = "horizontal" | "vertical";

/** マスの中での帯の端。`reach` は隣のマスへ続く、`stop` は壁の手前で止まる、`camera` はカメラから先へは伸びない。 */
type SightBandEnd = "reach" | "stop" | "camera";

export type SightBand = { start: SightBandEnd; end: SightBandEnd };

export type CellSights = Record<SightAxis, SightBand | null>;

function listRuns(
  cells: readonly LightUpCellView[],
  lines: readonly (readonly number[])[],
): number[][] {
  return lines.flatMap(function splitAtWalls(line) {
    const runs: number[][] = [[]];
    for (const cellIndex of line) {
      if (cells[cellIndex]?.square.kind === "black") {
        runs.push([]);
      } else {
        runs.at(-1)?.push(cellIndex);
      }
    }
    return runs;
  });
}

function getBandEnd(
  cells: readonly LightUpCellView[],
  cellIndex: number,
  isRunEnd: boolean,
): SightBandEnd {
  if (!isRunEnd) {
    return "reach";
  }
  return cells[cellIndex]?.placement === "bulb" ? "camera" : "stop";
}

export function listCellSights(
  size: number,
  cells: readonly LightUpCellView[],
): CellSights[] {
  const sights: CellSights[] = cells.map(() => ({
    horizontal: null,
    vertical: null,
  }));
  const offsets = Array.from({ length: size }, (_, index) => index);
  const linesByAxis = {
    horizontal: offsets.map((row) =>
      offsets.map((column) => row * size + column),
    ),
    vertical: offsets.map((column) =>
      offsets.map((row) => row * size + column),
    ),
  } as const satisfies Record<SightAxis, number[][]>;
  for (const axis of ["horizontal", "vertical"] as const) {
    for (const run of listRuns(cells, linesByAxis[axis])) {
      if (
        run.length < 2 ||
        !run.some((cellIndex) => cells[cellIndex]?.placement === "bulb")
      ) {
        continue;
      }
      run.forEach((cellIndex, order) => {
        const sight = sights[cellIndex];
        if (sight) {
          sight[axis] = {
            start: getBandEnd(cells, cellIndex, order === 0),
            end: getBandEnd(cells, cellIndex, order === run.length - 1),
          };
        }
      });
    }
  }
  return sights;
}

export type SightDirection = "up" | "down" | "left" | "right";

export type SightCell = {
  cellIndex: number;
  axis: SightAxis;
  direction: SightDirection;
  distance: number;
};

/** 10マスの通路の端まで 300ms ほどで届き、続けて押す間隔より長く伸び続けない。 */
export const SIGHT_STEP_MS = 32;

export function listSightCells(
  size: number,
  cells: readonly LightUpCellView[],
  cameraIndex: number,
): SightCell[] {
  const board = { size, squares: cells.map(({ square }) => square) };
  const origin = getLightUpCellPosition(size, cameraIndex);
  return listLightUpSightIndices(board, cameraIndex)
    .map(function locate(cellIndex): SightCell {
      const target = getLightUpCellPosition(size, cellIndex);
      const rows = target.row - origin.row;
      const columns = target.column - origin.column;
      return rows === 0
        ? {
            cellIndex,
            axis: "horizontal",
            direction: columns > 0 ? "right" : "left",
            distance: Math.abs(columns),
          }
        : {
            cellIndex,
            axis: "vertical",
            direction: rows > 0 ? "down" : "up",
            distance: Math.abs(rows),
          };
    })
    .sort((left, right) => left.distance - right.distance);
}

export const sightClipKeyframes = {
  right: [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
  left: [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }],
  down: [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }],
  up: [{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
} as const satisfies Record<SightDirection, Keyframe[]>;
