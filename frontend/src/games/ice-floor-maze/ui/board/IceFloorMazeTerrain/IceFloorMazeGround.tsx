import { type Ref, useId } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  getIceFloorMazeCellCenter,
  type IceFloorMazePoint,
} from "@/games/ice-floor-maze/ui/board/board-geometry";
import {
  createIceFloorMazeDrawnCellPath,
  createIceFloorMazeEdgePath,
  createIceFloorMazeEnclosedOutsidePath,
  createIceFloorMazeJointPath,
  listIceFloorMazeEnclosedOutsideCells,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

/** 解けたときに、ゴールを中心に広がって氷を明るくする円。 */
export type IceFloorMazeIceLight = {
  goal: number;
  /** 盤面の全体まで広がった姿で見せるか。 */
  lit: boolean;
  ref: Ref<SVGCircleElement>;
};

type IceFloorMazeGroundProps = {
  board: IceFloorMazeBoard;
  light: IceFloorMazeIceLight | null;
};

/** 広がる前の円の半径。 */
const LIGHT_RADIUS = 0.5;

/** `center` から盤面のいちばん遠い角まで、円を広げる倍率。 */
function getIceFloorMazeIceLightSpread(
  { width, height }: Pick<IceFloorMazeBoard, "width" | "height">,
  center: IceFloorMazePoint,
): number {
  return (
    Math.hypot(
      Math.max(center.x, width - center.x),
      Math.max(center.y, height - center.y),
    ) / LIGHT_RADIUS
  );
}

export function IceFloorMazeGround({ board, light }: IceFloorMazeGroundProps) {
  const iceClipId = `ifm${useId().replace(/[^a-zA-Z0-9]/g, "")}-ice-clip`;
  const palette = iceFloorMazeTone;
  // 盤面に囲まれた盤面の外には岩場が載るので、その下も氷の面にする。
  const enclosed = listIceFloorMazeEnclosedOutsideCells(board);
  const icePath =
    createIceFloorMazeDrawnCellPath(board) +
    createIceFloorMazeEnclosedOutsidePath(board, enclosed);
  const lightCenter = light && getIceFloorMazeCellCenter(board, light.goal);

  return (
    <>
      <path data-ice="" d={icePath} fill={palette.ice} />
      {light && lightCenter && (
        <>
          <defs>
            <clipPath id={iceClipId}>
              <path d={icePath} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${iceClipId})`}>
            <circle
              ref={light.ref}
              data-ice-light=""
              cx={lightCenter.x}
              cy={lightCenter.y}
              r={LIGHT_RADIUS}
              fill={palette.litIce}
              opacity={light.lit ? 1 : 0}
              style={{
                transformBox: "fill-box",
                transformOrigin: "center",
                transform: `scale(${getIceFloorMazeIceLightSpread(board, lightCenter)})`,
              }}
            />
          </g>
        </>
      )}
      <path
        d={createIceFloorMazeJointPath(board)}
        className={playPartStyles.rule}
      />
    </>
  );
}

type IceFloorMazeWallProps = {
  board: IceFloorMazeBoard;
};

/** 駒が止まる壁。欠けたマスの縁も同じ線で囲む。端のマスの面に線が隠れないよう、マスの上に描く。 */
export function IceFloorMazeWall({ board }: IceFloorMazeWallProps) {
  return (
    <path
      data-wall=""
      d={createIceFloorMazeEdgePath(
        board,
        listIceFloorMazeEnclosedOutsideCells(board),
      )}
      strokeLinecap="square"
      className={playPartStyles.barrier}
    />
  );
}
