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
import { iceFloorMazeTone, iceV } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

/** 解けたときに、ゴールを中心に広がって消える光の円。動かすまでは見えない。 */
export type IceFloorMazeIceLight = {
  goal: number;
  ref: Ref<SVGCircleElement>;
};

type IceFloorMazeGroundProps = {
  board: IceFloorMazeBoard;
  light: IceFloorMazeIceLight | null;
};

/** `center` から盤面のいちばん遠い角まで届く、円の半径。 */
function getIceFloorMazeIceLightRadius(
  { width, height }: Pick<IceFloorMazeBoard, "width" | "height">,
  center: IceFloorMazePoint,
): number {
  return Math.hypot(
    Math.max(center.x, width - center.x),
    Math.max(center.y, height - center.y),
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
              r={getIceFloorMazeIceLightRadius(board, lightCenter)}
              fill={palette.iceLight}
              opacity={0}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            />
          </g>
        </>
      )}
      {iceV.grid === "line" && (
        <path
          d={createIceFloorMazeJointPath(board)}
          className={playPartStyles.rule}
        />
      )}
      {iceV.grid === "dot" &&
        board.cells.map((cell, index) =>
          cell === "outside" || cell === "rock" ? null : (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: 試作
              key={index}
              cx={(index % board.width) + 0.5}
              cy={Math.floor(index / board.width) + 0.5}
              r={0.045}
              className="fill-play-rule-strong"
            />
          ),
        )}
    </>
  );
}

type IceFloorMazeWallProps = {
  board: IceFloorMazeBoard;
};

/** 駒が止まる壁。欠けたマスの縁も同じ線で囲む。端のマスの面に線が隠れないよう、マスの上に描く。 */
export function IceFloorMazeWall({ board }: IceFloorMazeWallProps) {
  const palette = iceFloorMazeTone;
  return (
    <path
      data-wall=""
      d={createIceFloorMazeEdgePath(
        board,
        listIceFloorMazeEnclosedOutsideCells(board),
      )}
      strokeLinecap="square"
      {...(iceV.wall > 0
        ? { fill: "none", stroke: palette.rock, strokeWidth: iceV.wall }
        : { className: playPartStyles.barrier })}
    />
  );
}
