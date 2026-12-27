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

/** 割れ目と細いひびから下の氷が見えるよう、左右の多角形を離し、縁に切り込みを入れる。 */
const brittleHalves = [
  "0,0 0.5,0 0.36,0.34 0.41,0.41 0.18,0.46 0.44,0.45 0.54,0.58 0.49,0.73 0.27,0.78 0.47,0.79 0.4,1 0,1",
  "0.6,0 1,0 1,1 0.5,1 0.64,0.58 0.57,0.49 0.81,0.44 0.54,0.45 0.46,0.34",
] as const;

const slidingBlockBounds = { left: 0.06, top: 0.06, size: 0.88 } as const;

/** 岩と見分けられるよう、面を塗らず、斜めの線だけを並べる。 */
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
    case "brittle-rock":
      // 左右の塊を崩れるときに別々に動かす。
      return brittleHalves.map((points, index) => (
        <g key={points} data-brittle-half={index} style={splitPieceStyle}>
          <polygon points={points} fill={palette.stopper} />
        </g>
      ));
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
        <path
          d={floorTread}
          fill="none"
          stroke={palette.floorTread}
          strokeWidth={FLOOR_TREAD_WIDTH}
          strokeLinecap="round"
        />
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
        <path d={iceFloorMazeSnowDrift} className={playPartStyles.touch} />
      );
    case "snow-mound":
      return <path d={iceFloorMazeSnowDrift} fill={palette.stopper} />;
    case "sliding-block":
      return (
        <>
          <rect
            x={slidingBlockBounds.left}
            y={slidingBlockBounds.top}
            width={slidingBlockBounds.size}
            height={slidingBlockBounds.size}
            className={playPartStyles.touch}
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
