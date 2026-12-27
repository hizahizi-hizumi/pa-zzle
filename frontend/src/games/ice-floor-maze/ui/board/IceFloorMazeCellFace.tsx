import { playPartStyles } from "@/components/play-part-styles";
import type { IceFloorMazeCellFaceKind } from "@/games/ice-floor-maze/ui/board/cell-face-kind";
import {
  createIceFloorMazeCrackPath,
  iceFloorMazeRubbleChips,
  iceFloorMazeSnowDrift,
} from "@/games/ice-floor-maze/ui/board/cell-shapes";
import type { IceFloorMazeCellClipIds } from "@/games/ice-floor-maze/ui/board/IceFloorMazeCellClipPaths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeCellFaceProps = {
  kind: IceFloorMazeCellFaceKind;
  clipIds: IceFloorMazeCellClipIds;
  cellIndex?: number;
};

const crackPath = createIceFloorMazeCrackPath();
const splitPieceStyle = {
  transformBox: "fill-box",
  transformOrigin: "center",
} as const;

const placedObjectBounds = { left: 0.06, top: 0.06, size: 0.88 } as const;
const { left, top, size } = placedObjectBounds;
const right = left + size;
const bottom = top + size;

/** 割れ目から下の氷が見えるよう、左右の多角形を離して描く。 */
const brittleHalves = [
  `${left},${top} ${left + size * 0.52},${top} ${left + size * 0.4},${top + size * 0.34} ${left + size * 0.56},${top + size * 0.56} ${left + size * 0.42},${bottom} ${left},${bottom}`,
  `${left + size * 0.62},${top} ${right},${top} ${right},${bottom} ${left + size * 0.52},${bottom} ${left + size * 0.66},${top + size * 0.56} ${left + size * 0.5},${top + size * 0.34}`,
] as const;
const BRITTLE_ROUNDING = 0.06;
const brittleCrack = `M${left + size * 0.42} ${top + size * 0.3}L${left + size * 0.2} ${top + size * 0.38}M${left + size * 0.6} ${top + size * 0.52}L${left + size * 0.82} ${top + size * 0.46}M${left + size * 0.46} ${top + size * 0.76}L${left + size * 0.26} ${top + size * 0.82}`;

const BLOCK_ROUNDING = 0.1;

/** 岩と見分けられるよう、面を塗りつぶさず、斜めの線を並べる。 */
const floorTread =
  "M0.08 0.36L0.36 0.08M0.08 0.92L0.92 0.08M0.64 0.92L0.92 0.64";
const FLOOR_TREAD_WIDTH = 0.055;

/** 白い塊が氷だと分かる、面の照り返し。 */
const blockGlint = "M0.24 0.46L0.46 0.24M0.24 0.66L0.66 0.24";
const BLOCK_GLINT_WIDTH = 0.045;

const thinIceTurns = [
  { mirrorX: false, mirrorY: false },
  { mirrorX: true, mirrorY: false },
  { mirrorX: false, mirrorY: true },
  { mirrorX: true, mirrorY: true },
] as const;

export function IceFloorMazeCellFace({
  kind,
  clipIds,
  cellIndex = 0,
}: IceFloorMazeCellFaceProps) {
  const palette = iceFloorMazeTone;

  switch (kind) {
    case "brittle-rock": {
      const face = palette.brittleRock;
      return (
        <>
          {/* 左右の塊を崩れるときに別々に動かす。 */}
          {brittleHalves.map((points, index) => (
            <g key={points} data-brittle-half={index} style={splitPieceStyle}>
              <polygon
                points={points}
                fill={face}
                stroke={face}
                strokeWidth={BRITTLE_ROUNDING}
                strokeLinejoin="round"
              />
            </g>
          ))}
          <path
            d={brittleCrack}
            fill="none"
            stroke={palette.brittleRockCrack}
            strokeWidth={0.035}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }
    case "thin-ice": {
      // ひびの形が並んで同じに見えないよう、マスごとに左右・上下を裏返す。
      const turn = thinIceTurns[cellIndex % thinIceTurns.length]!;
      return (
        <g
          transform={`translate(${turn.mirrorX ? 1 : 0} ${turn.mirrorY ? 1 : 0}) scale(${turn.mirrorX ? -1 : 1} ${turn.mirrorY ? -1 : 1})`}
        >
          {/* 割れた破片を個別に動かす。 */}
          {clipIds.thinIceShards.map((clipId, index) => (
            <g
              key={clipId}
              data-thin-ice-shard={index}
              clipPath={`url(#${clipId})`}
              style={splitPieceStyle}
            >
              <rect width={1} height={1} fill={palette.thinIce} />
              <path
                d={crackPath}
                fill="none"
                stroke={palette.thinIceCrack}
                strokeWidth={0.04}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ))}
        </g>
      );
    }
    case "floor":
      return (
        <>
          <rect width={1} height={1} fill={palette.floor} />
          <path
            d={floorTread}
            fill="none"
            stroke={palette.floorTread}
            strokeWidth={FLOOR_TREAD_WIDTH}
            strokeLinecap="round"
          />
        </>
      );
    case "rubble":
      return iceFloorMazeRubbleChips.map((chip) => (
        <path key={chip} d={chip} fill={palette.rubble} />
      ));
    case "water":
      return (
        <rect
          width={1}
          height={1}
          fill={palette.water}
          filter={`url(#${clipIds.waterRecess})`}
        />
      );
    case "snow":
      return (
        <path
          d={iceFloorMazeSnowDrift}
          className={playPartStyles.outlinedTouch}
        />
      );
    case "snow-mound":
      // 押せる雪と形はそろえ、もう動かないことは、輪郭を無くして岩に近い濃さで示す。
      return <path d={iceFloorMazeSnowDrift} fill={palette.snowMound} />;
    case "sliding-block":
      return (
        <>
          <rect
            x={left}
            y={top}
            width={size}
            height={size}
            rx={BLOCK_ROUNDING}
            className={playPartStyles.outlinedTouch}
          />
          <path
            d={blockGlint}
            fill="none"
            stroke={palette.thinIce}
            strokeWidth={BLOCK_GLINT_WIDTH}
            strokeLinecap="round"
          />
        </>
      );
  }
}
