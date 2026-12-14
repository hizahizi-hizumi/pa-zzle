import { useId } from "react";

import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import { ICE_FLOOR_MAZE_WALL_THICKNESS } from "@/games/ice-floor-maze/ui/board/board-geometry";
import {
  createIceFloorMazeBoundaryPath,
  createIceFloorMazeDrawnCellPath,
  createIceFloorMazeEnclosedOutsidePath,
  createIceFloorMazeJointPath,
  listIceFloorMazeEnclosedOutsideCells,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeGroundProps = {
  board: IceFloorMazeBoard;
};

const WALL_BEVEL = 0.04;
const WALL_CAST_SHADOW_WIDTH = 0.16;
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
  { at: 0.3, band: 0.07, opacity: 0.16 },
  { at: 0.37, band: 0.012, opacity: 0.13 },
  { at: 0.72, band: 0.1, opacity: 0.12 },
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
  const wallStroke = {
    d: drawnCellPath,
    strokeWidth: ICE_FLOOR_MAZE_WALL_THICKNESS * 2,
    strokeLinejoin: "round",
  } as const;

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
        {...wallStroke}
        transform={`translate(${WALL_BEVEL} ${WALL_BEVEL})`}
        fill={palette.wallShade}
        stroke={palette.wallShade}
      />
      <path
        {...wallStroke}
        transform={`translate(${-WALL_BEVEL} ${-WALL_BEVEL})`}
        fill={palette.wallLit}
        stroke={palette.wallLit}
      />
      <path
        data-wall=""
        {...wallStroke}
        fill={palette.wall}
        stroke={palette.wall}
      />
      <path d={icePath} fill={palette.ice} />
      <g clipPath={`url(#${iceClipId})`}>
        <rect width={width} height={height} fill={`url(#${iceDepthId})`} />
        {iceSheenBands.map(({ at, band, opacity }) => (
          <line
            key={at}
            x1={span * at}
            y1={-1}
            x2={span * at - height - 2}
            y2={height + 1}
            stroke={palette.iceSheen}
            strokeOpacity={opacity}
            strokeWidth={span * band}
          />
        ))}
        <path
          d={createIceFloorMazeJointPath(board)}
          fill="none"
          stroke={palette.iceJoint}
          strokeWidth={JOINT_WIDTH}
        />
        {/* 外壁の影を右下にずらして氷の範囲で切ることで、上と左の外壁の影だけを氷に落とす。 */}
        <path
          d={createIceFloorMazeBoundaryPath(board, enclosed)}
          fill="none"
          stroke={palette.wallCastShadow}
          strokeWidth={WALL_CAST_SHADOW_WIDTH}
          strokeLinecap="square"
          transform={`translate(${WALL_CAST_SHADOW_WIDTH / 2} ${WALL_CAST_SHADOW_WIDTH / 2})`}
        />
      </g>
    </>
  );
}
