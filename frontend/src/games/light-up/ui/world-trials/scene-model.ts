import {
  getLightUpCellPosition,
  listLightUpSightIndices,
} from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { LIGHT_BEAM_STEP_MS } from "@/games/light-up/ui/board/light-beam";

/** 盤面の1マスを 100 とする座標で、場面を描く材料。 */
export type SceneCell = {
  index: number;
  row: number;
  column: number;
  x: number;
  y: number;
  view: LightUpCellView;
};

export type SceneBeam = {
  x: number;
  y: number;
  up: number;
  down: number;
  left: number;
  right: number;
};

export type SceneModel = {
  size: number;
  extent: number;
  black: readonly SceneCell[];
  white: readonly SceneCell[];
  bulbs: readonly (SceneCell & { beam: SceneBeam })[];
  /** 直前に置いた電球のマス。光が伸びる動きの起点。 */
  freshIndex: number | null;
  complete: boolean;
};

export function createSceneModel(
  size: number,
  views: readonly LightUpCellView[],
  freshIndex: number | null,
  complete: boolean,
): SceneModel {
  const cells = views.map((view, index): SceneCell => {
    const { row, column } = getLightUpCellPosition(size, index);
    return { index, row, column, x: column * 100, y: row * 100, view };
  });
  const board = { size, squares: views.map(({ square }) => square) };
  return {
    size,
    extent: size * 100,
    black: cells.filter(({ view }) => view.square.kind === "black"),
    white: cells.filter(({ view }) => view.square.kind !== "black"),
    bulbs: cells
      .filter(({ view }) => view.placement === "bulb")
      .map((cell) => {
        const sight = listLightUpSightIndices(board, cell.index).map((index) =>
          getLightUpCellPosition(size, index),
        );
        const rows = sight
          .filter(({ column }) => column === cell.column)
          .map(({ row }) => row);
        const columns = sight
          .filter(({ row }) => row === cell.row)
          .map(({ column }) => column);
        return {
          ...cell,
          beam: {
            x: cell.x + 50,
            y: cell.y + 50,
            up: Math.min(cell.row, ...rows) * 100,
            down: (Math.max(cell.row, ...rows) + 1) * 100,
            left: Math.min(cell.column, ...columns) * 100,
            right: (Math.max(cell.column, ...columns) + 1) * 100,
          },
        };
      }),
    freshIndex,
    complete,
  };
}

/** 照らされたマスの覆いを引く動き。直前に置いた電球が新しく照らしたマスだけを、電球から遠いほど遅れて動かす。 */
export type CoverMotion = { origin: string; axis: "X" | "Y"; delay: number };

export function getCoverMotion(
  model: SceneModel,
  cell: SceneCell,
): CoverMotion | null {
  const source = model.bulbs.find(({ index }) => index === model.freshIndex);
  if (!source || source.index === cell.index) {
    return null;
  }
  const rows = cell.row - source.row;
  const columns = cell.column - source.column;
  if (rows !== 0 && columns !== 0) {
    return null;
  }
  const delay = (Math.abs(rows) + Math.abs(columns)) * LIGHT_BEAM_STEP_MS;
  if (rows === 0) {
    return { origin: columns > 0 ? "100% 50%" : "0% 50%", axis: "X", delay };
  }
  return { origin: rows > 0 ? "50% 100%" : "50% 0%", axis: "Y", delay };
}

export function getClue(cell: SceneCell): number | null {
  return cell.view.square.kind === "black" ? cell.view.square.clue : null;
}

export function isExactClue(cell: SceneCell): boolean {
  const clue = getClue(cell);
  return clue !== null && clue > 0 && cell.view.clueState === "exact";
}
