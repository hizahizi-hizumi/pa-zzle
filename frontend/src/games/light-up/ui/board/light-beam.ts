import {
  getLightUpCellPosition,
  listLightUpSightIndices,
} from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

/** 光が床へ入ってくる向き。電球から見て、そのマスがある向き。 */
export type LightBeamDirection = "up" | "down" | "left" | "right";

/**
 * 電球を置いた瞬間に光が伸びて新しく照らす床のマス。
 * - `distance`: 電球から数えたマスの数。光はこの順に届く。
 */
export type LightBeamCell = {
  cellIndex: number;
  direction: LightBeamDirection;
  distance: number;
};

/** 光が1マス進むのにかける時間。10マスの通路の端まで 300ms ほどで届き、続けて押す間隔より長く伸び続けない。 */
export const LIGHT_BEAM_STEP_MS = 32;

function getDirection(
  size: number,
  from: number,
  to: number,
): { direction: LightBeamDirection; distance: number } {
  const origin = getLightUpCellPosition(size, from);
  const target = getLightUpCellPosition(size, to);
  if (target.row === origin.row) {
    return target.column > origin.column
      ? { direction: "right", distance: target.column - origin.column }
      : { direction: "left", distance: origin.column - target.column };
  }
  return target.row > origin.row
    ? { direction: "down", distance: target.row - origin.row }
    : { direction: "up", distance: origin.row - target.row };
}

/**
 * 置いた電球の光が新しく照らす床のマスを、届く順に返す。前から照らされていたマスは光が通り過ぎるだけなので、動かさない。
 */
export function listLightBeamCells(
  size: number,
  cells: readonly LightUpCellView[],
  bulbIndex: number,
  previouslyLit: readonly boolean[],
): LightBeamCell[] {
  const board = { size, squares: cells.map(({ square }) => square) };
  return listLightUpSightIndices(board, bulbIndex)
    .filter((cellIndex) => !previouslyLit[cellIndex])
    .map((cellIndex) => ({
      cellIndex,
      ...getDirection(size, bulbIndex, cellIndex),
    }))
    .sort((left, right) => left.distance - right.distance);
}

/** 光が入ってくる向きから、床の明るさを広げていく切り抜き。最初は入ってくる側の縁だけ、最後はマス全体。 */
export const lightBeamClipKeyframes = {
  right: [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
  left: [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }],
  down: [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }],
  up: [{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
} as const satisfies Record<LightBeamDirection, Keyframe[]>;
