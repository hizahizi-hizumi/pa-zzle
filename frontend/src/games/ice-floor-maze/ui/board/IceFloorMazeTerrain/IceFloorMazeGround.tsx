import { type Ref, useId } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  getIceFloorMazeCellCenter,
  type IceFloorMazePoint,
} from "@/games/ice-floor-maze/ui/board/board-geometry";
import {
  createIceFloorMazeCellPath,
  createIceFloorMazeJointPath,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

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
  const lightCenter = light && getIceFloorMazeCellCenter(board, light.goal);

  return (
    <>
      {light && lightCenter && (
        <>
          <defs>
            <clipPath id={iceClipId}>
              <path
                d={createIceFloorMazeCellPath(
                  board,
                  (cellIndex) => board.cells[cellIndex] !== "outside",
                )}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#${iceClipId})`}>
            <circle
              ref={light.ref}
              data-ice-light=""
              cx={lightCenter.x}
              cy={lightCenter.y}
              r={getIceFloorMazeIceLightRadius(board, lightCenter)}
              fill={iceFloorMazeTone.iceLight}
              opacity={0}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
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
