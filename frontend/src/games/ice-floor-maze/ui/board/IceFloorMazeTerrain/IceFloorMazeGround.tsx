import { useId } from "react";

import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import {
  ICE_FLOOR_MAZE_SHEEN_RUN_PER_RISE,
  ICE_FLOOR_MAZE_WALL_THICKNESS,
} from "@/games/ice-floor-maze/ui/board/board-geometry";
import {
  createIceFloorMazeDrawnCellPath,
  createIceFloorMazeEnclosedOutsidePath,
  createIceFloorMazeJointPath,
  listIceFloorMazeEnclosedOutsideCells,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeGroundProps = {
  board: IceFloorMazeBoard;
};

/** 目地は、氷の継ぎ目のごく薄い線にする。氷は1枚の面に見え、何マス滑るかは線で数えられる。 */
const JOINT_WIDTH = 0.02;

/** 光が当たる左上を明るく見せるため、暗い中心を少し右下へ寄せる。 */
const ICE_DEPTH = {
  center: { x: 0.52, y: 0.54 },
  radius: 0.74,
  deepOpacity: 0.24,
  midOpacity: 0.1,
  shallowOpacity: 0.17,
} as const;
const iceSheenBands = [
  { at: 0.3, band: 0.07, opacity: 0.2 },
  { at: 0.375, band: 0.012, opacity: 0.17 },
  { at: 0.74, band: 0.1, opacity: 0.15 },
] as const;

export function IceFloorMazeGround({ board }: IceFloorMazeGroundProps) {
  const idPrefix = `ifm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const iceDepthId = `${idPrefix}-ice-depth`;
  const iceClipId = `${idPrefix}-ice-clip`;
  const palette = iceFloorMazeTone;
  const { width, height } = board;
  const span = width + height;
  const drawnCellPath = createIceFloorMazeDrawnCellPath(board);
  // 盤面に囲まれた盤面の外には岩場が載るので、その下も氷の面にする。
  const enclosed = listIceFloorMazeEnclosedOutsideCells(board);
  const icePath =
    drawnCellPath + createIceFloorMazeEnclosedOutsidePath(board, enclosed);
  const sheenRun = (height + 2) * ICE_FLOOR_MAZE_SHEEN_RUN_PER_RISE;

  return (
    <>
      <defs>
        <radialGradient
          id={iceDepthId}
          gradientUnits="userSpaceOnUse"
          cx={width * ICE_DEPTH.center.x}
          cy={height * ICE_DEPTH.center.y}
          r={Math.max(width, height) * ICE_DEPTH.radius}
        >
          <stop
            offset="0"
            stopColor={palette.iceDeep}
            stopOpacity={ICE_DEPTH.deepOpacity}
          />
          <stop
            offset="0.62"
            stopColor={palette.iceDeep}
            stopOpacity={ICE_DEPTH.midOpacity}
          />
          <stop
            offset="1"
            stopColor={palette.iceShallow}
            stopOpacity={ICE_DEPTH.shallowOpacity}
          />
        </radialGradient>
        <clipPath id={iceClipId}>
          <path d={icePath} />
        </clipPath>
      </defs>
      <path
        data-wall=""
        d={drawnCellPath}
        fill={palette.wall}
        stroke={palette.wall}
        strokeWidth={ICE_FLOOR_MAZE_WALL_THICKNESS * 2}
        strokeLinejoin="round"
      />
      <path d={icePath} fill={palette.ice} />
      <g clipPath={`url(#${iceClipId})`}>
        <rect width={width} height={height} fill={`url(#${iceDepthId})`} />
        {iceSheenBands.map(({ at, band, opacity }) => (
          <path
            key={at}
            d={`M${width - span * (at + band / 2)} -1h${span * band}l${sheenRun} ${height + 2}h${-span * band}Z`}
            fill={palette.iceSheen}
            fillOpacity={opacity}
          />
        ))}
        <path
          d={createIceFloorMazeJointPath(board)}
          fill="none"
          stroke={palette.iceJoint}
          strokeWidth={JOINT_WIDTH}
        />
      </g>
    </>
  );
}
